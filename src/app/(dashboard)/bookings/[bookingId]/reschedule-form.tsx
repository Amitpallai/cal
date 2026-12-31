
"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock,
  Loader2,
  CheckCircle2,
  CalendarClock,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { rescheduleBooking } from "../actions";

type Slot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

type Props = {
  bookingId: string;
  username: string;
  eventSlug: string;
};

function formatDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatShortDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export default function RescheduleForm({
  bookingId,
  username,
  eventSlug,
}: Props) {
  const router = useRouter();

  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedStartTime, setSelectedStartTime] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;

    async function loadSlots() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          username,
          eventSlug,
          days: "90",
        });

        const response = await fetch(
          `/api/availability?${params.toString()}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load available times.");
        }

        if (!cancelled) {
          const availableSlots: Slot[] = Array.isArray(data.slots)
            ? data.slots
            : [];

          setSlots(availableSlots);
          setSelectedDate(availableSlots[0]?.date || "");
          setSelectedStartTime("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load available times."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSlots();

    return () => {
      cancelled = true;
    };
  }, [username, eventSlug]);

  const dates = useMemo(
    () => [...new Set(slots.map((slot) => slot.date))].sort(),
    [slots]
  );

  const dateSlots = useMemo(
    () => slots.filter((slot) => slot.date === selectedDate),
    [slots, selectedDate]
  );

  const selectedSlot = useMemo(
    () => dateSlots.find((slot) => slot.startTime === selectedStartTime),
    [dateSlots, selectedStartTime]
  );

  function handleReschedule() {
    if (!selectedStartTime) {
      setError("Please select a new appointment time.");
      return;
    }

    const confirmed = window.confirm(
      "Reschedule this booking to the selected date and time?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    startTransition(async () => {
      try {
        const result = await rescheduleBooking(
          bookingId,
          selectedStartTime
        );

        if (!result.success) {
          setError(result.error);
          return;
        }

        setSuccess("Your booking has been rescheduled successfully.");
        router.refresh();
      } catch (err) {
        console.error("Reschedule failed:", err);
        setError("Unable to reschedule. Please try again.");
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start gap-3 border-b p-5 sm:p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
          <CalendarClock className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight">
            Reschedule appointment
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose another available date and time for this appointment.
          </p>
        </div>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {loading ? (
          <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-5">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Finding available times</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Checking the next 90 days...
              </p>
            </div>
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-8 text-center">
            <CalendarDays className="mx-auto h-7 w-7 text-muted-foreground" />
            <p className="mt-3 text-sm font-semibold">
              No alternative times available
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
              There are currently no available appointment slots in the next
              90 days. Try again later when more availability is added.
            </p>
            {error && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {error}
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Date selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <label className="text-sm font-semibold">
                    Select a date
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dates.length} available dates
                  </p>
                </div>

                <CalendarDays className="h-4 w-4 text-muted-foreground" />
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {dates.map((date) => {
                  const active = selectedDate === date;
                  const count = slots.filter(
                    (slot) => slot.date === date
                  ).length;

                  return (
                    <button
                      key={date}
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setSelectedDate(date);
                        setSelectedStartTime("");
                        setError("");
                        setSuccess("");
                      }}
                      className={`rounded-xl border p-3 text-left transition-colors disabled:opacity-50 ${
                        active
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "bg-background hover:border-foreground/30 hover:bg-muted/30"
                      }`}
                    >
                      <span
                        className={`block text-xs font-medium ${
                          active
                            ? "text-primary"
                            : "text-muted-foreground"
                        }`}
                      >
                        {formatShortDate(date)}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted-foreground">
                        {count} {count === 1 ? "time" : "times"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <label className="text-sm font-semibold">
                    Select a time
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedDate ? formatDate(selectedDate) : "Choose a date"}
                  </p>
                </div>

                <Clock className="h-4 w-4 text-muted-foreground" />
              </div>

              {dateSlots.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  No available times for this date.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {dateSlots.map((slot) => {
                    const active = selectedStartTime === slot.startTime;

                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setSelectedStartTime(slot.startTime);
                          setError("");
                          setSuccess("");
                        }}
                        className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background hover:border-primary/50 hover:bg-muted/30"
                        }`}
                      >
                        {active && <CheckCircle2 className="h-4 w-4" />}
                        {slot.displayTime}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected appointment */}
            {selectedSlot && (
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  New appointment
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    {formatDate(selectedSlot.date)}
                  </div>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    {selectedSlot.displayTime}
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  All times are shown in the host&apos;s timezone.
                </p>
              </div>
            )}
          </>
        )}

        {/* Error and success messages */}
        {error && slots.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-400"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            {success}
          </div>
        )}

        {/* Submit */}
        {slots.length > 0 && (
          <div className="border-t pt-5">
            <button
              type="button"
              onClick={handleReschedule}
              disabled={!selectedStartTime || isPending}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-52"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Rescheduling...
                </>
              ) : (
                <>
                  Confirm new time
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
