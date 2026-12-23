"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const availabilitySchema = z.object({
  scheduleId: z.string().min(1),
  timezone: z.string().min(1).max(100),
  availability: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        startTime: z.string().regex(timePattern),
        endTime: z.string().regex(timePattern),
        isActive: z.boolean(),
      }),
    )
    .max(50),
});

function isValidTimeZone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });
    return true;
  } catch {
    return false;
  }
}

async function getDefaultSchedule(userId: string) {
  const existing = await prisma.schedule.findFirst({
    where: { userId, isDefault: true },
  });

  if (existing) return existing;

  return prisma.schedule.create({
    data: {
      name: "Default",
      isDefault: true,
      userId,
    },
  });
}

export async function getAvailability(scheduleId?: string) {
  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false as const,
        error: "Please sign in again.",
      };
    }

    const defaultSchedule = await getDefaultSchedule(user.id);

    const schedules = await prisma.schedule.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        isDefault: true,
      },
    });

    const selectedSchedule = scheduleId
      ? schedules.find((item) => item.id === scheduleId)
      : defaultSchedule;

    if (!selectedSchedule) {
      return {
        success: false as const,
        error: "The selected schedule does not exist.",
      };
    }

    const [availability, profile] = await Promise.all([
      prisma.availability.findMany({
        where: {
          userId: user.id,
          scheduleId: selectedSchedule.id,
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
      prisma.user.findUnique({
        where: { id: user.id },
        select: { timezone: true },
      }),
    ]);

    return {
      success: true as const,
      availability,
      schedules,
      scheduleId: selectedSchedule.id,
      timezone: profile?.timezone || "Asia/Kolkata",
    };
  } catch (error) {
    console.error("Get availability error:", error);

    return {
      success: false as const,
      error: "Unable to load your availability.",
    };
  }
}

export async function saveAvailability(input: unknown) {
  const parsed = availabilitySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid availability.",
    };
  }

  const { scheduleId, timezone, availability } = parsed.data;

 if (!isValidTimeZone(timezone)) {
  return {
    success: false as const,
    error: "Please select a valid timezone.",
  };
}
  for (const item of availability) {
    if (item.isActive && item.endTime <= item.startTime) {
      return {
        success: false as const,
        error: "End time must be later than start time.",
      };
    }
  }

  for (let i = 0; i < availability.length; i++) {
    const current = availability[i];

    if (!current.isActive) continue;

    for (let j = i + 1; j < availability.length; j++) {
      const other = availability[j];

      if (
        other.isActive &&
        current.dayOfWeek === other.dayOfWeek &&
        current.startTime < other.endTime &&
        current.endTime > other.startTime
      ) {
        return {
          success: false as const,
          error: "Availability periods cannot overlap.",
        };
      }
    }
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false as const,
        error: "Please sign in again.",
      };
    }

    const ownedSchedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!ownedSchedule) {
      return {
        success: false as const,
        error: "Invalid schedule selected.",
      };
    }

    await prisma.$transaction(async (tx) => {
      // Timezone belongs to the user, not to an individual schedule.
      await tx.user.update({
        where: { id: user.id },
        data: { timezone },
      });

      // Only replace availability belonging to this schedule.
      await tx.availability.deleteMany({
        where: {
          userId: user.id,
          scheduleId: ownedSchedule.id,
        },
      });

      if (availability.length > 0) {
        await tx.availability.createMany({
          data: availability.map((item) => ({
            userId: user.id,
            scheduleId: ownedSchedule.id,
            dayOfWeek: item.dayOfWeek,
            startTime: item.startTime,
            endTime: item.endTime,
            isActive: item.isActive,
          })),
        });
      }
    });

    revalidatePath("/availability");
    revalidatePath("/schedules");
    revalidatePath("/event-types");
    revalidatePath("/bookings");

    return { success: true as const };
  } catch (error) {
    console.error("Save availability error:", error);

    return {
      success: false as const,
      error: "Unable to save your availability.",
    };
  }
}
