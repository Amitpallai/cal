
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import BookingsClient from "./bookings-client";

async function BookingsContent() {
  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  const [bookings, recurringSeries] = await Promise.all([
    prisma.booking.findMany({
      where: {
        hostId: user.id,
      },
      include: {
        eventType: {
          select: {
            title: true,
            duration: true,
            location: true,
          },
        },
        host: {
          select: {
            timezone: true,
          },
        },
      },
      orderBy: {
        startTime: "desc",
      },
    }),

    prisma.recurringBookingSeries.findMany({
      where: {
        hostId: user.id,
      },
      include: {
        eventType: {
          select: {
            title: true,
            duration: true,
          },
        },
        bookings: {
          orderBy: {
            startTime: "asc",
          },
          select: {
            id: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),
  ]);

  const serializedBookings = bookings.map((booking) => ({
    id: booking.id,
    title: booking.title,
    startTime: booking.startTime.toISOString(),
    endTime: booking.endTime.toISOString(),
    status: booking.status,
    attendeeName: booking.attendeeName,
    attendeeEmail: booking.attendeeEmail,
    attendeeTimeZone: booking.attendeeTimeZone,
    notes: booking.notes,
    eventTitle: booking.eventType.title,
    duration: booking.eventType.duration,
    location: booking.eventType.location,
    hostTimezone: booking.host.timezone || "Asia/Kolkata",
  }));

  const serializedSeries = recurringSeries.map((series) => ({
    id: series.id,
    frequency: series.frequency,
    interval: series.interval,
    timezone: series.timezone,
    startTime: series.startTime.toISOString(),
    isActive: series.isActive,
    eventTitle: series.eventType.title,
    duration: series.eventType.duration,
    bookings: series.bookings.map((booking) => ({
      id: booking.id,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      status: booking.status,
    })),
  }));

  return (
    <BookingsClient
      now={new Date().getTime()}
      bookings={serializedBookings}
      recurringSeries={serializedSeries}
    />
  );
}

export default function BookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading bookings...
        </div>
      }
    >
      <BookingsContent />
    </Suspense>
  );
}
