"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  deleteBookingGoogleCalendarEvents,
  syncConfirmedBookingToGoogle,
} from "@/lib/google-calendar-events";
import {
  deleteZoomMeetingForBooking,
  updateZoomMeetingForBooking,
} from "@/lib/zoom-meetings";
import { hasGoogleCalendarConflict } from "@/lib/calendar-conflicts";
import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { getAvailableSlots } from "@/lib/availability";
import { dispatchBookingWorkflow } from "@/lib/workflows";
import { dispatchBookingWebhooks } from "@/lib/webhooks";

type ActionResult = { success: true } | { success: false; error: string };

export async function cancelBooking(bookingId: string): Promise<ActionResult> {
  if (!bookingId || bookingId.length > 100) {
    return { success: false, error: "Invalid booking." };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${user.id}
        FOR UPDATE
      `;

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          hostId: user.id,
          startTime: { gt: new Date() },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        data: { status: "CANCELLED" },
      });

      if (updated.count > 0) {
        await tx.bookingActivity.create({
          data: {
            bookingId,
            action: "CANCELLED",
            actorType: "HOST",
            actorUserId: user.id,
            description: "Booking cancelled by host.",
          },
        });
      }

      return updated;
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Booking not found or cannot be cancelled.",
      };
    }

    try {
      await deleteBookingGoogleCalendarEvents(bookingId);
    } catch (error) {
      console.error("Google Calendar cancellation sync error:", error);
    }

    try {
      await deleteZoomMeetingForBooking(bookingId);
    } catch (error) {
      console.error("Zoom cancellation sync error:", error);
    }

    await dispatchBookingWorkflow(bookingId, "BOOKING_CANCELLED");
    await dispatchBookingWebhooks(bookingId, "BOOKING_CANCELLED");

    revalidatePath("/bookings");
    revalidatePath(`/bookings/${bookingId}`);

    return { success: true };
  } catch (error) {
    console.error("Cancel booking error:", error);

    return {
      success: false,
      error: "Unable to cancel this booking. Please try again.",
    };
  }
}

export async function cancelRecurringSeries(
  seriesId: string,
): Promise<ActionResult> {
  if (!seriesId || seriesId.length > 100) {
    return {
      success: false,
      error: "Invalid recurring series.",
    };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false,
        error: "Please sign in again.",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${user.id}
        FOR UPDATE
      `;

      const series = await tx.recurringBookingSeries.findFirst({
        where: {
          id: seriesId,
          hostId: user.id,
        },
        select: {
          id: true,
        },
      });

      if (!series) {
        return {
          success: false as const,
          error: "Recurring series not found.",
        };
      }

      const bookingsToCancel = await tx.booking.findMany({
        where: {
          recurrenceSeriesId: series.id,
          hostId: user.id,
          startTime: { gt: new Date() },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        select: {
          id: true,
        },
      });

      await tx.booking.updateMany({
        where: {
          recurrenceSeriesId: series.id,
          hostId: user.id,
          startTime: { gt: new Date() },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        data: {
          status: "CANCELLED",
        },
      });

      if (bookingsToCancel.length > 0) {
        await tx.bookingActivity.createMany({
          data: bookingsToCancel.map((booking) => ({
            bookingId: booking.id,
            action: "CANCELLED",
            actorType: "HOST",
            actorUserId: user.id,
            description: "Recurring booking cancelled by host.",
          })),
        });
      }

      await tx.recurringBookingSeries.update({
        where: { id: series.id },
        data: { isActive: false },
      });

      return {
        success: true as const,
        bookingIds: bookingsToCancel.map((booking) => booking.id),
      };
    });

    if (result.success) {
      await Promise.all(
        result.bookingIds.map(async (bookingId) => {
          try {
            await deleteBookingGoogleCalendarEvents(bookingId);
          } catch (error) {
            console.error(
              "Google Calendar recurring cancellation error:",
              error,
            );
          }

          try {
            await deleteZoomMeetingForBooking(bookingId);
          } catch (error) {
            console.error("Zoom recurring cancellation error:", error);
          }
        }),
      );

      await Promise.all(
        result.bookingIds.map(async (bookingId) => {
          await dispatchBookingWorkflow(bookingId, "BOOKING_CANCELLED");
          await dispatchBookingWebhooks(bookingId, "BOOKING_CANCELLED");
        }),
      );
      revalidatePath("/bookings");
    }

    return result;
  } catch (error) {
    console.error("Cancel recurring series error:", error);

    return {
      success: false,
      error: "Unable to cancel this recurring series. Please try again.",
    };
  }
}

export async function confirmBooking(bookingId: string): Promise<ActionResult> {
  if (!bookingId || bookingId.length > 100) {
    return { success: false, error: "Invalid booking." };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${user.id}
        FOR UPDATE
      `;

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          hostId: user.id,
          startTime: { gt: new Date() },
          status: "PENDING",
        },
        data: { status: "CONFIRMED" },
      });

      if (updated.count > 0) {
        await tx.bookingActivity.create({
          data: {
            bookingId,
            action: "CONFIRMED",
            actorType: "HOST",
            actorUserId: user.id,
            description: "Booking confirmed by host.",
          },
        });
      }

      return updated;
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Booking not found or cannot be confirmed.",
      };
    }

    try {
      await syncConfirmedBookingToGoogle(bookingId);
    } catch (error) {
      console.error("Google Calendar confirmation sync error:", error);
    }

    await dispatchBookingWorkflow(bookingId, "BOOKING_CONFIRMED");
    await dispatchBookingWebhooks(bookingId, "BOOKING_CONFIRMED");

    revalidatePath("/bookings");
    revalidatePath(`/bookings/${bookingId}`);

    return { success: true };
  } catch (error) {
    console.error("Confirm booking error:", error);

    return {
      success: false,
      error: "Unable to confirm this booking. Please try again.",
    };
  }
}

export async function rejectBooking(bookingId: string): Promise<ActionResult> {
  if (!bookingId || bookingId.length > 100) {
    return { success: false, error: "Invalid booking." };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${user.id}
        FOR UPDATE
      `;

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          hostId: user.id,
          startTime: { gt: new Date() },
          status: "PENDING",
        },
        data: { status: "REJECTED" },
      });

      if (updated.count > 0) {
        await tx.bookingActivity.create({
          data: {
            bookingId,
            action: "REJECTED",
            actorType: "HOST",
            actorUserId: user.id,
            description: "Booking rejected by host.",
          },
        });
      }

      return updated;
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Booking not found or cannot be rejected.",
      };
    }

    await dispatchBookingWorkflow(bookingId, "BOOKING_REJECTED");
    await dispatchBookingWebhooks(bookingId, "BOOKING_REJECTED");

    revalidatePath("/bookings");
    revalidatePath(`/bookings/${bookingId}`);

    return { success: true };
  } catch (error) {
    console.error("Reject booking error:", error);

    return {
      success: false,
      error: "Unable to reject this booking. Please try again.",
    };
  }
}

const rescheduleSchema = z.object({
  bookingId: z.string().min(1).max(100),
  startTime: z.string().datetime({ offset: true }),
});

export async function rescheduleBooking(
  bookingId: string,
  newStartTime: string,
): Promise<ActionResult> {
  const parsed = rescheduleSchema.safeParse({
    bookingId,
    startTime: newStartTime,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid rescheduling details.",
    };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const booking = await prisma.booking.findFirst({
      where: {
        id: parsed.data.bookingId,
        hostId: user.id,
        startTime: { gt: new Date() },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: {
        id: true,
        eventType: {
          select: {
            slug: true,
            bufferBeforeMinutes: true,
            bufferAfterMinutes: true,
          },
        },
      },
    });

    if (!booking) {
      return {
        success: false,
        error: "Booking not found or it can no longer be rescheduled.",
      };
    }

    const availableSlots = await getAvailableSlots({
      username: user.username,
      eventSlug: booking.eventType.slug,
      days: 90,
      excludeBookingId: booking.id,
    });

    const selectedSlot = availableSlots.find(
      (slot) =>
        new Date(slot.startTime).getTime() ===
        new Date(parsed.data.startTime).getTime(),
    );

    if (!selectedSlot) {
      return {
        success: false,
        error: "That time is no longer available. Please choose another.",
      };
    }

    const startTime = new Date(selectedSlot.startTime);
    const endTime = new Date(selectedSlot.endTime);

    const externalConflict = await hasGoogleCalendarConflict({
      userId: user.id,
      startTime,
      endTime,
      bufferBeforeMinutes: booking.eventType.bufferBeforeMinutes,
      bufferAfterMinutes: booking.eventType.bufferAfterMinutes,
    });

    if (externalConflict) {
      return {
        success: false,
        error:
          "This time is busy on the host's calendar. Please choose another.",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${user.id}
        FOR UPDATE
      `;

      const currentBooking = await tx.booking.findFirst({
        where: {
          id: booking.id,
          hostId: user.id,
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
          hostId: user.id,
          id: { not: booking.id },
          status: { notIn: ["CANCELLED", "REJECTED"] },
        },
        select: {
          startTime: true,
          endTime: true,
          eventType: {
            select: {
              bufferBeforeMinutes: true,
              bufferAfterMinutes: true,
            },
          },
        },
      });

      const candidateStart = new Date(
        startTime.getTime() -
          currentBooking.eventType.bufferBeforeMinutes * 60_000,
      );

      const candidateEnd = new Date(
        endTime.getTime() +
          currentBooking.eventType.bufferAfterMinutes * 60_000,
      );

      const hasConflict = existingBookings.some((existing) => {
        const existingStart = new Date(
          existing.startTime.getTime() -
            existing.eventType.bufferBeforeMinutes * 60_000,
        );

        const existingEnd = new Date(
          existing.endTime.getTime() +
            existing.eventType.bufferAfterMinutes * 60_000,
        );

        return candidateStart < existingEnd && candidateEnd > existingStart;
      });

      if (hasConflict) {
        return {
          success: false as const,
          error: "That time has just been booked. Please choose another.",
        };
      }

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          startTime,
          endTime,
        },
      });

      await tx.bookingActivity.create({
        data: {
          bookingId: booking.id,
          action: "RESCHEDULED",
          actorType: "HOST",
          actorUserId: user.id,
          description: "Booking rescheduled by host.",
          oldStartTime: currentBooking.startTime,
          newStartTime: startTime,
        },
      });

      return { success: true as const };
    });

   if (result.success) {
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

  revalidatePath("/bookings");
  revalidatePath(`/bookings/${booking.id}`);
}



    return result;
  } catch (error) {
    console.error("Reschedule booking error:", error);

    return {
      success: false,
      error: "Unable to reschedule this booking. Please try again.",
    };
  }
}










