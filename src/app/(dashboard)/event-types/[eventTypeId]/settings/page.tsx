
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Settings2,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import EventSettingsForm from "./settings-form";

type PageProps = {
  params: Promise<{
    eventTypeId: string;
  }>;
};

function SettingsFallback() {
  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-6 p-5 md:p-8">
      <div className="h-7 w-48 animate-pulse rounded bg-muted" />
      <div className="h-20 animate-pulse rounded-xl border bg-muted/40" />
      <div className="h-80 animate-pulse rounded-xl border bg-muted/40" />
    </div>
  );
}

async function EventSettingsContent({ params }: PageProps) {
  const { eventTypeId } = await params;

  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  let defaultSchedule = await prisma.schedule.findFirst({
    where: {
      userId: user.id,
      isDefault: true,
    },
  });

  if (!defaultSchedule) {
    defaultSchedule = await prisma.schedule.create({
      data: {
        name: "Default",
        isDefault: true,
        userId: user.id,
      },
    });
  }

  const [event, schedules] = await Promise.all([
    prisma.eventType.findFirst({
      where: {
        id: eventTypeId,
        userId: user.id,
      },
      select: {
        id: true,
        title: true,
        scheduleId: true,
        meetingProvider: true,
        location: true,
        minimumNoticeMinutes: true,
        bookingWindowDays: true,
        bufferBeforeMinutes: true,
        bufferAfterMinutes: true,
        allowRecurring: true,
        maxOccurrences: true,
        maxBookingsPerDay: true,
        maxBookingsPerWeek: true,
      },
    }),

    prisma.schedule.findMany({
      where: {
        userId: user.id,
      },
      select: {
        id: true,
        name: true,
        isDefault: true,
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
  ]);

  if (!event) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-7 p-5 md:p-8">
      <div>
        <Link
          href="/event-types"
          className="inline-flex items-center gap-2 text-xs text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to event types
        </Link>

        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Link href="/event-types" className="hover:text-foreground">
                Event types
              </Link>
              <span>/</span>
              <span className="text-foreground">Settings</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-card">
                <Settings2 className="size-5 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-semibold tracking-tight">
                  {event.title}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Configure your event and booking preferences.
                </p>
              </div>
            </div>
          </div>

          <Link
            href={`/event-types/${event.id}/questions`}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border bg-card px-3 text-sm font-medium transition hover:bg-muted"
          >
            <ClipboardList className="size-4" />
            Booking questions
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Settings2 className="size-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Event configuration</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Manage scheduling, availability rules, meeting preferences,
              buffers, and recurring booking options.
            </p>
          </div>
        </div>
      </div>

      <EventSettingsForm
        event={{
          ...event,
          scheduleId: event.scheduleId ?? defaultSchedule.id,
          location: event.location ?? "",
        }}
        schedules={schedules}
      />
    </div>
  );
}

export default function EventSettingsPage({ params }: PageProps) {
  return (
    <Suspense fallback={<SettingsFallback />}>
      <EventSettingsContent params={params} />
    </Suspense>
  );
}
