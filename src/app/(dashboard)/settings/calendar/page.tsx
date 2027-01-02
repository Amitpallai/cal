
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import CalendarSettingsClient from "./calendar-settings-client";
import ZoomConnectionCard from "./zoom-connection-card";

async function CalendarSettingsContent() {
  const user = await getOrCreateDbUser();

  if (!user) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          Please sign in to manage calendars.
        </div>
      </main>
    );
  }

  const zoomConnection = await prisma.zoomConnection.findUnique({
    where: { userId: user.id },
    select: {
      email: true,
      createdAt: true,
    },
  });

  const connections = await prisma.calendarConnection.findMany({
    where: {
      userId: user.id,
    },
    select: {
      id: true,
      provider: true,
      email: true,
      calendarId: true,
      syncEnabled: true,
      syncStatus: true,
      lastSyncAttemptAt: true,
      lastSuccessfulSyncAt: true,
      lastSyncError: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 p-5 md:p-8">
      <div className="space-y-4">
        <Link
          href="/settings"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to settings
        </Link>

        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-muted/40">
            <CalendarDays className="h-6 w-6 text-muted-foreground" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Calendar connections
              </h1>

              {connections.length > 0 && (
                <span className="rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium">
                  {connections.length} connected
                </span>
              )}
            </div>

            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Connect your external calendars to prevent double bookings
              and synchronize your scheduled meetings.
            </p>
          </div>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="flex gap-3 rounded-xl border bg-card p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
          </div>

          <div>
            <h2 className="text-sm font-medium">
              Conflict protection
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Check your connected calendar for busy periods before
              offering available booking slots.
            </p>
          </div>
        </div>

        <div className="flex gap-3 rounded-xl border bg-card p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </div>

          <div>
            <h2 className="text-sm font-medium">
              Event synchronization
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Keep supported booking changes synchronized with
              your connected Google Calendar.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="text-base font-semibold">
              Your calendars
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage connected accounts and synchronization preferences.
            </p>
          </div>
        </div>

        <ZoomConnectionCard connection={zoomConnection} />
        <CalendarSettingsClient connections={connections} />
      </section>
    </main>
  );
}

export default function CalendarSettingsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-5xl space-y-5 p-6">
          <div className="h-7 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-80 animate-pulse rounded-md bg-muted" />
          <div className="mt-8 h-32 animate-pulse rounded-xl bg-muted" />
          <div className="h-64 rounded-xl bg-muted" />
        </main>
      }
    >
      <CalendarSettingsContent />
    </Suspense>
  );
}
