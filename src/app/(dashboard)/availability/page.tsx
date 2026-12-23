
"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import {
  Clock,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle,
  AlertCircle,
  Globe,
  CalendarDays,
  ChevronDown,
  CalendarCheck,
  Timer,
  X,
} from "lucide-react";

import { getAvailability, saveAvailability } from "./actions";

type DaySlot = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
};

type ScheduleOption = {
  id: string;
  name: string;
  isDefault: boolean;
};

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const TIMEZONES = (() => {
  const common = [
    "Asia/Kolkata",
    "Asia/Dubai",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Asia/Kathmandu",
    "Europe/London",
    "Europe/Paris",
    "Europe/Berlin",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "Australia/Sydney",
    "UTC",
  ];

  try {
    return Array.from(
      new Set([...common, ...Intl.supportedValuesOf("timeZone")]),
    ).sort((a, b) => {
      if (a === "Asia/Kolkata") return -1;
      if (b === "Asia/Kolkata") return 1;
      return a.localeCompare(b);
    });
  } catch {
    return common;
  }
})();

const inputClass =
  "h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50";

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createDefaultSlots(): DaySlot[] {
  return DAYS.map((_, dayOfWeek) => ({
    id: `${dayOfWeek}-default`,
    dayOfWeek,
    startTime: "09:00",
    endTime: "17:00",
    isActive: dayOfWeek >= 1 && dayOfWeek <= 5,
  }));
}

function mapAvailability(records: DaySlot[]): DaySlot[] {
  const result: DaySlot[] = [];

  for (let day = 0; day < 7; day++) {
    const dayRecords = records.filter(
      (item) => item.dayOfWeek === day,
    );

    if (dayRecords.length === 0) {
      result.push({
        id: `${day}-empty-${createId()}`,
        dayOfWeek: day,
        startTime: "09:00",
        endTime: "17:00",
        isActive: false,
      });
    } else {
      result.push(...dayRecords);
    }
  }

  return result;
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function findNextAvailableSlot(daySlots: DaySlot[]) {
  const activeSlots = daySlots
    .filter((slot) => slot.isActive)
    .map((slot) => ({
      start: timeToMinutes(slot.startTime),
      end: timeToMinutes(slot.endTime),
    }));

  // Look for a free one-hour window, in 30-minute increments.
  for (let start = 9 * 60; start <= 22 * 60; start += 30) {
    const end = start + 60;

    const overlaps = activeSlots.some(
      (slot) => start < slot.end && end > slot.start,
    );

    if (!overlaps) {
      return {
        startTime: `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`,
        endTime: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
      };
    }
  }

  return null;
}

export default function AvailabilityPage() {
  const [slots, setSlots] = useState<DaySlot[]>([]);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [scheduleId, setScheduleId] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [isPending, startTransition] = useTransition();

  const loadAvailability = useCallback(async (id?: string) => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await getAvailability(id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setSchedules(result.schedules);
      setScheduleId(result.scheduleId);
      setTimezone(result.timezone);

      setSlots(
        result.availability.length > 0
          ? mapAvailability(result.availability)
          : createDefaultSlots(),
      );
    } catch (err) {
      console.error("Load availability error:", err);
      setError("Unable to load availability.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  const activeDays = useMemo(
    () =>
      DAYS.filter((_, day) =>
        slots.some(
          (slot) => slot.dayOfWeek === day && slot.isActive,
        ),
      ).length,
    [slots],
  );

  const activeSlots = useMemo(
    () => slots.filter((slot) => slot.isActive).length,
    [slots],
  );

  function updateSlot(id: string, updates: Partial<DaySlot>) {
    setSlots((current) =>
      current.map((slot) =>
        slot.id === id ? { ...slot, ...updates } : slot,
      ),
    );

    setError("");
    setSuccess("");
  }

  function toggleDay(dayOfWeek: number, enabled: boolean) {
    setSlots((current) =>
      current.map((slot) =>
        slot.dayOfWeek === dayOfWeek
          ? { ...slot, isActive: enabled }
          : slot,
      ),
    );

    setError("");
    setSuccess("");
  }

  function addSlot(dayOfWeek: number) {
    const daySlots = slots.filter(
      (slot) => slot.dayOfWeek === dayOfWeek,
    );

    const nextSlot = findNextAvailableSlot(daySlots);

    if (!nextSlot) {
      setError(
        `No free one-hour time window is available on ${DAYS[dayOfWeek]}.`,
      );
      return;
    }

    const newSlot: DaySlot = {
      id: createId(),
      dayOfWeek,
      ...nextSlot,
      isActive: true,
    };

    setSlots((current) => [...current, newSlot]);
    setError("");
    setSuccess("");
  }

  function removeSlot(id: string, dayOfWeek: number) {
    const daySlots = slots.filter(
      (slot) => slot.dayOfWeek === dayOfWeek,
    );

    if (daySlots.length <= 1) {
      updateSlot(id, { isActive: false });
      return;
    }

    setSlots((current) =>
      current.filter((slot) => slot.id !== id),
    );

    setError("");
    setSuccess("");
  }

  function handleScheduleChange(id: string) {
    if (isPending || loading || id === scheduleId) return;

    startTransition(async () => {
      await loadAvailability(id);
    });
  }

  function validateSlots() {
    const activeByDay = DAYS.map((_, day) =>
      slots
        .filter((slot) => slot.dayOfWeek === day && slot.isActive)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    );

    for (let day = 0; day < 7; day++) {
      const daySlots = activeByDay[day];

      for (const slot of daySlots) {
        if (
          !/^\d{2}:\d{2}$/.test(slot.startTime) ||
          !/^\d{2}:\d{2}$/.test(slot.endTime)
        ) {
          return `Please enter valid times for ${DAYS[day]}.`;
        }

        if (slot.endTime <= slot.startTime) {
          return `End time must be later than start time on ${DAYS[day]}.`;
        }
      }

      for (let index = 1; index < daySlots.length; index++) {
        const previous = daySlots[index - 1];
        const current = daySlots[index];

        if (current.startTime < previous.endTime) {
          return `Overlapping time windows found on ${DAYS[day]}. Please adjust the times.`;
        }
      }
    }

    return null;
  }

  function handleSave() {
    setError("");
    setSuccess("");

    if (!scheduleId) {
      setError("Please select a schedule.");
      return;
    }

    if (!timezone || !TIMEZONES.includes(timezone)) {
      setError("Please select a valid timezone.");
      return;
    }

    const validationError = validateSlots();

    if (validationError) {
      setError(validationError);
      return;
    }

    startTransition(async () => {
      try {
        const result = await saveAvailability({
          scheduleId,
          timezone,
          availability: slots.map((slot) => ({
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            isActive: slot.isActive,
          })),
        });

        if (!result.success) {
          setError(result.error);
          return;
        }

        setSuccess("Your availability has been saved successfully.");
      } catch (err) {
        console.error("Save availability error:", err);
        setError("Unable to save availability. Please try again.");
      }
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Loading your availability...
        </p>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-7 px-4 py-6 pb-28 sm:px-8 sm:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" />
            Scheduling
            <span>/</span>
            <span className="text-foreground">Availability</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Availability
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Configure when people can book time with you.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isPending || !scheduleId}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          Save changes
        </button>
      </div>

      {/* Feedback */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-green-600/20 bg-green-500/5 px-4 py-3 text-sm text-green-700 dark:text-green-400"
        >
          <CheckCircle className="mt-0.5 size-4 shrink-0" />
          {success}
        </div>
      )}

      {/* Overview */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarCheck className="size-4" />
            <span className="text-xs font-medium">Active days</span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {activeDays}
            </span>
            <span className="text-xs text-muted-foreground">of 7 days</span>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Timer className="size-4" />
            <span className="text-xs font-medium">Time windows</span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {activeSlots}
            </span>
            <span className="text-xs text-muted-foreground">active slots</span>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Globe className="size-4" />
            <span className="text-xs font-medium">Timezone</span>
          </div>
          <p className="mt-3 truncate text-sm font-semibold" title={timezone}>
            {timezone}
          </p>
        </div>
      </section>

      {/* Schedule and timezone */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
              <CalendarDays className="size-5 text-muted-foreground" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Schedule</h2>
              <p className="text-xs text-muted-foreground">
                Select the availability schedule to edit.
              </p>
            </div>
          </div>

          {schedules.length === 0 ? (
            <p className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
              No schedules found. Create a schedule first.
            </p>
          ) : (
            <div className="relative">
              <select
                value={scheduleId}
                onChange={(event) =>
                  handleScheduleChange(event.target.value)
                }
                disabled={isPending || loading}
                className={`${inputClass} w-full appearance-none pr-10`}
              >
                {schedules.map((schedule) => (
                  <option key={schedule.id} value={schedule.id}>
                    {schedule.name}
                    {schedule.isDefault ? " (Default)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Each schedule maintains its own independent weekly hours.
          </p>
        </div>

        <div className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
              <Globe className="size-5 text-muted-foreground" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Timezone</h2>
              <p className="text-xs text-muted-foreground">
                Times are interpreted in this timezone.
              </p>
            </div>
          </div>

          <div className="relative">
            <select
              value={timezone}
              onChange={(event) => {
                setTimezone(event.target.value);
                setSuccess("");
                setError("");
              }}
              disabled={isPending}
              className={`${inputClass} w-full appearance-none pr-10`}
            >
              {TIMEZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>

          <p className="text-xs text-muted-foreground">
            Your timezone is shared across your schedules.
          </p>
        </div>
      </section>

      {/* Weekly hours */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Weekly hours
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Set the hours when you're available for bookings.
            </p>
          </div>

          <span className="w-fit rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            {activeDays} / 7 days active
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border bg-card">
          {DAYS.map((day, dayOfWeek) => {
            const daySlots = slots
              .filter((slot) => slot.dayOfWeek === dayOfWeek)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));

            const enabled = daySlots.some((slot) => slot.isActive);
            const nextSlot = findNextAvailableSlot(daySlots);

            return (
              <div
                key={day}
                className="border-b px-4 py-4 last:border-b-0 sm:px-5"
              >
                <div className="grid gap-3 sm:grid-cols-[145px_minmax(0,1fr)] sm:gap-5">
                  <div className="flex items-center justify-between sm:justify-start sm:gap-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={enabled}
                        disabled={isPending}
                        onChange={(event) =>
                          toggleDay(dayOfWeek, event.target.checked)
                        }
                        className="size-4 shrink-0 accent-primary"
                        aria-label={`Enable ${day}`}
                      />
                      <span className="text-sm font-medium">{day}</span>
                    </div>

                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium sm:hidden ${
                        enabled
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {enabled ? "Available" : "Unavailable"}
                    </span>
                  </div>

                  <div className="min-w-0 space-y-3">
                    {!enabled ? (
                      <div className="flex min-h-10 items-center gap-3">
                        <span className="hidden text-sm text-muted-foreground sm:inline">
                          Unavailable
                        </span>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => toggleDay(dayOfWeek, true)}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Set hours
                        </button>
                      </div>
                    ) : (
                      <>
                        {daySlots
                          .filter((slot) => slot.isActive)
                          .map((slot, index) => (
                            <div
                              key={slot.id}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                <Clock className="hidden size-4 shrink-0 text-muted-foreground sm:block" />

                                <input
                                  type="time"
                                  value={slot.startTime}
                                  disabled={isPending}
                                  onChange={(event) =>
                                    updateSlot(slot.id, {
                                      startTime: event.target.value,
                                    })
                                  }
                                  className={`${inputClass} flex-1 sm:max-w-36`}
                                  aria-label={`${day} slot ${index + 1} start time`}
                                />

                                <span className="text-xs text-muted-foreground">
                                  to
                                </span>

                                <input
                                  type="time"
                                  value={slot.endTime}
                                  disabled={isPending}
                                  onChange={(event) =>
                                    updateSlot(slot.id, {
                                      endTime: event.target.value,
                                    })
                                  }
                                  className={`${inputClass} flex-1 sm:max-w-36`}
                                  aria-label={`${day} slot ${index + 1} end time`}
                                />
                              </div>

                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  removeSlot(slot.id, dayOfWeek)
                                }
                                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                                aria-label={`Remove ${day} time slot`}
                                title="Remove time slot"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          ))}

                        <button
                          type="button"
                          disabled={isPending || !nextSlot}
                          onClick={() => addSlot(dayOfWeek)}
                          title={
                            nextSlot
                              ? `Add ${nextSlot.startTime}–${nextSlot.endTime}`
                              : "No free one-hour window found"
                          }
                          className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-xs font-medium text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="size-3.5" />
                          Add time slot
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          Multiple time windows are supported per day. Overlapping active
          windows must be corrected before saving.
        </p>
      </section>

      {/* Sticky save bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t bg-background/95 px-4 py-3 backdrop-blur sm:left-[240px] sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <p className="hidden text-xs text-muted-foreground sm:block">
            Changes apply to the selected schedule.
          </p>

          <button
            type="button"
            onClick={handleSave}
            disabled={isPending || !scheduleId}
            className="ml-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {isPending ? "Saving..." : "Save availability"}
          </button>
        </div>
      </div>
    </main>
  );
}
