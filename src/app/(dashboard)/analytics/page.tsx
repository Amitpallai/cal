import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  TrendingUp,
  XCircle,
  Users,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

export const instant = false;

const statusLabels: Record<string, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
};

const statusColors: Record<string, string> = {
  PENDING: "bg-amber-500",
  CONFIRMED: "bg-emerald-500",
  CANCELLED: "bg-rose-500",
  REJECTED: "bg-orange-500",
  COMPLETED: "bg-blue-500",
};

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

async function AnalyticsContent() {
  await connection();

  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  const now = new Date();
  const twelveMonthsAgo = new Date(
    now.getFullYear(),
    now.getMonth() - 11,
    1,
  );

  const [
    totalBookings,
    statusGroups,
    monthlyBookings,
    eventGroups,
    recentBookings,
  ] = await Promise.all([
    prisma.booking.count({
      where: { hostId: user.id },
    }),

    prisma.booking.groupBy({
      by: ["status"],
      where: { hostId: user.id },
      _count: { _all: true },
    }),

    prisma.booking.findMany({
      where: {
        hostId: user.id,
        createdAt: { gte: twelveMonthsAgo },
      },
      select: {
        createdAt: true,
      },
    }),

    prisma.booking.groupBy({
      by: ["eventTypeId"],
      where: { hostId: user.id },
      _count: { _all: true },
      orderBy: {
        _count: { eventTypeId: "desc" },
      },
      take: 5,
    }),

    prisma.booking.findMany({
      where: { hostId: user.id },
      select: {
        id: true,
        title: true,
        attendeeName: true,
        attendeeEmail: true,
        startTime: true,
        status: true,
        createdAt: true,
        eventType: {
          select: { title: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const counts: Record<string, number> = {
    PENDING: 0,
    CONFIRMED: 0,
    CANCELLED: 0,
    REJECTED: 0,
    COMPLETED: 0,
  };

  for (const group of statusGroups) {
    counts[group.status] = group._count._all;
  }

  const confirmedBookings = counts.CONFIRMED + counts.COMPLETED;
  const confirmationRate =
    totalBookings > 0
      ? Math.round((confirmedBookings / totalBookings) * 100)
      : 0;

  const cancellationRate =
    totalBookings > 0
      ? Math.round((counts.CANCELLED / totalBookings) * 100)
      : 0;

  const monthlyData = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - 11 + index,
      1,
    );

    const count = monthlyBookings.filter(
      (booking) =>
        booking.createdAt.getFullYear() === date.getFullYear() &&
        booking.createdAt.getMonth() === date.getMonth(),
    ).length;

    return {
      label: date.toLocaleDateString("en-IN", { month: "short" }),
      count,
    };
  });

  const maxMonthlyCount = Math.max(
    1,
    ...monthlyData.map((month) => month.count),
  );

  const eventTypes = await prisma.eventType.findMany({
    where: {
      id: { in: eventGroups.map((group) => group.eventTypeId) },
      userId: user.id,
    },
    select: {
      id: true,
      title: true,
    },
  });

  const eventTypeNames = new Map(
    eventTypes.map((event) => [event.id, event.title]),
  );

  const topEvents = eventGroups.map((group) => ({
    id: group.eventTypeId,
    title: eventTypeNames.get(group.eventTypeId) ?? "Event type",
    count: group._count._all,
  }));

  const maxEventCount = Math.max(
    1,
    ...topEvents.map((event) => event.count),
  );

  const timezone = user.timezone || "Asia/Kolkata";

  function formatDate(date: Date) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft size={15} />
            Dashboard
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            Booking analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Understand your booking performance and activity.
          </p>
        </div>
        <div className="rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground">
          All-time overview Â· Last 12 months trend
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total bookings"
          value={totalBookings}
          description="All-time bookings received"
          icon={CalendarDays}
        />
        <MetricCard
          title="Confirmation rate"
          value={`${confirmationRate}%`}
          description={`${confirmedBookings} confirmed or completed`}
          icon={CheckCircle2}
        />
        <MetricCard
          title="Cancellation rate"
          value={`${cancellationRate}%`}
          description={`${counts.CANCELLED} cancelled bookings`}
          icon={XCircle}
        />
        <MetricCard
          title="Pending bookings"
          value={counts.PENDING}
          description="Awaiting confirmation"
          icon={Clock}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className="rounded-xl border bg-card p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Booking trends</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Bookings created each month
              </p>
            </div>
            <TrendingUp className="size-5 text-muted-foreground" />
          </div>

          <div className="mt-7 flex h-56 items-end gap-2 sm:gap-4">
            {monthlyData.map((month, index) => (
              <div
                key={`${month.label}-${index}`}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
              >
                <span className="text-[10px] tabular-nums text-muted-foreground">
                  {month.count > 0 ? month.count : ""}
                </span>
                <div className="flex h-40 w-full items-end">
                  <div
                    title={`${month.label}: ${month.count} bookings`}
                    className="w-full rounded-t-md bg-primary/80 transition-all hover:bg-primary"
                    style={{
                      height: `${Math.max(
                        month.count > 0 ? 5 : 0,
                        (month.count / maxMonthlyCount) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {month.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Booking status</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            All-time status breakdown
          </p>

          <div className="mt-6 space-y-5">
            {Object.entries(counts).map(([status, count]) => (
              <div key={status}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {statusLabels[status]}
                  </span>
                  <span className="font-medium tabular-nums">{count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${statusColors[status]}`}
                    style={{
                      width: `${
                        totalBookings > 0 ? (count / totalBookings) * 100 : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Top event types</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Most booked event types
              </p>
            </div>
            <CalendarDays className="size-5 text-muted-foreground" />
          </div>

          {topEvents.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No event bookings yet.
            </p>
          ) : (
            <div className="mt-6 space-y-5">
              {topEvents.map((event, index) => (
                <div key={event.id}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      {index + 1}. {event.title}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {event.count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/80"
                      style={{
                        width: `${(event.count / maxEventCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Recent activity</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Your latest booking requests
              </p>
            </div>
            <Users className="size-5 text-muted-foreground" />
          </div>

          {recentBookings.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No bookings to display yet.
            </p>
          ) : (
            <div className="mt-5 divide-y">
              {recentBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {booking.attendeeName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {booking.eventType.title} Â· {formatDate(booking.startTime)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium ${
                      booking.status === "CONFIRMED" ||
                      booking.status === "COMPLETED"
                        ? "bg-emerald-500/10 text-emerald-600"
                        : booking.status === "CANCELLED" ||
                            booking.status === "REJECTED"
                          ? "bg-rose-500/10 text-rose-600"
                          : "bg-amber-500/10 text-amber-600"
                    }`}
                  >
                    {statusLabels[booking.status] ?? booking.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-4">
        <div>
          <p className="text-sm font-medium">Need more booking details?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            View and manage individual bookings.
          </p>
        </div>
        <Link
          href="/bookings"
          className="rounded-lg border bg-background px-3 py-2 text-sm font-medium transition hover:bg-accent"
        >
          View bookings
        </Link>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  return <AnalyticsContent />;
}
