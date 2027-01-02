
import { addDays } from "date-fns";
import {
  formatInTimeZone,
  fromZonedTime,
} from "date-fns-tz";

import { prisma } from "@/lib/prisma";
import { getGoogleCalendarBusyTimes } from "@/lib/google-calendar";

type GetAvailableSlotsInput = {
  username: string;
  eventSlug: string;
  days?: number;
  excludeBookingId?: string;
  onDiagnostic?: (reason: AvailabilityDiagnosticReason, date?: string, blockedSlot?: boolean) => void;
};

export type AvailabilityDiagnosticReason =
  | "booking_limit"
  | "date_unavailable"
  | "no_working_hours"
  | "minimum_notice"
  | "booking_conflict"
  | "calendar_conflict"
  | "no_schedule"
  | "event_not_found";

export type AvailableSlot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

type BookingWithBuffers = {
  startTime: Date;
  endTime: Date;
  eventTypeId: string;
  status:
    | "PENDING"
    | "CONFIRMED"
    | "CANCELLED"
    | "REJECTED"
    | "COMPLETED";
  eventType: {
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
  };
};

type TimeWindow = {
  startTime: string;
  endTime: string;
};

type BusyInterval = {
  start: Date;
  end: Date;
};

export class AvailabilityCalendarError extends Error {
  constructor() {
    super("Unable to check Google Calendar availability.");
    this.name = "AvailabilityCalendarError";
  }
}

function getLocalDate(date: Date, timezone: string) {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd");
}

function getWeekStart(date: string) {
  const parsedDate = new Date(`${date}T12:00:00.000Z`);
  const day = parsedDate.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  return addDays(parsedDate, -daysSinceMonday)
    .toISOString()
    .slice(0, 10);
}

function timeToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(
    remainingMinutes,
  ).padStart(2, "0")}`;
}

function hasBookingConflict(
  candidateStart: Date,
  candidateEnd: Date,
  currentBufferBefore: number,
  currentBufferAfter: number,
  bookings: BookingWithBuffers[],
) {
  const blockedStart = new Date(
    candidateStart.getTime() - currentBufferBefore * 60_000,
  );

  const blockedEnd = new Date(
    candidateEnd.getTime() + currentBufferAfter * 60_000,
  );

  return bookings.some((booking) => {
    const existingBlockedStart = new Date(
      booking.startTime.getTime() -
        booking.eventType.bufferBeforeMinutes * 60_000,
    );

    const existingBlockedEnd = new Date(
      booking.endTime.getTime() +
        booking.eventType.bufferAfterMinutes * 60_000,
    );

    return (
      blockedStart < existingBlockedEnd &&
      blockedEnd > existingBlockedStart
    );
  });
}

function hasExternalCalendarConflict(
  candidateStart: Date,
  candidateEnd: Date,
  bufferBeforeMinutes: number,
  bufferAfterMinutes: number,
  busyIntervals: BusyInterval[],
) {
  const blockedStart = new Date(
    candidateStart.getTime() - bufferBeforeMinutes * 60_000,
  );

  const blockedEnd = new Date(
    candidateEnd.getTime() + bufferAfterMinutes * 60_000,
  );

  return busyIntervals.some(
    (interval) =>
      blockedStart < interval.end &&
      blockedEnd > interval.start,
  );
}

export async function getAvailableSlots({
  username,
  eventSlug,
  days = 30,
  excludeBookingId,
  onDiagnostic,
}: GetAvailableSlotsInput): Promise<AvailableSlot[]> {
  const event = await prisma.eventType.findFirst({
    where: {
      slug: eventSlug,
      isActive: true,
      user: { username },
    },
    select: {
      id: true,
      userId: true,
      scheduleId: true,
      duration: true,
      bufferBeforeMinutes: true,
      bufferAfterMinutes: true,
      minimumNoticeMinutes: true,
      bookingWindowDays: true,
      maxBookingsPerDay: true,
      maxBookingsPerWeek: true,
      user: {
        select: {
          timezone: true,
        },
      },
    },
  });

  if (!event) {
    onDiagnostic?.("no_schedule");
    return [];
  }

  let scheduleId = event.scheduleId;

  if (!scheduleId) {
    const defaultSchedule = await prisma.schedule.findFirst({
      where: {
        userId: event.userId,
        isDefault: true,
      },
      select: { id: true },
    });

    if (!defaultSchedule) {
      onDiagnostic?.("no_schedule");
      return [];
    }

    scheduleId = defaultSchedule.id;
  }

  const availability = await prisma.availability.findMany({
    where: {
      userId: event.userId,
      scheduleId,
      isActive: true,
    },
    orderBy: [
      { dayOfWeek: "asc" },
      { startTime: "asc" },
    ],
  });

  const timezone = event.user.timezone || "UTC";
  const now = new Date();

  const minimumStartTime = new Date(
    now.getTime() + event.minimumNoticeMinutes * 60_000,
  );

  const daysToCheck = Math.max(
    1,
    Math.min(days, event.bookingWindowDays, 365),
  );

  const today = getLocalDate(now, timezone);

  const calendarStart = new Date(`${today}T12:00:00.000Z`);

  const lastCalendarDate = addDays(
    calendarStart,
    daysToCheck - 1,
  );

  const lastDate = lastCalendarDate.toISOString().slice(0, 10);

  const queryStart = fromZonedTime(
    `${today}T00:00:00`,
    timezone,
  );

  const queryEnd = fromZonedTime(
    `${lastDate}T23:59:59`,
    timezone,
  );

  const dateOverrides = await prisma.dateOverride.findMany({
    where: {
      scheduleId,
      date: {
        gte: new Date(`${today}T00:00:00.000Z`),
        lte: new Date(`${lastDate}T00:00:00.000Z`),
      },
    },
    select: {
      date: true,
      isUnavailable: true,
      timeSlots: {
        select: {
          startTime: true,
          endTime: true,
        },
        orderBy: {
          startTime: "asc",
        },
      },
    },
  });

  const overridesByDate = new Map<
    string,
    (typeof dateOverrides)[number]
  >();

  for (const override of dateOverrides) {
    const dateKey = override.date.toISOString().slice(0, 10);
    overridesByDate.set(dateKey, override);
  }

  // Existing bookings across every event type block the host.
  const bookings: BookingWithBuffers[] =
    await prisma.booking.findMany({
      where: {
        hostId: event.userId,
        status: {
          notIn: ["CANCELLED", "REJECTED"],
        },
        ...(excludeBookingId
          ? { id: { not: excludeBookingId } }
          : {}),
        startTime: {
          lt: new Date(queryEnd.getTime() + 24 * 60 * 60_000),
        },
        endTime: {
          gt: new Date(queryStart.getTime() - 24 * 60 * 60_000),
        },
      },
      select: {
        startTime: true,
        endTime: true,
        eventTypeId: true,
        status: true,
        eventType: {
          select: {
            bufferBeforeMinutes: true,
            bufferAfterMinutes: true,
          },
        },
      },
    });

  // Count active bookings for this event type in the host's timezone.
  const dailyBookingCounts = new Map<string, number>();
  const weeklyBookingCounts = new Map<string, number>();

  for (const booking of bookings) {
    if (
      booking.eventTypeId !== event.id ||
      (booking.status !== "PENDING" &&
        booking.status !== "CONFIRMED")
    ) {
      continue;
    }

    const bookingDate = getLocalDate(
      booking.startTime,
      timezone,
    );

    const weekStart = getWeekStart(bookingDate);

    dailyBookingCounts.set(
      bookingDate,
      (dailyBookingCounts.get(bookingDate) || 0) + 1,
    );

    weeklyBookingCounts.set(
      weekStart,
      (weeklyBookingCounts.get(weekStart) || 0) + 1,
    );
  }

  // Google Calendar busy intervals.
  // Fail closed if a connected calendar cannot be checked.
  let externalBusyTimes: BusyInterval[];

  try {
    externalBusyTimes = await getGoogleCalendarBusyTimes(
      event.userId,
      new Date(queryStart.getTime() - 24 * 60 * 60_000),
      new Date(queryEnd.getTime() + 24 * 60 * 60_000),
    );
    } catch (error) {
    console.error(
      "Unable to check Google Calendar availability:",
      error,
    );

    throw new AvailabilityCalendarError();
  }

  const availabilityByDay = new Map<number, TimeWindow[]>();

  for (const item of availability) {
    const existing = availabilityByDay.get(item.dayOfWeek) || [];

    availabilityByDay.set(item.dayOfWeek, [
      ...existing,
      {
        startTime: item.startTime,
        endTime: item.endTime,
      },
    ]);
  }

  const slots: AvailableSlot[] = [];

  const intervalMinutes =
    event.duration +
    event.bufferBeforeMinutes +
    event.bufferAfterMinutes;

  if (
    event.duration <= 0 ||
    intervalMinutes <= 0 ||
    event.bookingWindowDays <= 0
  ) {
    return [];
  }

  for (let dayOffset = 0; dayOffset < daysToCheck; dayOffset++) {
    const calendarDate = addDays(calendarStart, dayOffset);
    const date = calendarDate.toISOString().slice(0, 10);
    const dayOfWeek = calendarDate.getUTCDay();

    const dailyCount = dailyBookingCounts.get(date) || 0;
    const weekStart = getWeekStart(date);
    const weeklyCount = weeklyBookingCounts.get(weekStart) || 0;

    // Skip dates where this event type has reached either limit.
    if (
      (event.maxBookingsPerDay > 0 &&
        dailyCount >= event.maxBookingsPerDay) ||
      (event.maxBookingsPerWeek > 0 &&
        weeklyCount >= event.maxBookingsPerWeek)
    ) {
      onDiagnostic?.("booking_limit", date);
      continue;
    }

    const override = overridesByDate.get(date);

    if (override?.isUnavailable) {
      onDiagnostic?.("date_unavailable", date);
      continue;
    }

    const dailyAvailability: TimeWindow[] = override
      ? override.timeSlots
      : availabilityByDay.get(dayOfWeek) || [];

    if (dailyAvailability.length === 0) {
      onDiagnostic?.("no_working_hours", date);
      continue;
    }

    for (const item of dailyAvailability) {
      const startMinutes = timeToMinutes(item.startTime);
      const endMinutes = timeToMinutes(item.endTime);

      if (
        !Number.isFinite(startMinutes) ||
        !Number.isFinite(endMinutes) ||
        startMinutes < 0 ||
        endMinutes > 1440 ||
        endMinutes <= startMinutes
      ) {
        continue;
      }

      for (
        let minute = startMinutes;
        minute + event.duration <= endMinutes;
        minute += intervalMinutes
      ) {
        const localStart =
          `${date}T${minutesToTime(minute)}:00`;

        const localEnd =
          `${date}T${minutesToTime(minute + event.duration)}:00`;

        const startTime = fromZonedTime(localStart, timezone);
        const endTime = fromZonedTime(localEnd, timezone);

        if (
          !Number.isFinite(startTime.getTime()) ||
          !Number.isFinite(endTime.getTime()) ||
          endTime <= startTime
        ) {
          continue;
        }

        if (startTime < minimumStartTime) {
          onDiagnostic?.("minimum_notice", date, true);
          continue;
        }

        if (
          hasBookingConflict(
            startTime,
            endTime,
            event.bufferBeforeMinutes,
            event.bufferAfterMinutes,
            bookings,
          )
        ) {
          onDiagnostic?.("booking_conflict", date, true);
          continue;
        }

        if (
          hasExternalCalendarConflict(
            startTime,
            endTime,
            event.bufferBeforeMinutes,
            event.bufferAfterMinutes,
            externalBusyTimes,
          )
        ) {
          onDiagnostic?.("calendar_conflict", date, true);
          continue;
        }

        slots.push({
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          date,
          displayTime: formatInTimeZone(
            startTime,
            timezone,
            "hh:mm a",
          ),
        });
      }
    }
  }

  return slots.sort(
    (a, b) =>
      new Date(a.startTime).getTime() -
      new Date(b.startTime).getTime(),
  );
}
