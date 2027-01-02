
"use server";

import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { hashBookingManagementToken } from "@/lib/booking-management-token";
import { getAvailableSlots } from "@/lib/availability";
import { getMemberSlots } from "@/lib/team-availability";
import { hasGoogleCalendarConflict } from "@/lib/calendar-conflicts";
import {
  deleteBookingGoogleCalendarEvents,
  syncConfirmedBookingToGoogle,
} from "@/lib/google-calendar-events";
import {
  deleteZoomMeetingForBooking,
  updateZoomMeetingForBooking,
} from "@/lib/zoom-meetings";
import { dispatchBookingWorkflow } from "@/lib/workflows";
import { dispatchBookingWebhooks } from "@/lib/webhooks";

import type { Prisma } from "@/generated/prisma/client";

type ActionResult =
  | { success: true }
  | { success: false; error: string };

type AvailableSlot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

type RescheduleSlotsResult =
  | { success: true; slots: AvailableSlot[] }
  | { success: false; error: string };

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

const rescheduleSchema = z.object({
  token: tokenSchema,
  startTime: z.string().datetime({ offset: true }),
});

function getTokenHash(token: string) {
  const parsed = tokenSchema.safeParse(token);
  return parsed.success ? hashBookingManagementToken(parsed.data) : null;
}


async function findManagedBooking(token: string) {
  const tokenHash = getTokenHash(token);

  if (!tokenHash) return null;

  return prisma.booking.findFirst({
    where: {
      manageTokenHash: tokenHash,
      manageTokenExpiresAt: { gt: new Date() },
    },
    include: {
      eventType: {
        select: {
          id: true,
          slug: true,
          duration: true,
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
          minimumNoticeMinutes: true,
          bookingWindowDays: true,
          maxBookingsPerDay: true,
          maxBookingsPerWeek: true,
          teamEvent: {
            select: {
              schedulingMode: true,
              teamId: true,
            },
          },
        },
      },
      host: {
        select: {
          id: true,
          username: true,
          timezone: true,
        },
      },
      teamHosts: {
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              timezone: true,
            },
          },
        },
      },
    },
  });
}


function getBookingHostIds(booking: {
  hostId: string;
  teamHosts: { userId: string }[];
}) {
  return [...new Set([
    booking.hostId,
    ...booking.teamHosts.map((host) => host.userId),
  ])].sort();
}

async function lockBookingHosts(
  tx: Prisma.TransactionClient,
  hostIds: string[],
) {
  for (const hostId of [...hostIds].sort()) {
    await tx.$queryRaw`
      SELECT "id"
      FROM "User"
      WHERE "id" = ${hostId}
      FOR UPDATE
    `;
  }
}

function overlaps(
  start: Date,
  end: Date,
  otherStart: Date,
  otherEnd: Date,
  bufferBefore: number,
  bufferAfter: number,
  otherBufferBefore: number,
  otherBufferAfter: number,
) {
  const candidateStart = start.getTime() - bufferBefore * 60_000;
  const candidateEnd = end.getTime() + bufferAfter * 60_000;
  const existingStart =
    otherStart.getTime() - otherBufferBefore * 60_000;
  const existingEnd =
    otherEnd.getTime() + otherBufferAfter * 60_000;

  return candidateStart < existingEnd && candidateEnd > existingStart;
}

async function getTeamHostSlots(
  booking: NonNullable<Awaited<ReturnType<typeof findManagedBooking>>>,
) {
  const hostIds = getBookingHostIds(booking);

  const hosts = await prisma.user.findMany({
    where: { id: { in: hostIds } },
    select: {
      id: true,
      timezone: true,
    },
  });

  const event = booking.eventType;

  const memberSlots = await Promise.all(
    hosts.map((host) =>
      getMemberSlots({
        userId: host.id,
        timezone: host.timezone || "UTC",
        event: {
          id: event.id,
          duration: event.duration,
          bufferBeforeMinutes: event.bufferBeforeMinutes,
          bufferAfterMinutes: event.bufferAfterMinutes,
          minimumNoticeMinutes: event.minimumNoticeMinutes,
          bookingWindowDays: event.bookingWindowDays,
          maxBookingsPerDay: event.maxBookingsPerDay,
          maxBookingsPerWeek: event.maxBookingsPerWeek,
        },
        days: 90,
        excludeBookingId: booking.id,
      }),
    ),
  );

  if (memberSlots.length === 0) return [];

  if (booking.eventType.teamEvent?.schedulingMode === "COLLECTIVE") {
    const counts = new Map<string, number>();

    for (const slots of memberSlots) {
      for (const slot of slots) {
        counts.set(
          slot.startTime,
          (counts.get(slot.startTime) ?? 0) + 1,
        );
      }
    }

    return memberSlots[0]
      .filter((slot) => counts.get(slot.startTime) === memberSlots.length)
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() -
          new Date(b.startTime).getTime(),
      );
  }

  return memberSlots
    .flat()
    .filter(
      (slot, index, all) =>
        all.findIndex((item) => item.startTime === slot.startTime) === index,
    )
    .sort(
      (a, b) =>
        new Date(a.startTime).getTime() -
        new Date(b.startTime).getTime(),
    );
}

export async function cancelBookingWithToken(
  token: string,
): Promise<ActionResult> {
  try {
    const booking = await findManagedBooking(token);

    if (!booking) {
      return {
        success: false,
        error: "This booking link is invalid or has expired.",
      };
    }

    const hostIds = getBookingHostIds(booking);
    const tokenHash = hashBookingManagementToken(token);

    const result = await prisma.$transaction(async (tx) => {
      await lockBookingHosts(tx, hostIds);

      const updated = await tx.booking.updateMany({
        where: {
          id: booking.id,
          hostId: booking.hostId,
          manageTokenHash: tokenHash,
          manageTokenExpiresAt: { gt: new Date() },
          startTime: { gt: new Date() },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        data: { status: "CANCELLED" },
      });

      if (updated.count > 0) {
        await tx.bookingActivity.create({
          data: {
            bookingId: booking.id,
            action: "CANCELLED",
            actorType: "ATTENDEE",
            description: "Booking cancelled by attendee.",
          },
        });
      }

      return updated.count;
    });

    if (result === 0) {
      return {
        success: false,
        error: "This booking can no longer be cancelled.",
      };
    }

    try {
      await deleteBookingGoogleCalendarEvents(booking.id);
    } catch (error) {
      console.error("Google Calendar cancellation sync error:", error);
    }

    try {
      await deleteZoomMeetingForBooking(booking.id);
    } catch (error) {
      console.error("Zoom cancellation sync error:", error);
    }

    await dispatchBookingWorkflow(booking.id, "BOOKING_CANCELLED");
    await dispatchBookingWebhooks(booking.id, "BOOKING_CANCELLED");

    return { success: true };
  } catch (error) {
    console.error("Token booking cancellation error:", error);

    return {
      success: false,
      error: "Unable to cancel this booking. Please try again.",
    };
  }
}

export async function getRescheduleSlots(
  token: string,
): Promise<RescheduleSlotsResult> {
  try {
    const booking = await findManagedBooking(token);

    if (!booking) {
      return {
        success: false,
        error: "This booking link is invalid or has expired.",
      };
    }

    if (
      booking.startTime <= new Date() ||
      !["PENDING", "CONFIRMED"].includes(booking.status)
    ) {
      return {
        success: false,
        error: "This booking can no longer be rescheduled.",
      };
    }

    if (booking.eventType.teamEvent) {
      const slots = await getTeamHostSlots(booking);

      return {
        success: true,
        slots: slots.map((slot) => ({
          startTime: slot.startTime,
          endTime: slot.endTime,
          date: slot.date,
          displayTime: slot.displayTime,
        })),
      };
    }

    const slots = await getAvailableSlots({
      username: booking.host.username,
      eventSlug: booking.eventType.slug,
      days: 90,
      excludeBookingId: booking.id,
    });

    return {
      success: true,
      slots: slots.map((slot) => ({
        startTime: slot.startTime,
        endTime: slot.endTime,
        date: slot.date,
        displayTime: slot.displayTime,
      })),
    };
  } catch (error) {
    console.error("Load reschedule slots error:", error);

    return {
      success: false,
      error: "Unable to load available times. Please try again.",
    };
  }
}

export async function rescheduleBookingWithToken(input: {
  token: string;
  startTime: string;
}): Promise<ActionResult> {
  const parsed = rescheduleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid rescheduling details.",
    };
  }

  try {
    const { token, startTime: requestedStartTime } = parsed.data;
    const booking = await findManagedBooking(token);

    if (!booking) {
      return {
        success: false,
        error: "This booking link is invalid or has expired.",
      };
    }

    if (
      booking.startTime <= new Date() ||
      !["PENDING", "CONFIRMED"].includes(booking.status)
    ) {
      return {
        success: false,
        error: "This booking can no longer be rescheduled.",
      };
    }

    const isTeamBooking = Boolean(booking.eventType.teamEvent);

    const availableSlots = isTeamBooking
      ? await getTeamHostSlots(booking)
      : await getAvailableSlots({
          username: booking.host.username,
          eventSlug: booking.eventType.slug,
          days: 90,
          excludeBookingId: booking.id,
        });

    const selectedSlot = availableSlots.find(
      (slot) =>
        new Date(slot.startTime).getTime() ===
        new Date(requestedStartTime).getTime(),
    );

    if (!selectedSlot) {
      return {
        success: false,
        error: "That time is no longer available. Please choose another.",
      };
    }

    const startTime = new Date(selectedSlot.startTime);
    const endTime = new Date(selectedSlot.endTime);
    const hostIds = getBookingHostIds(booking);

    for (const userId of hostIds) {
      const externalConflict = await hasGoogleCalendarConflict({
        userId,
        startTime,
        endTime,
        bufferBeforeMinutes: booking.eventType.bufferBeforeMinutes,
        bufferAfterMinutes: booking.eventType.bufferAfterMinutes,
      });

      if (externalConflict) {
        return {
          success: false,
          error:
            "One of the hosts is busy on their calendar. Please choose another time.",
        };
      }
    }

    const tokenHash = hashBookingManagementToken(token);

    const result = await prisma.$transaction(async (tx) => {
      await lockBookingHosts(tx, hostIds);

      const currentBooking = await tx.booking.findFirst({
        where: {
          id: booking.id,
          hostId: booking.hostId,
          manageTokenHash: tokenHash,
          manageTokenExpiresAt: { gt: new Date() },
          startTime: { gt: new Date() },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        select: {
          id: true,
          startTime: true,
          eventType: {
            select: {
              bufferBeforeMinutes: true,
              bufferAfterMinutes: true,
            },
          },
        },
      });

      if (!currentBooking) {
        return {
          success: false as const,
          error: "This booking can no longer be rescheduled.",
        };
      }

      const existingBookings = await tx.booking.findMany({
        where: {
          id: { not: booking.id },
          status: { notIn: ["CANCELLED", "REJECTED"] },
          OR: [
            { hostId: { in: hostIds } },
            { teamHosts: { some: { userId: { in: hostIds } } } },
          ],
        },
        select: {
          startTime: true,
          endTime: true,
          hostId: true,
          teamHosts: {
            select: { userId: true },
          },
          eventType: {
            select: {
              bufferBeforeMinutes: true,
              bufferAfterMinutes: true,
            },
          },
        },
      });

      const conflict = existingBookings.some((existing) => {
        const existingHostIds = new Set([
          existing.hostId,
          ...existing.teamHosts.map((host) => host.userId),
        ]);

        if (!hostIds.some((id) => existingHostIds.has(id))) {
          return false;
        }

        return overlaps(
          startTime,
          endTime,
          existing.startTime,
          existing.endTime,
          currentBooking.eventType.bufferBeforeMinutes,
          currentBooking.eventType.bufferAfterMinutes,
          existing.eventType.bufferBeforeMinutes,
          existing.eventType.bufferAfterMinutes,
        );
      });

      if (conflict) {
        return {
          success: false as const,
          error: "That time has just been booked. Please choose another.",
        };
      }

      await tx.booking.update({
        where: { id: booking.id },
        data: { startTime, endTime },
      });

      await tx.bookingActivity.create({
        data: {
          bookingId: booking.id,
          action: "RESCHEDULED",
          actorType: "ATTENDEE",
          description: "Booking rescheduled by attendee.",
          oldStartTime: currentBooking.startTime,
          newStartTime: startTime,
        },
      });

      return { success: true as const };
    });

    if (!result.success) return result;

    try {
      await syncConfirmedBookingToGoogle(booking.id);
    } catch (error) {
      console.error("Google Calendar reschedule sync error:", error);
    }

    try {
      await updateZoomMeetingForBooking(booking.id);
    } catch (error) {
      console.error("Zoom reschedule sync error:", error);
    }

    await dispatchBookingWorkflow(booking.id, "BOOKING_RESCHEDULED");
    await dispatchBookingWebhooks(booking.id, "BOOKING_RESCHEDULED");

    return { success: true };
  } catch (error) {
    console.error("Token booking reschedule error:", error);

    return {
      success: false,
      error: "Unable to reschedule this booking. Please try again.",
    };
  }
}





