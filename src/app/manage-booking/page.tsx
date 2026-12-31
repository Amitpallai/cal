
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { hashBookingManagementToken } from "@/lib/booking-management-token";
import ManagementClient from "./management-client";

type ManageBookingPageProps = {
  searchParams: Promise<{
    token?: string;
  }>;
};

async function ManageBookingContent({
  searchParams,
}: ManageBookingPageProps) {
  const { token } = await searchParams;

  const invalidLink = (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">
          Invalid or expired link
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          This booking management link is invalid or has expired. Please use
          the original link you received after booking.
        </p>
      </div>
    </main>
  );

  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return invalidLink;
  }

  const tokenHash = hashBookingManagementToken(token);

  const booking = await prisma.booking.findFirst({
    where: {
      manageTokenHash: tokenHash,
      manageTokenExpiresAt: {
        gt: new Date(),
      },
    },
    include: {
      eventType: {
        select: {
          title: true,
          duration: true,
        },
      },
      host: {
        select: {
          timezone: true,
        },
      },
    },
  });

  if (!booking) {
    return invalidLink;
  }

  return (
    <ManagementClient
      now={new Date().getTime()}
      token={token}
      booking={{
        title: booking.eventType.title,
        startTime: booking.startTime.toISOString(),
        endTime: booking.endTime.toISOString(),
        duration: booking.eventType.duration,
        meetingProvider: booking.meetingProvider,
        location: booking.location,
        meetingUrl: booking.meetingUrl,
        attendeeName: booking.attendeeName,
        attendeeEmail: booking.attendeeEmail,
        attendeeTimeZone: booking.attendeeTimeZone || "UTC",
        status: booking.status,
        hostTimeZone: booking.host.timezone || "UTC",
      }}
    />
  );
}

export default function ManageBookingPage({
  searchParams,
}: ManageBookingPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground">
            Loading booking details...
          </p>
        </main>
      }
    >
      <ManageBookingContent searchParams={searchParams} />
    </Suspense>
  );
}
