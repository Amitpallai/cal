
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Plus,
  Video,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import EventTypeCard from "@/components/dashboard/event-type-card";

function EventTypesFallback() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-[230px] animate-pulse rounded-xl border bg-muted/40"
        />
      ))}
    </div>
  );
}

async function EventTypesContent() {
  const user = await getOrCreateDbUser();

  if (!user) redirect("/sign-in");

  const eventTypes = await prisma.eventType.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const activeCount = eventTypes.filter((event) => event.isActive).length;
  const inactiveCount = eventTypes.length - activeCount;

  if (eventTypes.length === 0) {
    return (
      <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
          <CalendarDays className="size-7 text-muted-foreground" />
        </div>

        <h2 className="mt-5 text-base font-semibold">
          Create your first event type
        </h2>

        <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          Set up an event, choose your availability, and share your booking
          link so people can schedule time with you.
        </p>

        <Link
          href="/event-types/new"
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" />
          Create event type
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="size-4" />
            Total event types
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {eventTypes.length}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="size-4 text-emerald-600" />
            Active
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {activeCount}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Video className="size-4" />
            Inactive
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {inactiveCount}
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold">Your event types</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Manage your booking pages and share your scheduling links.
          </p>
        </div>

        <span className="text-xs text-muted-foreground">
          {eventTypes.length} {eventTypes.length === 1 ? "event" : "events"}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {eventTypes.map((event) => (
          <EventTypeCard
            key={event.id}
            id={event.id}
            title={event.title}
            slug={event.slug}
            description={event.description}
            duration={event.duration}
            isActive={event.isActive}
            username={user.username}
          />
        ))}
      </div>
    </div>
  );
}

export default function EventTypesPage() {
  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-7 p-5 md:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-foreground">Event types</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Event types
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Create and manage the events people can book with you.
          </p>
        </div>

        <Link
          href="/event-types/new"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" />
          New event type
        </Link>
      </div>

      <div className="border-t" />

      <Suspense fallback={<EventTypesFallback />}>
        <EventTypesContent />
      </Suspense>
    </div>
  );
}
