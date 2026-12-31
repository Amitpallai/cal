
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import CalendarClient from "./calendar-client";

async function CalendarContent() {
  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  const bookings = await prisma.booking.findMany({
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
    },
    orderBy: {
      startTime: "asc",
    },
  });

  const serializedBookings = bookings.map((booking) => ({
    id: booking.id,
    title: booking.title || booking.eventType.title,
    eventTitle: booking.eventType.title,
    attendeeName: booking.attendeeName,
    startTime: booking.startTime.toISOString(),
    endTime: booking.endTime.toISOString(),
    status: booking.status,
    duration: booking.eventType.duration,
  }));

  return (
    <CalendarClient
      now={new Date().getTime()}
      bookings={serializedBookings}
      timezone={user.timezone || "Asia/Kolkata"}
    />
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading calendar...
        </div>
      }
    >
      <CalendarContent />
    </Suspense>
  );
}
