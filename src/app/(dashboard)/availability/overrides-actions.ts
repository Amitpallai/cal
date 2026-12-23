
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date");

const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Time must use HH:mm format"
);

const timeSlotSchema = z.object({
  startTime: timeSchema,
  endTime: timeSchema,
});

const saveSchema = z.object({
  scheduleId: z.string().min(1),
  date: dateSchema,
  isUnavailable: z.boolean(),
  label: z.string().trim().max(100).optional().nullable(),
  timeSlots: z.array(timeSlotSchema).max(20),
});

const rangeSchema = z.object({
  scheduleId: z.string().min(1),
  startDate: dateSchema,
  endDate: dateSchema,
  label: z.string().trim().max(100).optional().nullable(),
});

function toUtcDate(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

function validateTimeSlots(
  slots: Array<{ startTime: string; endTime: string }>
) {
  const sorted = [...slots].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].startTime >= sorted[i].endTime) {
      return "Every end time must be later than its start time.";
    }

    if (
      i > 0 &&
      sorted[i].startTime < sorted[i - 1].endTime
    ) {
      return "Time slots cannot overlap.";
    }
  }

  return null;
}

async function getOwnedSchedule(scheduleId: string) {
  const user = await getOrCreateDbUser();
  if (!user) return null;

  const schedule = await prisma.schedule.findFirst({
    where: {
      id: scheduleId,
      userId: user.id,
    },
    select: { id: true },
  });

  return schedule ? user : null;
}

function refreshAvailabilityPages() {
  revalidatePath("/availability");
  revalidatePath("/event-types");
  revalidatePath("/bookings");
}

// Get overrides for one schedule and a date range.
export async function getDateOverrides(
  scheduleId: string,
  startDate: string,
  endDate: string
) {
  const parsedStart = dateSchema.safeParse(startDate);
  const parsedEnd = dateSchema.safeParse(endDate);

  if (!parsedStart.success || !parsedEnd.success) return [];
  if (startDate > endDate) return [];

  const user = await getOwnedSchedule(scheduleId);
  if (!user) return [];

  return prisma.dateOverride.findMany({
    where: {
      scheduleId,
      date: {
        gte: toUtcDate(startDate),
        lte: toUtcDate(endDate),
      },
    },
    include: {
      timeSlots: {
        orderBy: { startTime: "asc" },
      },
    },
    orderBy: { date: "asc" },
  });
}

// Create or update an override for one date.
export async function saveDateOverride(input: unknown) {
  const parsed = saveSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const data = parsed.data;

  if (!data.isUnavailable) {
    if (data.timeSlots.length === 0) {
      return {
        success: false,
        error: "Add at least one time slot for custom hours.",
      };
    }

    const timeError = validateTimeSlots(data.timeSlots);
    if (timeError) {
      return { success: false, error: timeError };
    }
  }

  const user = await getOwnedSchedule(data.scheduleId);
  if (!user) {
    return { success: false, error: "Schedule not found." };
  }

  try {
    await prisma.dateOverride.upsert({
      where: {
        scheduleId_date: {
          scheduleId: data.scheduleId,
          date: toUtcDate(data.date),
        },
      },
      create: {
        scheduleId: data.scheduleId,
        date: toUtcDate(data.date),
        isUnavailable: data.isUnavailable,
        label: data.label || null,
        timeSlots: {
          create: data.isUnavailable ? [] : data.timeSlots,
        },
      },
      update: {
        isUnavailable: data.isUnavailable,
        label: data.label || null,
        timeSlots: {
          deleteMany: {},
          create: data.isUnavailable ? [] : data.timeSlots,
        },
      },
    });

    refreshAvailabilityPages();

    return { success: true };
  } catch (error) {
    console.error("saveDateOverride error:", error);
    return {
      success: false,
      error: "Could not save the date override.",
    };
  }
}

// Block every date in an inclusive date range.
export async function blockDateRange(input: unknown) {
  const parsed = rangeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const data = parsed.data;

  if (data.startDate > data.endDate) {
    return {
      success: false,
      error: "End date must be on or after the start date.",
    };
  }

  const start = toUtcDate(data.startDate);
  const end = toUtcDate(data.endDate);
  const numberOfDays =
    Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;

  if (numberOfDays > 366) {
    return {
      success: false,
      error: "A date range cannot exceed 366 days.",
    };
  }

  const user = await getOwnedSchedule(data.scheduleId);
  if (!user) {
    return { success: false, error: "Schedule not found." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < numberOfDays; i++) {
        const date = new Date(
          start.getTime() + i * 86_400_000
        );

        await tx.dateOverride.upsert({
          where: {
            scheduleId_date: {
              scheduleId: data.scheduleId,
              date,
            },
          },
          create: {
            scheduleId: data.scheduleId,
            date,
            isUnavailable: true,
            label: data.label || null,
          },
          update: {
            isUnavailable: true,
            label: data.label || null,
            timeSlots: {
              deleteMany: {},
            },
          },
        });
      }
    });

    refreshAvailabilityPages();

    return {
      success: true,
      count: numberOfDays,
    };
  } catch (error) {
    console.error("blockDateRange error:", error);
    return {
      success: false,
      error: "Could not block the selected date range.",
    };
  }
}

// Delete one override belonging to the user's schedule.
export async function deleteDateOverride(
  scheduleId: string,
  overrideId: string
) {
  const user = await getOwnedSchedule(scheduleId);
  if (!user) {
    return { success: false, error: "Schedule not found." };
  }

  try {
    const result = await prisma.dateOverride.deleteMany({
      where: {
        id: overrideId,
        scheduleId,
      },
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Date override not found.",
      };
    }

    refreshAvailabilityPages();

    return { success: true };
  } catch (error) {
    console.error("deleteDateOverride error:", error);
    return {
      success: false,
      error: "Could not delete the date override.",
    };
  }
}
