
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import {
  getAvailableSlots,
  AvailabilityCalendarError,
  type AvailabilityDiagnosticReason,
} from "@/lib/availability";

const settingsSchema = z.object({
  eventTypeId: z.string().min(1).max(100),
  scheduleId: z.string().min(1).max(100),
  minimumNoticeMinutes: z.number().int().min(0).max(525600),
  bookingWindowDays: z.number().int().min(1).max(365),
  bufferBeforeMinutes: z.number().int().min(0).max(1440),
  bufferAfterMinutes: z.number().int().min(0).max(1440),
  allowRecurring: z.boolean(),
  maxOccurrences: z.number().int().min(2).max(12),
  maxBookingsPerDay: z.number().int().min(0).max(100),
  maxBookingsPerWeek: z.number().int().min(0).max(500),
  meetingProvider: z.enum([
    "NONE",
    "GOOGLE_MEET",
    "ZOOM",
    "IN_PERSON",
    "PHONE",
  ]),
  location: z.string().trim().max(500),
});

export async function updateEventSettings(input: unknown) {
  const parsed = settingsSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid settings.",
    };
  }

  const user = await getOrCreateDbUser();

  if (!user) {
    return {
      success: false as const,
      error: "Please sign in again.",
    };
  }

  const {
    eventTypeId,
    scheduleId,
    minimumNoticeMinutes,
    bookingWindowDays,
    bufferBeforeMinutes,
    bufferAfterMinutes,
    allowRecurring,
    maxOccurrences,
    maxBookingsPerDay,
    maxBookingsPerWeek,
    meetingProvider,
    location,
  } = parsed.data;

  try {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!schedule) {
      return {
        success: false as const,
        error: "Selected schedule was not found.",
      };
    }

    const result = await prisma.eventType.updateMany({
      where: {
        id: eventTypeId,
        userId: user.id,
      },
      data: {
        scheduleId: schedule.id,
        minimumNoticeMinutes,
        bookingWindowDays,
        bufferBeforeMinutes,
        bufferAfterMinutes,
        allowRecurring,
        maxOccurrences,
        maxBookingsPerDay,
        maxBookingsPerWeek,
        meetingProvider,
        location: location || null,
      },
    });

    if (result.count === 0) {
      return {
        success: false as const,
        error: "Event type not found.",
      };
    }

    revalidatePath("/event-types");
    revalidatePath(`/event-types/${eventTypeId}/settings`);
    revalidatePath("/schedules");

    return { success: true as const };
  } catch (error) {
    console.error("Update event settings error:", error);

    return {
      success: false as const,
      error: "Unable to save event settings.",
    };
  }
}

const diagnosticReasons: AvailabilityDiagnosticReason[] = [
  "booking_limit",
  "date_unavailable",
  "no_working_hours",
  "minimum_notice",
  "booking_conflict",
  "calendar_conflict",
  "no_schedule",
  "event_not_found",
];

export async function getEventAvailabilityDiagnostics(
  eventTypeId: string,
) {
  const user = await getOrCreateDbUser();

  if (!user) {
    return {
      success: false as const,
      error: "Please sign in again.",
    };
  }

  try {
    const event = await prisma.eventType.findFirst({
      where: {
        id: eventTypeId,
        userId: user.id,
      },
      select: {
        slug: true,
        user: {
          select: {
            username: true,
          },
        },
      },
    });

    if (!event || !event.user.username) {
      return {
        success: false as const,
        error: "Event type not found.",
      };
    }

    const diagnostics = Object.fromEntries(
      diagnosticReasons.map((reason) => [
        reason,
        { dates: [] as string[], blockedSlots: 0, occurrences: 0 },
      ]),
    ) as Record<
      AvailabilityDiagnosticReason,
      { dates: string[]; blockedSlots: number; occurrences: number }
    >;

    const slots = await getAvailableSlots({
      username: event.user.username,
      eventSlug: event.slug,
      days: 30,
      onDiagnostic: (reason, date, blockedSlot) => {
        const item = diagnostics[reason];
        item.occurrences += 1;

        if (date && !item.dates.includes(date)) {
          item.dates.push(date);
        }

        if (blockedSlot) {
          item.blockedSlots += 1;
        }
      },
    });

    return {
      success: true as const,
      slotsFound: slots.length,
      diagnostics,
    };
  } catch (error) {
    if (error instanceof AvailabilityCalendarError) {
      return {
        success: false as const,
        error:
          "Calendar availability could not be checked. Check your calendar connection and try again.",
      };
    }

    console.error("Availability diagnostics error:", error);

    return {
      success: false as const,
      error: "Unable to run availability diagnostics.",
    };
  }
}
