"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  CalendarDays,
  Clock,
  Mail,
  User,
  XCircle,
  Loader2,
  MapPin,
  Eye,
  CheckCircle,
  Ban,
  Repeat,
  ChevronDown,
  CalendarCheck,
  CalendarClock,
  AlertCircle,
  Search,
  ArrowUpRight,
} from "lucide-react";

import {
  cancelBooking,
  confirmBooking,
  rejectBooking,
  cancelRecurringSeries,
} from "./actions";

type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "REJECTED"
  | "COMPLETED";

type Booking = {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  attendeeName: string;
  attendeeEmail: string;
  attendeeTimeZone: string;
  hostTimezone: string;
  notes: string | null;
  eventTitle: string;
  duration: number;
  location: string | null;
};

type RecurringSeries = {
  id: string;
  frequency: "DAILY" | "WEEKLY" | "MONTHLY";
  interval: number;
  timezone: string;
  startTime: string;
  isActive: boolean;
  eventTitle: string;
  duration: number;
  bookings: {
    id: string;
    startTime: string;
    endTime: string;
    status: BookingStatus;
  }[];
};

type Props = {
  bookings: Booking[];
  recurringSeries: RecurringSeries[];
};

type Filter =
  | "ALL"
  | "UPCOMING"
  | "PAST"
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED";

const filters: { label: string; value: Filter }[] = [
  { label: "All bookings", value: "ALL" },
  { label: "Upcoming", value: "UPCOMING" },
  { label: "Past", value: "PAST" },
  { label: "Pending", value: "PENDING" },
  { label: "Confirmed", value: "CONFIRMED" },
  { label: "Cancelled", value: "CANCELLED" },
];

function formatDate(date: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone,
    }).format(new Date(date));
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(date));
  }
}

function formatTime(date: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone,
    }).format(new Date(date));
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }).format(new Date(date));
  }
}

function getStatusClasses(status: BookingStatus) {
  switch (status) {
    case "CONFIRMED":
      return "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400";

    case "PENDING":
      return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400";

    case "CANCELLED":
    case "REJECTED":
      return "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400";

    case "COMPLETED":
      return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-400";

    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusClasses(status)}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  description,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  description: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/20">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          {icon}
        </span>
      </div>

      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>

      <p className="mt-1 text-xs text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

export default function BookingsClient({
  bookings,
  recurringSeries,
}: Props) {
  const router = useRouter();

  const [activeFilter, setActiveFilter] = useState<Filter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const now = Date.now();

  const upcomingCount = bookings.filter(
    (booking) =>
      new Date(booking.startTime).getTime() > now &&
      ["PENDING", "CONFIRMED"].includes(booking.status)
  ).length;

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "CONFIRMED"
  ).length;

  const pendingCount = bookings.filter(
    (booking) => booking.status === "PENDING"
  ).length;

  const cancelledCount = bookings.filter(
    (booking) =>
      booking.status === "CANCELLED" ||
      booking.status === "REJECTED"
  ).length;

  const pastCount = bookings.filter(
    (booking) => new Date(booking.startTime).getTime() <= now
  ).length;

  const filterCounts: Record<Filter, number> = {
    ALL: bookings.length,
    UPCOMING: upcomingCount,
    PAST: pastCount,
    PENDING: pendingCount,
    CONFIRMED: confirmedCount,
    CANCELLED: cancelledCount,
  };

  const filteredBookings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return bookings.filter((booking) => {
      const startTime = new Date(booking.startTime).getTime();

      let matchesFilter = true;

      switch (activeFilter) {
        case "UPCOMING":
          matchesFilter =
            startTime > now &&
            ["PENDING", "CONFIRMED"].includes(booking.status);
          break;

        case "PAST":
          matchesFilter = startTime <= now;
          break;

        case "PENDING":
          matchesFilter = booking.status === "PENDING";
          break;

        case "CONFIRMED":
          matchesFilter = booking.status === "CONFIRMED";
          break;

        case "CANCELLED":
          matchesFilter =
            booking.status === "CANCELLED" ||
            booking.status === "REJECTED";
          break;

        default:
          matchesFilter = true;
      }

      if (!matchesFilter) return false;

      if (!query) return true;

      const searchableText = [
        booking.title,
        booking.eventTitle,
        booking.attendeeName,
        booking.attendeeEmail,
        booking.notes || "",
        booking.location || "",
        booking.status,
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [bookings, activeFilter, searchQuery, now]);

  function handleAction(
    bookingId: string,
    action: "confirm" | "reject" | "cancel"
  ) {
    const messages = {
      confirm: "Are you sure you want to confirm this booking?",
      reject: "Are you sure you want to reject this booking?",
      cancel: "Are you sure you want to cancel this booking?",
    };

    if (!window.confirm(messages[action])) return;

    setError("");
    setProcessingId(bookingId);

    startTransition(async () => {
      try {
        let result;

        if (action === "confirm") {
          result = await confirmBooking(bookingId);
        } else if (action === "reject") {
          result = await rejectBooking(bookingId);
        } else {
          result = await cancelBooking(bookingId);
        }

        if (!result.success) {
          setError(result.error);
          return;
        }

        router.refresh();
      } catch (error) {
        console.error("Booking action error:", error);
        setError("Unable to update this booking. Please try again.");
      } finally {
        setProcessingId(null);
      }
    });
  }

  function handleCancelRecurringSeries(seriesId: string) {
    if (
      !window.confirm(
        "Cancel this recurring series and all its remaining future bookings?"
      )
    ) {
      return;
    }

    setError("");
    setProcessingId(`series:${seriesId}`);

    startTransition(async () => {
      try {
        const result = await cancelRecurringSeries(seriesId);

        if (!result.success) {
          setError(result.error);
          return;
        }

        router.refresh();
      } catch (error) {
        console.error("Recurring series cancellation error:", error);
        setError("Unable to cancel this recurring series.");
      } finally {
        setProcessingId(null);
      }
    });
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-5 md:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            Scheduling
            <span>/</span>
            <span className="text-foreground">Bookings</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Bookings
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Manage your meetings and appointment requests.
          </p>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="h-4 w-4" />
          {bookings.length} total bookings
        </div>
      </div>

      {/* Statistics */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Total bookings"
          value={bookings.length}
          description="All appointments"
          icon={<CalendarDays className="h-4 w-4" />}
        />

        <SummaryCard
          label="Upcoming"
          value={upcomingCount}
          description="Pending or confirmed"
          icon={<CalendarClock className="h-4 w-4" />}
        />

        <SummaryCard
          label="Confirmed"
          value={confirmedCount}
          description="Confirmed appointments"
          icon={<CalendarCheck className="h-4 w-4" />}
        />

        <SummaryCard
          label="Pending"
          value={pendingCount}
          description="Awaiting your response"
          icon={<Clock className="h-4 w-4" />}
        />
      </section>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Recurring bookings */}
      {recurringSeries.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">
                Recurring bookings
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Manage your repeating meeting schedules.
              </p>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <Repeat className="h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          <div className="divide-y">
            {recurringSeries.map((series) => {
              const upcomingBookings = series.bookings.filter(
                (booking) =>
                  new Date(booking.startTime).getTime() > now &&
                  ["PENDING", "CONFIRMED"].includes(booking.status)
              );

              const isProcessing =
                processingId === `series:${series.id}` && isPending;

              const frequencyLabel =
                series.frequency.charAt(0) +
                series.frequency.slice(1).toLowerCase();

              return (
                <article
                  key={series.id}
                  className="px-5 py-5 transition-colors hover:bg-muted/10"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold">
                          {series.eventTitle}
                        </h3>

                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                            series.isActive
                              ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400"
                              : "border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          {series.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Repeat className="h-3.5 w-3.5" />
                          Every {series.interval}{" "}
                          {frequencyLabel.toLowerCase()}
                          {series.interval > 1 ? "s" : ""}
                        </span>

                        <span className="flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {series.bookings.length} appointments
                        </span>

                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          {upcomingBookings.length} upcoming
                        </span>

                        <span>{series.duration} minutes</span>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Starts {formatDate(series.startTime, series.timezone)}
                        {" · "}
                        {formatTime(series.startTime, series.timezone)}
                        {" · "}
                        {series.timezone}
                      </p>

                      {series.bookings.length > 0 && (
                        <details className="group max-w-2xl rounded-lg border">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium">
                            <span>
                              View appointments in this series
                            </span>

                            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
                          </summary>

                          <div className="divide-y border-t px-3">
                            {series.bookings.map((booking, index) => (
                              <div
                                key={booking.id}
                                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                              >
                                <Link
                                  href={`/bookings/${booking.id}`}
                                  className="text-muted-foreground transition-colors hover:text-foreground hover:underline"
                                >
                                  #{index + 1}{" "}
                                  {formatDate(
                                    booking.startTime,
                                    series.timezone
                                  )}
                                  {" · "}
                                  {formatTime(
                                    booking.startTime,
                                    series.timezone
                                  )}
                                </Link>

                                <StatusBadge status={booking.status} />
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>

                    {series.isActive && upcomingBookings.length > 0 && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleCancelRecurringSeries(series.id)
                        }
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                      >
                        {isProcessing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        Cancel series
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Booking list heading and search */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-sm font-semibold">All bookings</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Search, filter and manage your appointment activity.
            </p>
          </div>

          <p className="text-xs text-muted-foreground">
            Showing {filteredBookings.length} of {bookings.length}
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by attendee, email, event or notes..."
            aria-label="Search bookings"
            className="h-10 w-full rounded-lg border bg-background pl-9 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/10"
          />
        </div>

        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setActiveFilter(filter.value)}
              aria-pressed={activeFilter === filter.value}
              className={`inline-flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                activeFilter === filter.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {filter.label}

              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  activeFilter === filter.value
                    ? "bg-primary-foreground/15 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {filterCounts[filter.value]}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Booking list */}
      {filteredBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            {searchQuery ? (
              <Search className="h-6 w-6 text-muted-foreground" />
            ) : (
              <CalendarDays className="h-6 w-6 text-muted-foreground" />
            )}
          </div>

          <h2 className="mt-4 text-sm font-semibold">
            {searchQuery ? "No matching bookings" : "No bookings found"}
          </h2>

          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {searchQuery
              ? "Try another search term or change your filters."
              : "There are no bookings in this category yet."}
          </p>

          {(searchQuery || activeFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveFilter("ALL");
              }}
              className="mt-4 text-xs font-medium text-primary hover:underline"
            >
              Clear search and filters
            </button>
          )}
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="divide-y">
            {filteredBookings.map((booking) => {
              const isUpcoming =
                new Date(booking.startTime).getTime() > now;

              const isPendingBooking =
                isUpcoming && booking.status === "PENDING";

              const canCancel =
                isUpcoming &&
                ["PENDING", "CONFIRMED"].includes(booking.status);

              const isProcessing =
                processingId === booking.id && isPending;

              return (
                <article
                  key={booking.id}
                  className="px-4 py-5 transition-colors hover:bg-muted/20 sm:px-5"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row">
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold">
                          {booking.eventTitle}
                        </h3>

                        <StatusBadge status={booking.status} />
                      </div>

                      <div className="grid gap-x-6 gap-y-2.5 text-xs text-muted-foreground sm:grid-cols-2">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {formatDate(
                              booking.startTime,
                              booking.hostTimezone
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {formatTime(
                              booking.startTime,
                              booking.hostTimezone
                            )}
                            {" – "}
                            {formatTime(
                              booking.endTime,
                              booking.hostTimezone
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          <span>{booking.attendeeName}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span className="break-all">
                            {booking.attendeeEmail}
                          </span>
                        </div>

                        {booking.location && (
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span>{booking.location}</span>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>{booking.duration} minutes</span>
                        </div>
                      </div>

                      <p className="text-[11px] text-muted-foreground">
                        Displayed in {booking.hostTimezone}
                      </p>

                      {booking.notes && (
                        <div className="max-w-2xl rounded-md border bg-muted/30 p-3">
                          <p className="mb-1 text-xs font-medium">
                            Attendee notes
                          </p>

                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                            {booking.notes}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 lg:items-start">
                      <Link
                        href={`/bookings/${booking.id}`}
                        className="inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors hover:bg-muted"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                        <ArrowUpRight className="h-3 w-3 text-muted-foreground" />
                      </Link>

                      {isPendingBooking && (
                        <>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleAction(booking.id, "confirm")
                            }
                            className="inline-flex items-center justify-center gap-2 rounded-md bg-green-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
                          >
                            {isProcessing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle className="h-3.5 w-3.5" />
                            )}
                            Confirm
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleAction(booking.id, "reject")
                            }
                            className="inline-flex items-center justify-center gap-2 rounded-md border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      )}

                      {canCancel && !isPendingBooking && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleAction(booking.id, "cancel")
                          }
                          className="inline-flex items-center justify-center gap-2 rounded-md border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                        >
                          {isProcessing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}