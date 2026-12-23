
import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

import { prisma } from "@/lib/prisma";
import { getGoogleCalendarBusyTimes } from "@/lib/google-calendar";

export type Slot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

type BusyInterval = {
  start: Date;
  end: Date;
};

type Booking = {
  id: string;
  startTime: Date;
  endTime: Date;
  eventTypeId: string;
  status: string;
  hostId: string;
  teamHosts: { userId: string }[];
  eventType: {
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
  };
};

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(value: number) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function getWeekStart(date: string) {
  const parsed = new Date(`${date}T12:00:00.000Z`);
  const day = parsed.getUTCDay();

  return addDays(parsed, -((day + 6) % 7))
    .toISOString()
    .slice(0, 10);
}

function hasBookingConflict(
  start: Date,
  end: Date,
  bufferBefore: number,
  bufferAfter: number,
  bookings: Booking[],
) {
  const blockedStart = start.getTime() - bufferBefore * 60_000;
  const blockedEnd = end.getTime() + bufferAfter * 60_000;

  return bookings.some((booking) => {
    const existingStart =
      booking.startTime.getTime() -
      booking.eventType.bufferBeforeMinutes * 60_000;

    const existingEnd =
      booking.endTime.getTime() +
      booking.eventType.bufferAfterMinutes * 60_000;

    return blockedStart < existingEnd && blockedEnd > existingStart;
  });
}

function hasCalendarConflict(
  start: Date,
  end: Date,
  bufferBefore: number,
  bufferAfter: number,
  busy: BusyInterval[],
) {
  const blockedStart = start.getTime() - bufferBefore * 60_000;
  const blockedEnd = end.getTime() + bufferAfter * 60_000;

  return busy.some(
    (item) =>
      blockedStart < item.end.getTime() &&
      blockedEnd > item.start.getTime(),
  );
}

function getBookingHosts(booking: Booking) {
  return new Set([
    booking.hostId,
    ...booking.teamHosts.map((host) => host.userId),
  ]);
}

export async function getMemberSlots(input: {
  userId: string;
  timezone: string;
  event: {
    id: string;
    duration: number;
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
    minimumNoticeMinutes: number;
    bookingWindowDays: number;
    maxBookingsPerDay: number;
    maxBookingsPerWeek: number;
  };
  days: number;
  excludeBookingId?: string;
}): Promise<Slot[]> {
  const { userId, event } = input;
  const timezone = input.timezone || "UTC";

  const schedule = await prisma.schedule.findFirst({
    where: {
      userId,
      isDefault: true,
    },
    select: { id: true },
  });

  if (!schedule) return [];

  const availability = await prisma.availability.findMany({
    where: {
      userId,
      scheduleId: schedule.id,
      isActive: true,
    },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

  const now = new Date();
  const minimumStart = new Date(
    now.getTime() + event.minimumNoticeMinutes * 60_000,
  );

  const daysToCheck = Math.max(
    1,
    Math.min(input.days, event.bookingWindowDays, 365),
  );

  const today = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const calendarStart = new Date(`${today}T12:00:00.000Z`);
  const lastDate = addDays(calendarStart, daysToCheck - 1)
    .toISOString()
    .slice(0, 10);

  const queryStart = fromZonedTime(`${today}T00:00:00`, timezone);
  const queryEnd = fromZonedTime(`${lastDate}T23:59:59`, timezone);

  const dateOverrides = await prisma.dateOverride.findMany({
    where: {
      scheduleId: schedule.id,
      date: {
        gte: new Date(`${today}T00:00:00.000Z`),
        lte: new Date(`${lastDate}T00:00:00.000Z`),
      },
    },
    select: {
      date: true,
      isUnavailable: true,
      timeSlots: {
        select: { startTime: true, endTime: true },
        orderBy: { startTime: "asc" },
      },
    },
  });

  const overrides = new Map(
    dateOverrides.map((item) => [
      item.date.toISOString().slice(0, 10),
      item,
    ]),
  );

  const bookings = (await prisma.booking.findMany({
    where: {
      ...(input.excludeBookingId ? { id: { not: input.excludeBookingId } } : {}),
      OR: [
        { hostId: userId },
        { teamHosts: { some: { userId } } },
      ],
      status: { notIn: ["CANCELLED", "REJECTED"] },
      startTime: {
        lt: new Date(queryEnd.getTime() + 24 * 60 * 60_000),
      },
      endTime: {
        gt: new Date(queryStart.getTime() - 24 * 60 * 60_000),
      },
    },
    include: {
      teamHosts: { select: { userId: true } },
      eventType: {
        select: {
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
        },
      },
    },
  })) as Booking[];

  const memberBookings = bookings.filter((booking) =>
    getBookingHosts(booking).has(userId),
  );

  const dailyCounts = new Map<string, number>();
  const weeklyCounts = new Map<string, number>();

  for (const booking of memberBookings) {
    if (
      booking.eventTypeId !== event.id ||
      !["PENDING", "CONFIRMED"].includes(booking.status)
    ) {
      continue;
    }

    const date = formatInTimeZone(
      booking.startTime,
      timezone,
      "yyyy-MM-dd",
    );
    const week = getWeekStart(date);

    dailyCounts.set(date, (dailyCounts.get(date) ?? 0) + 1);
    weeklyCounts.set(week, (weeklyCounts.get(week) ?? 0) + 1);
  }

  let externalBusy: BusyInterval[];

  try {
    externalBusy = await getGoogleCalendarBusyTimes(
      userId,
      new Date(queryStart.getTime() - 24 * 60 * 60_000),
      new Date(queryEnd.getTime() + 24 * 60 * 60_000),
    );
  } catch (error) {
    console.error("Team member calendar check failed:", {
      userId,
      error,
    });
    return [];
  }

  const availabilityByDay = new Map<
    number,
    { startTime: string; endTime: string }[]
  >();

  for (const item of availability) {
    const windows = availabilityByDay.get(item.dayOfWeek) ?? [];
    windows.push({
      startTime: item.startTime,
      endTime: item.endTime,
    });
    availabilityByDay.set(item.dayOfWeek, windows);
  }

  const interval =
    event.duration +
    event.bufferBeforeMinutes +
    event.bufferAfterMinutes;

  if (
    event.duration <= 0 ||
    interval <= 0 ||
    event.bookingWindowDays <= 0
  ) {
    return [];
  }

  const slots: Slot[] = [];

  for (let offset = 0; offset < daysToCheck; offset++) {
    const calendarDate = addDays(calendarStart, offset);
    const date = calendarDate.toISOString().slice(0, 10);
    const dayOfWeek = calendarDate.getUTCDay();

    const dailyCount = dailyCounts.get(date) ?? 0;
    const weeklyCount = weeklyCounts.get(getWeekStart(date)) ?? 0;

    if (
      (event.maxBookingsPerDay > 0 &&
        dailyCount >= event.maxBookingsPerDay) ||
      (event.maxBookingsPerWeek > 0 &&
        weeklyCount >= event.maxBookingsPerWeek)
    ) {
      continue;
    }

    const override = overrides.get(date);

    if (override?.isUnavailable) continue;

    const windows = override
      ? override.timeSlots
      : availabilityByDay.get(dayOfWeek) ?? [];

    for (const window of windows) {
      const startMinutes = timeToMinutes(window.startTime);
      const endMinutes = timeToMinutes(window.endTime);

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
        minute += interval
      ) {
        const start = fromZonedTime(
          `${date}T${minutesToTime(minute)}:00`,
          timezone,
        );

        const end = fromZonedTime(
          `${date}T${minutesToTime(minute + event.duration)}:00`,
          timezone,
        );

        if (
          !Number.isFinite(start.getTime()) ||
          !Number.isFinite(end.getTime()) ||
          end <= start ||
          start < minimumStart
        ) {
          continue;
        }

        if (
          hasBookingConflict(
            start,
            end,
            event.bufferBeforeMinutes,
            event.bufferAfterMinutes,
            memberBookings,
          )
        ) {
          continue;
        }

        if (
          hasCalendarConflict(
            start,
            end,
            event.bufferBeforeMinutes,
            event.bufferAfterMinutes,
            externalBusy,
          )
        ) {
          continue;
        }

        slots.push({
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          date,
          displayTime: formatInTimeZone(start, timezone, "hh:mm a"),
        });
      }
    }
  }

  return slots;
}

export async function getTeamAvailableSlots(input: {
  teamSlug: string;
  eventSlug: string;
  days?: number;
}) {
  const days = Math.max(1, Math.min(input.days ?? 30, 90));

  const teamEvent = await prisma.teamEvent.findFirst({
    where: {
      team: {
        slug: input.teamSlug,
        isActive: true,
      },
      eventType: {
        slug: input.eventSlug,
        isActive: true,
      },
    },
    select: {
      schedulingMode: true,
      eventType: {
        select: {
          id: true,
          duration: true,
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
          minimumNoticeMinutes: true,
          bookingWindowDays: true,
          maxBookingsPerDay: true,
          maxBookingsPerWeek: true,
        },
      },
      members: {
        where: {
          teamMember: { isActive: true },
        },
        select: {
          teamMember: {
            select: {
              user: {
                select: {
                  id: true,
                  timezone: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!teamEvent || teamEvent.members.length === 0) return [];

  const event = teamEvent.eventType;

  const memberSlots = await Promise.all(
    teamEvent.members.map(({ teamMember }) =>
      getMemberSlots({
        userId: teamMember.user.id,
        timezone: teamMember.user.timezone,
        event,
        days,
      }),
    ),
  );

  if (teamEvent.schedulingMode === "COLLECTIVE") {
    const counts = new Map<string, number>();

    for (const slots of memberSlots) {
      for (const slot of slots) {
        counts.set(
          slot.startTime,
          (counts.get(slot.startTime) ?? 0) + 1,
        );
      }
    }

    const requiredMembers = memberSlots.length;

    return memberSlots[0]
      .filter(
        (slot) => counts.get(slot.startTime) === requiredMembers,
      )
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() -
          new Date(b.startTime).getTime(),
      );
  }

  const unique = new Map<string, Slot>();

  for (const slots of memberSlots) {
    for (const slot of slots) {
      unique.set(slot.startTime, slot);
    }
  }

  return [...unique.values()].sort(
    (a, b) =>
      new Date(a.startTime).getTime() -
      new Date(b.startTime).getTime(),
  );
}
