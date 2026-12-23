"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock,
  User,
  CalendarCheck,
  CalendarClock,
} from "lucide-react";

type Booking = {
  id: string;
  title: string;
  eventTitle: string;
  attendeeName: string;
  startTime: string;
  endTime: string;
  status: string;
  duration: number;
};

type Props = {
  bookings: Booking[];
  timezone: string;
};

type View = "month" | "week" | "day";

const statusStyles: Record<string, string> = {
  CONFIRMED:
    "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400",
  PENDING:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400",
  CANCELLED:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400",
  REJECTED:
    "border-border bg-muted text-muted-foreground",
  COMPLETED:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-400",
};

const statusDots: Record<string, string> = {
  CONFIRMED: "bg-green-500",
  PENDING: "bg-amber-500",
  CANCELLED: "bg-red-500",
  REJECTED: "bg-muted-foreground",
  COMPLETED: "bg-blue-500",
};

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const statusLegend = [
  ["CONFIRMED", "Confirmed"],
  ["PENDING", "Pending"],
  ["CANCELLED", "Cancelled"],
  ["REJECTED", "Rejected"],
  ["COMPLETED", "Completed"],
] as const;

// Converts an actual timestamp into a date key in the host's timezone.
function dateKey(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

// Calendar dates are floating dates stored at UTC midnight.
// They represent a calendar day, not an actual appointment timestamp.
function calendarDateKey(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTodayInTimezone(timezone: string) {
  const [year, month, day] = dateKey(new Date(), timezone)
    .split("-")
    .map(Number);

  return new Date(Date.UTC(year, month - 1, day));
}

function shiftDate(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function formatTime(date: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
}

function formatMonth(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDay(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getMonday(date: Date) {
  const result = new Date(date);
  const day = result.getUTCDay();

  result.setUTCDate(
    result.getUTCDate() - (day === 0 ? 6 : day - 1)
  );

  return result;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
        statusStyles[status] ||
        "border-border bg-muted text-muted-foreground"
      }`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export default function CalendarClient({
  bookings,
  timezone,
}: Props) {
  const [selectedDate, setSelectedDate] = useState(
    () => getTodayInTimezone(timezone)
  );

  const [view, setView] = useState<View>("month");

  const todayKey = dateKey(new Date(), timezone);
  const selectedKey = calendarDateKey(selectedDate);

  const bookingsByDate = useMemo(() => {
    const result = new Map<string, Booking[]>();

    bookings.forEach((booking) => {
      const key = dateKey(new Date(booking.startTime), timezone);
      const existing = result.get(key) || [];

      existing.push(booking);
      result.set(key, existing);
    });

    return result;
  }, [bookings, timezone]);

  const calendarDates = useMemo(() => {
    if (view === "day") {
      return [selectedDate];
    }

    if (view === "week") {
      const monday = getMonday(selectedDate);

      return Array.from({ length: 7 }, (_, index) =>
        shiftDate(monday, index)
      );
    }

    const first = new Date(
      Date.UTC(
        selectedDate.getUTCFullYear(),
        selectedDate.getUTCMonth(),
        1
      )
    );

    const monday = getMonday(first);

    return Array.from({ length: 42 }, (_, index) =>
      shiftDate(monday, index)
    );
  }, [selectedDate, view]);

  const selectedBookings = bookingsByDate.get(selectedKey) || [];

  const sortedSelectedBookings = useMemo(
    () =>
      [...selectedBookings].sort(
        (a, b) =>
          new Date(a.startTime).getTime() -
          new Date(b.startTime).getTime()
      ),
    [selectedBookings]
  );

  function navigate(direction: number) {
    if (view === "month") {
      setSelectedDate(
        new Date(
          Date.UTC(
            selectedDate.getUTCFullYear(),
            selectedDate.getUTCMonth() + direction,
            1
          )
        )
      );
    } else if (view === "week") {
      setSelectedDate(shiftDate(selectedDate, direction * 7));
    } else {
      setSelectedDate(shiftDate(selectedDate, direction));
    }
  }

  function selectDate(date: Date) {
    setSelectedDate(date);

    if (view === "month") {
      setView("day");
    }
  }

  function goToday() {
    setSelectedDate(getTodayInTimezone(timezone));
  }

  const heading =
    view === "month"
      ? formatMonth(selectedDate)
      : view === "week"
        ? `Week of ${formatDay(getMonday(selectedDate))}`
        : formatDay(selectedDate);

  const totalUpcoming = bookings.filter(
    (booking) =>
      new Date(booking.startTime).getTime() > Date.now() &&
      ["PENDING", "CONFIRMED"].includes(booking.status)
  ).length;

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "CONFIRMED"
  ).length;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-5 md:p-8">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            Scheduling
            <span>/</span>
            <span className="text-foreground">Calendar</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Calendar
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            View and manage your scheduled meetings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Today
          </button>

          <div className="flex items-center rounded-md border">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Previous date"
              className="rounded-l-md p-2 transition-colors hover:bg-muted"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="h-5 border-l" />

            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label="Next date"
              className="rounded-r-md p-2 transition-colors hover:bg-muted"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total bookings"
          value={bookings.length}
          icon={<CalendarDays className="h-4 w-4" />}
        />

        <StatCard
          label="Upcoming meetings"
          value={totalUpcoming}
          icon={<CalendarClock className="h-4 w-4" />}
        />

        <StatCard
          label="Confirmed meetings"
          value={confirmedCount}
          icon={<CalendarCheck className="h-4 w-4" />}
        />
      </div>

      {/* Calendar */}
      <section className="overflow-hidden rounded-xl border bg-card">
        {/* Toolbar */}
        <div className="flex flex-col justify-between gap-4 border-b p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold">{heading}</h2>

            <p className="mt-1 text-xs text-muted-foreground">
              {selectedBookings.length} appointments on selected date
            </p>
          </div>

          <div className="flex w-fit items-center rounded-md border bg-muted/40 p-1">
            {(["month", "week", "day"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setView(item)}
                aria-pressed={view === item}
                className={`rounded px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  view === item
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Status legend */}
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-b px-4 py-3">
          {statusLegend.map(([status, label]) => (
            <div
              key={status}
              className="flex items-center gap-2 text-xs text-muted-foreground"
            >
              <span
                className={`h-2 w-2 rounded-full ${statusDots[status]}`}
              />
              {label}
            </div>
          ))}
        </div>

        {/* Weekday headings */}
        {view !== "day" && (
          <div className="grid grid-cols-7 border-b bg-muted/30">
            {weekdays.map((day) => (
              <div
                key={day}
                className="border-r px-1 py-3 text-center text-xs font-medium text-muted-foreground last:border-r-0"
              >
                {day}
              </div>
            ))}
          </div>
        )}

        {/* Calendar grid */}
        <div
          className={
            view === "day"
              ? "grid grid-cols-1"
              : "grid grid-cols-7"
          }
        >
          {calendarDates.map((date) => {
            const key = calendarDateKey(date);
            const dayBookings = bookingsByDate.get(key) || [];

            const isCurrentMonth =
              date.getUTCMonth() === selectedDate.getUTCMonth() &&
              date.getUTCFullYear() === selectedDate.getUTCFullYear();

            const isToday = key === todayKey;
            const isSelected = key === selectedKey;

            const sortedBookings = [...dayBookings].sort(
              (a, b) =>
                new Date(a.startTime).getTime() -
                new Date(b.startTime).getTime()
            );

            const visibleLimit = view === "month" ? 3 : 6;

            return (
              <div
                key={key}
                className={`min-h-28 border-b border-r p-1.5 sm:min-h-32 sm:p-2 ${
                  view === "month" && !isCurrentMonth
                    ? "bg-muted/20"
                    : "bg-background"
                } ${
                  isSelected && view !== "month"
                    ? "bg-primary/[0.035]"
                    : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectDate(date)}
                  aria-label={`Select ${formatDay(date)}`}
                  aria-pressed={isSelected}
                  className={`mb-2 flex h-7 min-w-7 items-center justify-center rounded-md px-1 text-xs font-medium transition-colors ${
                    isToday
                      ? "bg-primary text-primary-foreground"
                      : isSelected
                        ? "bg-primary/10 text-primary"
                        : "text-foreground hover:bg-muted"
                  } ${
                    view === "month" && !isCurrentMonth
                      ? "text-muted-foreground"
                      : ""
                  }`}
                >
                  {date.getUTCDate()}
                </button>

                <div className="space-y-1">
                  {sortedBookings
                    .slice(0, visibleLimit)
                    .map((booking) => (
                      <Link
                        key={booking.id}
                        href={`/bookings/${booking.id}`}
                        title={`${booking.attendeeName} - ${booking.eventTitle}`}
                        className={`block truncate rounded border px-1.5 py-1 text-[10px] leading-tight transition-opacity hover:opacity-70 sm:text-xs ${
                          statusStyles[booking.status] ||
                          "border-border bg-muted text-muted-foreground"
                        }`}
                      >
                        <span className="font-semibold">
                          {formatTime(booking.startTime, timezone)}
                        </span>

                        <span className="hidden sm:inline">
                          {" "}
                          {booking.attendeeName}
                        </span>
                      </Link>
                    ))}

                  {dayBookings.length > visibleLimit && (
                    <button
                      type="button"
                      onClick={() => selectDate(date)}
                      className="px-1 text-[10px] font-medium text-primary hover:underline"
                    >
                      +{dayBookings.length - visibleLimit} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Timezone */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Display timezone: {timezone}
          </p>

          <p className="text-xs text-muted-foreground">
            Select a date to view its appointments.
          </p>
        </div>
      </section>

      {/* Selected date appointments */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold">
              {view === "day"
                ? "Daily schedule"
                : "Selected date appointments"}
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              {formatDay(selectedDate)}
            </p>
          </div>

          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
            {selectedBookings.length} appointments
          </span>
        </div>

        {sortedSelectedBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted">
              <CalendarDays className="h-5 w-5 text-muted-foreground" />
            </div>

            <p className="mt-3 text-sm font-medium">
              No appointments scheduled
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              There are no bookings for this date.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {sortedSelectedBookings.map((booking) => (
              <Link
                key={booking.id}
                href={`/bookings/${booking.id}`}
                className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {booking.eventTitle}
                    </p>

                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <User className="h-3.5 w-3.5" />
                      {booking.attendeeName}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatTime(booking.startTime, timezone)}
                      {" – "}
                      {formatTime(booking.endTime, timezone)}
                      {" · "}
                      {booking.duration} minutes
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pl-12 sm:pl-0">
                  <StatusBadge status={booking.status} />
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">
          {label}
        </p>

        <span className="text-muted-foreground">{icon}</span>
      </div>

      <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight">
        {value}
      </p>
    </div>
  );
}