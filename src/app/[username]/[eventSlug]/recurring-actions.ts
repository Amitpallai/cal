
"use server";

import { addDays } from "date-fns";
import {
  formatInTimeZone,
  fromZonedTime,
} from "date-fns-tz";
import { z } from "zod";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { getAvailableSlots } from "@/lib/availability";
import { hasGoogleCalendarConflict } from "@/lib/calendar-conflicts";
import { generateBookingManagementToken } from "@/lib/booking-management-token";
import { generateRecurringStartTimes } from "@/lib/recurrence";

const recurringBookingSchema = z.object({
  username: z.string().min(1).max(80),
  eventSlug: z.string().min(1).max(80),
  attendeeName: z.string().trim().min(2).max(100),
  attendeeEmail: z.string().trim().email().max(255),
  attendeeTimeZone: z.string().min(1).max(100),
  startTime: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional(),
  frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
  interval: z.number().int().min(1).max(12).default(1),
  occurrenceCount: z.number().int().min(2).max(12),
});

type RecurringBookingInput = z.infer<
  typeof recurringBookingSchema
>;

type RecurringBookingResult =
  | {
      success: true;
      seriesId: string;
      bookings: {
        bookingId: string;
        manageToken: string;
        startTime: string;
        endTime: string;
      }[];
    }
  | {
      success: false;
      error: string;
    };

function getWeekStart(date: string) {
  const parsedDate = new Date(`${date}T12:00:00.000Z`);
  const day = parsedDate.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  return addDays(parsedDate, -daysSinceMonday)
    .toISOString()
    .slice(0, 10);
}

export async function createRecurringBooking(
  input: RecurringBookingInput,
): Promise<RecurringBookingResult> {
  const parsed = recurringBookingSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Invalid recurring booking details.",
    };
  }

  const data = parsed.data;

  try {
    const event = await prisma.eventType.findFirst({
      where: {
        slug: data.eventSlug,
        isActive: true,
        user: {
          username: data.username,
        },
      },
      select: {
        id: true,
        userId: true,
        duration: true,
        bufferBeforeMinutes: true,
        bufferAfterMinutes: true,
        bookingWindowDays: true,
        allowRecurring: true,
        maxOccurrences: true,
        maxBookingsPerDay: true,
        maxBookingsPerWeek: true,
        user: {
          select: {
            timezone: true,
          },
        },
      },
    });

    if (!event || !event.allowRecurring) {
      return {
        success: false,
        error: "Recurring bookings are not enabled for this event.",
      };
    }

    if (data.occurrenceCount > event.maxOccurrences) {
      return {
        success: false,
        error: `This event allows a maximum of ${event.maxOccurrences} occurrences.`,
      };
    }

    const timezone = event.user.timezone || "UTC";
    const firstStart = new Date(data.startTime);

    const starts = generateRecurringStartTimes({
      startTime: firstStart,
      frequency: data.frequency,
      interval: data.interval,
      timezone,
      occurrenceCount: data.occurrenceCount,
      maxOccurrences: event.maxOccurrences,
    });

    const lastStart = starts[starts.length - 1];

    const bookingWindowEnd = new Date(
      Date.now() + event.bookingWindowDays * 24 * 60 * 60_000,
    );

    if (lastStart > bookingWindowEnd) {
      return {
        success: false,
        error:
          "One or more recurring dates fall outside this event's booking window.",
      };
    }

    const availableSlots = await getAvailableSlots({
      username: data.username,
      eventSlug: data.eventSlug,
      days: Math.min(event.bookingWindowDays, 365),
    });

    const selectedBookings = starts.map((start) => {
      const slot = availableSlots.find(
        (item) =>
          new Date(item.startTime).getTime() === start.getTime(),
      );

      if (!slot) {
        return null;
      }

      return {
        startTime: new Date(slot.startTime),
        endTime: new Date(slot.endTime),
      };
    });

    if (selectedBookings.some((booking) => booking === null)) {
      return {
        success: false,
        error:
          "At least one recurring date is unavailable. Please choose another start time or recurrence.",
      };
    }

    const bookings = selectedBookings.filter(
      (booking): booking is NonNullable<typeof booking> =>
        booking !== null,
    );

    // Check Google Calendar for every occurrence.
    for (const booking of bookings) {
      const conflict = await hasGoogleCalendarConflict({
        userId: event.userId,
        startTime: booking.startTime,
        endTime: booking.endTime,
        bufferBeforeMinutes: event.bufferBeforeMinutes,
        bufferAfterMinutes: event.bufferAfterMinutes,
      });

      if (conflict) {
        return {
          success: false,
          error:
            "One of the recurring dates conflicts with the host's Google Calendar.",
        };
      }
    }

    // Ensure occurrences do not overlap each other.
    for (let index = 0; index < bookings.length; index++) {
      const current = bookings[index];

      const currentStart = new Date(
        current.startTime.getTime() -
          event.bufferBeforeMinutes * 60_000,
      );

      const currentEnd = new Date(
        current.endTime.getTime() +
          event.bufferAfterMinutes * 60_000,
      );

      for (
        let otherIndex = index + 1;
        otherIndex < bookings.length;
        otherIndex++
      ) {
        const other = bookings[otherIndex];

        const otherStart = new Date(
          other.startTime.getTime() -
            event.bufferBeforeMinutes * 60_000,
        );

        const otherEnd = new Date(
          other.endTime.getTime() +
            event.bufferAfterMinutes * 60_000,
        );

        if (
          currentStart < otherEnd &&
          currentEnd > otherStart
        ) {
          return {
            success: false,
            error:
              "The recurring schedule contains overlapping appointments.",
          };
        }
      }
    }

    const managementTokens = bookings.map(() =>
      generateBookingManagementToken(),
    );

    const result = await prisma.$transaction(async (tx) => {
      // Serialize booking creation for this host.
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${event.userId}
        FOR UPDATE
      `;

      const currentEvent = await tx.eventType.findFirst({
        where: {
          id: event.id,
          isActive: true,
          allowRecurring: true,
        },
        select: {
          id: true,
          maxOccurrences: true,
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
          maxBookingsPerDay: true,
          maxBookingsPerWeek: true,
        },
      });

      if (
        !currentEvent ||
        bookings.length > currentEvent.maxOccurrences
      ) {
        throw new Error(
          "Recurring booking settings have changed. Please try again.",
        );
      }

      // Find the complete local weeks covered by this series.
      const localDates = bookings.map((booking) =>
        formatInTimeZone(
          booking.startTime,
          timezone,
          "yyyy-MM-dd",
        ),
      );

      const weekStarts = localDates.map(getWeekStart);
      const firstWeek = weekStarts.reduce((a, b) =>
        a < b ? a : b,
      );
      const lastWeek = weekStarts.reduce((a, b) =>
        a > b ? a : b,
      );

      const weekEnd = addDays(
        new Date(`${lastWeek}T12:00:00.000Z`),
        7,
      )
        .toISOString()
        .slice(0, 10);

      const countRangeStart = fromZonedTime(
        `${firstWeek}T00:00:00`,
        timezone,
      );

      const countRangeEnd = fromZonedTime(
        `${weekEnd}T00:00:00`,
        timezone,
      );

      // Count existing active bookings for this event type.
      const existingLimitBookings = await tx.booking.findMany({
        where: {
          eventTypeId: event.id,
          status: {
            in: ["PENDING", "CONFIRMED"],
          },
          startTime: {
            gte: countRangeStart,
            lt: countRangeEnd,
          },
        },
        select: {
          startTime: true,
        },
      });

      const dailyCounts = new Map<string, number>();
      const weeklyCounts = new Map<string, number>();

      for (const existing of existingLimitBookings) {
        const localDate = formatInTimeZone(
          existing.startTime,
          timezone,
          "yyyy-MM-dd",
        );

        const localWeek = getWeekStart(localDate);

        dailyCounts.set(
          localDate,
          (dailyCounts.get(localDate) || 0) + 1,
        );

        weeklyCounts.set(
          localWeek,
          (weeklyCounts.get(localWeek) || 0) + 1,
        );
      }

      // Add every proposed occurrence to the counts.
      // This catches series that exceed a limit cumulatively.
      for (const candidate of bookings) {
        const localDate = formatInTimeZone(
          candidate.startTime,
          timezone,
          "yyyy-MM-dd",
        );

        const localWeek = getWeekStart(localDate);

        const dailyCount = (dailyCounts.get(localDate) || 0) + 1;
        const weeklyCount = (weeklyCounts.get(localWeek) || 0) + 1;

        if (
          currentEvent.maxBookingsPerDay > 0 &&
          dailyCount > currentEvent.maxBookingsPerDay
        ) {
          throw new Error(
            `Recurring booking exceeds the daily limit on ${localDate}. Please reduce the occurrences or choose another schedule.`,
          );
        }

        if (
          currentEvent.maxBookingsPerWeek > 0 &&
          weeklyCount > currentEvent.maxBookingsPerWeek
        ) {
          throw new Error(
            `Recurring booking exceeds the weekly limit for the week starting ${localWeek}. Please reduce the occurrences or choose another schedule.`,
          );
        }

        dailyCounts.set(localDate, dailyCount);
        weeklyCounts.set(localWeek, weeklyCount);
      }

      // Recheck existing bookings inside the transaction.
      const existingBookings = await tx.booking.findMany({
        where: {
          hostId: event.userId,
          status: {
            notIn: ["CANCELLED", "REJECTED"],
          },
          startTime: {
            lt: new Date(
              bookings[bookings.length - 1].endTime.getTime() +
                24 * 60 * 60_000,
            ),
          },
          endTime: {
            gt: new Date(
              bookings[0].startTime.getTime() -
                24 * 60 * 60_000,
            ),
          },
        },
        include: {
          eventType: {
            select: {
              bufferBeforeMinutes: true,
              bufferAfterMinutes: true,
            },
          },
        },
      });

      for (const candidate of bookings) {
        const candidateStart = new Date(
          candidate.startTime.getTime() -
            currentEvent.bufferBeforeMinutes * 60_000,
        );

        const candidateEnd = new Date(
          candidate.endTime.getTime() +
            currentEvent.bufferAfterMinutes * 60_000,
        );

        const conflict = existingBookings.some((existing) => {
          const existingStart = new Date(
            existing.startTime.getTime() -
              existing.eventType.bufferBeforeMinutes * 60_000,
          );

          const existingEnd = new Date(
            existing.endTime.getTime() +
              existing.eventType.bufferAfterMinutes * 60_000,
          );

          return (
            candidateStart < existingEnd &&
            candidateEnd > existingStart
          );
        });

        if (conflict) {
          throw new Error(
            "One of the recurring dates has just been booked. Please choose another schedule.",
          );
        }
      }

      const series = await tx.recurringBookingSeries.create({
        data: {
          frequency: data.frequency,
          interval: data.interval,
          timezone,
          startTime: bookings[0].startTime,
          occurrenceCount: bookings.length,
          hostId: event.userId,
          eventTypeId: event.id,
        },
        select: {
          id: true,
        },
      });

      const createdBookings: {
        bookingId: string;
        manageToken: string;
        startTime: string;
        endTime: string;
      }[] = [];

      for (let index = 0; index < bookings.length; index++) {
        const candidate = bookings[index];
        const token = managementTokens[index];

        const created = await tx.booking.create({
          data: {
            title: "Scheduled meeting",
            startTime: candidate.startTime,
            endTime: candidate.endTime,
            attendeeName: data.attendeeName,
            attendeeEmail: data.attendeeEmail.toLowerCase(),
            attendeeTimeZone: data.attendeeTimeZone,
            notes: data.notes || null,
            hostId: event.userId,
            eventTypeId: event.id,
            activities: {
              create: {
                action: "CREATED",
                actorType: "ATTENDEE",
                description: "Recurring booking created by attendee.",
              },
            },
            recurrenceSeriesId: series.id,
            recurrenceIndex: index,
            manageTokenHash: token.tokenHash,
            manageTokenExpiresAt: token.expiresAt,
          },
          select: {
            id: true,
            startTime: true,
            endTime: true,
          },
        });

        createdBookings.push({
          bookingId: created.id,
          manageToken: token.token,
          startTime: created.startTime.toISOString(),
          endTime: created.endTime.toISOString(),
        });
      }

      return {
        seriesId: series.id,
        bookings: createdBookings,
      };
    });

    revalidatePath("/bookings");

    return {
      success: true,
      seriesId: result.seriesId,
      bookings: result.bookings,
    };
  } catch (error) {
    console.error("Create recurring booking error:", error);

    return {
      success: false,
      error:
        error instanceof Error &&
        error.message.toLowerCase().includes("recurring")
          ? error.message
          : "Unable to create recurring bookings. Please try again.",
    };
  }
}

