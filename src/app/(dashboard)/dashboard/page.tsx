
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Users,
  Clock,
  TrendingUp,
  ArrowUpRight,
  CalendarPlus,
  ChevronRight,
  CalendarCheck,
  Settings2,
  CalendarRange,
  Plus,
  CheckCircle2,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const statDefinitions = [
  {
    title: "Total bookings",
    description: "All time bookings",
    icon: CalendarDays,
  },
  {
    title: "Upcoming meetings",
    description: "Scheduled meetings",
    icon: Clock,
  },
  {
    title: "Total attendees",
    description: "Unique people who booked",
    icon: Users,
  },
  {
    title: "Completed meetings",
    description: "Past confirmed meetings",
    icon: TrendingUp,
  },
];

function DashboardContentFallback() {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statDefinitions.map((stat) => (
          <div key={stat.title} className="rounded-xl border bg-card p-4">
            <div className="h-3 w-28 animate-pulse rounded bg-muted" />
            <div className="mt-5 h-7 w-14 animate-pulse rounded bg-muted" />
            <div className="mt-3 h-3 w-32 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-xl border bg-card p-5">
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        <div className="mt-4 h-12 animate-pulse rounded bg-muted" />
      </div>
    </>
  );
}

async function DashboardContent() {
  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  const now = new Date();

  const [
    totalBookings,
    upcomingMeetings,
    attendees,
    completedMeetings,
    upcomingBookings,
  ] = await Promise.all([
    prisma.booking.count({
      where: { hostId: user.id },
    }),

    prisma.booking.count({
      where: {
        hostId: user.id,
        startTime: { gte: now },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    }),

    prisma.booking.findMany({
      where: { hostId: user.id },
      select: { attendeeEmail: true },
      distinct: ["attendeeEmail"],
    }),

    prisma.booking.count({
      where: {
        hostId: user.id,
        endTime: { lt: now },
        status: "CONFIRMED",
      },
    }),

    prisma.booking.findMany({
      where: {
        hostId: user.id,
        startTime: { gte: now },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      include: {
        eventType: {
          select: { title: true },
        },
      },
      orderBy: { startTime: "asc" },
      take: 5,
    }),
  ]);

  const stats = [
    { ...statDefinitions[0], value: totalBookings },
    { ...statDefinitions[1], value: upcomingMeetings },
    { ...statDefinitions[2], value: attendees.length },
    { ...statDefinitions[3], value: completedMeetings },
  ];

  const timezone = user.timezone || "Asia/Kolkata";

  function formatMeetingDate(date: Date) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  }

  function formatMeetingTime(date: Date) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  }

  const firstName = user.name?.trim().split(/\s+/)[0] || "there";

  return (
    <>
      {/* Statistics */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="group rounded-xl border bg-card p-4 transition-colors hover:bg-accent/20"
            >
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-muted-foreground">
                  {stat.title}
                </p>
                <div className="flex size-8 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors group-hover:text-foreground">
                  <Icon size={16} />
                </div>
              </div>

              <p className="mt-4 text-2xl font-semibold tracking-tight tabular-nums">
                {stat.value.toLocaleString("en-IN")}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <section className="mt-7">
        <div className="mb-3">
          <h2 className="text-sm font-semibold">Quick actions</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Manage your scheduling workspace.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Link
            href="/event-types/new"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:bg-accent/30"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Plus size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Create event type</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Set up a new booking link.
              </p>
            </div>
            <ChevronRight
              size={16}
              className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
            />
          </Link>

          <Link
            href="/availability"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:bg-accent/30"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <CalendarRange size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Manage availability</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Configure your working hours.
              </p>
            </div>
            <ChevronRight
              size={16}
              className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
            />
          </Link>

          <Link
            href="/bookings"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:bg-accent/30"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <CalendarCheck size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">View bookings</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Review and manage appointments.
              </p>
            </div>
            <ChevronRight
              size={16}
              className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </section>

      {/* Upcoming meetings */}
      <section className="mt-7 overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Upcoming meetings</h2>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {upcomingMeetings}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Your next scheduled appointments.
            </p>
          </div>

          <Link
            href="/bookings"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
          >
            View all
            <ArrowUpRight size={14} />
          </Link>
        </div>

        {upcomingBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border bg-muted/50">
              <CalendarDays size={20} className="text-muted-foreground" />
            </div>

            <p className="mt-3 text-sm font-medium">
              No upcoming meetings
            </p>

            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              When someone books a meeting with you, it will appear here.
            </p>

            <Link
              href="/event-types"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition hover:opacity-90"
            >
              <CalendarPlus size={14} />
              Manage event types
            </Link>
          </div>
        ) : (
          <div className="divide-y">
            {upcomingBookings.map((booking) => (
              <Link
                key={booking.id}
                href={`/bookings/${booking.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-accent/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-background">
                    <CalendarDays
                      size={17}
                      className="text-muted-foreground"
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {booking.eventType.title}
                    </p>

                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {booking.attendeeName} · {booking.attendeeEmail}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatMeetingDate(booking.startTime)} ·{" "}
                      {formatMeetingTime(booking.startTime)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${
                      booking.status === "CONFIRMED"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {booking.status === "CONFIRMED" ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <Clock size={12} />
                    )}
                    {booking.status === "CONFIRMED"
                      ? "Confirmed"
                      : "Pending"}
                  </span>

                  <ChevronRight
                    size={15}
                    className="text-muted-foreground"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="border-t px-5 py-3">
          <p className="text-[11px] text-muted-foreground">
            Times shown in {timezone}
          </p>
        </div>
      </section>
    </>
  );
}

async function DashboardDate() {
  await connection();

  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return <p className="mt-2 text-xs text-muted-foreground">{today}</p>;
}

export default function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 py-7 md:px-8 md:py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-foreground">Overview</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Here's an overview of your scheduling activity.
          </p>

          <Suspense fallback={<div className="mt-2 h-4 w-36 animate-pulse rounded bg-muted" />}>
            <DashboardDate />
          </Suspense>
        </div>

        <Link
          href="/event-types/new"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground shadow-sm transition hover:opacity-90"
        >
          <CalendarPlus size={15} />
          Create event
        </Link>
      </div>

      <Suspense fallback={<DashboardContentFallback />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
