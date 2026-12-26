
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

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
