
"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";

import {
  blockDateRange,
  deleteDateOverride,
  getDateOverrides,
  saveDateOverride,
} from "../overrides-actions";

type ScheduleOption = {
  id: string;
  name: string;
  isDefault: boolean;
};

type TimeSlot = {
  startTime: string;
  endTime: string;
};

type Override = {
  id: string;
  date: Date | string;
  isUnavailable: boolean;
  label: string | null;
  timeSlots: {
    id: string;
    startTime: string;
    endTime: string;
  }[];
};

type Props = {
  schedules: ScheduleOption[];
};

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value: Date | string) {
  const date =
    typeof value === "string"
      ? value.slice(0, 10)
      : value.toISOString().slice(0, 10);

  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

const inputClass =
  "h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-50";

const labelClass = "mb-2 block text-sm font-medium text-foreground";

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon size={19} />
      </div>
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  );
}

export default function OverridesClient({ schedules }: Props) {
  const [scheduleId, setScheduleId] = useState(
    schedules.find((schedule) => schedule.isDefault)?.id ??
      schedules[0]?.id ??
      "",
  );

  const [overrides, setOverrides] = useState<Override[]>([]);
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");

  const [mode, setMode] = useState<"unavailable" | "custom">(
    "unavailable",
  );

  const [slots, setSlots] = useState<TimeSlot[]>([
    { startTime: "09:00", endTime: "17:00" },
  ]);

  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [rangeLabel, setRangeLabel] = useState("Holiday");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [isPending, startTransition] = useTransition();

  const today = localDateString(new Date());
  const selectedSchedule = schedules.find(
    (schedule) => schedule.id === scheduleId,
  );

  const unavailableCount = overrides.filter(
    (override) => override.isUnavailable,
  ).length;

  const customCount = overrides.filter(
    (override) => !override.isUnavailable,
  ).length;

  const loadOverrides = useCallback(async () => {
    if (!scheduleId) {
      setOverrides([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 365);

      const result = await getDateOverrides(
        scheduleId,
        today,
        localDateString(endDate),
      );

      setOverrides(result as Override[]);
    } catch {
      setError("Could not load date overrides. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [scheduleId, today]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOverrides());
  }, [loadOverrides]);

  function clearFeedback() {
    setError("");
    setMessage("");
  }

  function updateSlot(
    index: number,
    field: keyof TimeSlot,
    value: string,
  ) {
    setSlots((current) =>
      current.map((slot, i) =>
        i === index ? { ...slot, [field]: value } : slot,
      ),
    );
  }

  function addSlot() {
    setSlots((current) => [
      ...current,
      { startTime: "09:00", endTime: "17:00" },
    ]);
  }

  function removeSlot(index: number) {
    setSlots((current) => current.filter((_, i) => i !== index));
  }

  async function handleSaveDate() {
    clearFeedback();

    if (!scheduleId || !date) {
      setError("Select a schedule and date.");
      return;
    }

    if (date < today) {
      setError("Please select today or a future date.");
      return;
    }

    if (
      mode === "custom" &&
      (slots.length === 0 ||
        slots.some((slot) => slot.endTime <= slot.startTime))
    ) {
      setError("Every custom time slot must have a valid end time.");
      return;
    }

    if (mode === "custom") {
      const sortedSlots = [...slots].sort((a, b) =>
        a.startTime.localeCompare(b.startTime),
      );

      for (let i = 1; i < sortedSlots.length; i++) {
        if (
          sortedSlots[i].startTime < sortedSlots[i - 1].endTime
        ) {
          setError("Custom time slots cannot overlap.");
          return;
        }
      }
    }

    startTransition(async () => {
      try {
        const result = await saveDateOverride({
          scheduleId,
          date,
          isUnavailable: mode === "unavailable",
          label: label.trim() || null,
          timeSlots: mode === "custom" ? slots : [],
        });

        if (!result.success) {
          setError(result.error ?? "Could not save override.");
          return;
        }

        setMessage("Date override saved successfully.");
        setDate("");
        setLabel("");
        setSlots([{ startTime: "09:00", endTime: "17:00" }]);

        await loadOverrides();
      } catch {
        setError("Could not save date override.");
      }
    });
  }

  async function handleBlockRange() {
    clearFeedback();

    if (!scheduleId || !rangeStart || !rangeEnd) {
      setError("Select a schedule, start date, and end date.");
      return;
    }

    if (rangeStart < today || rangeEnd < rangeStart) {
      setError("Please select a valid future date range.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await blockDateRange({
          scheduleId,
          startDate: rangeStart,
          endDate: rangeEnd,
          label: rangeLabel.trim() || null,
        });

        if (!result.success) {
          setError(result.error ?? "Could not block date range.");
          return;
        }

        setMessage(`${result.count} date(s) blocked successfully.`);
        setRangeStart("");
        setRangeEnd("");

        await loadOverrides();
      } catch {
        setError("Could not block date range.");
      }
    });
  }

  async function handleDelete(overrideId: string) {
    if (!window.confirm("Delete this date override?")) return;

    clearFeedback();

    startTransition(async () => {
      try {
        const result = await deleteDateOverride(scheduleId, overrideId);

        if (!result.success) {
          setError(result.error ?? "Could not delete override.");
          return;
        }

        setMessage("Date override deleted successfully.");

        await loadOverrides();
      } catch {
        setError("Could not delete override.");
      }
    });
  }

  if (schedules.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
          <CalendarDays size={25} className="text-muted-foreground" />
        </div>

        <h2 className="mt-5 text-lg font-semibold text-foreground">
          No schedules found
        </h2>

        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          Create an availability schedule before adding date-specific
          exceptions.
        </p>

        <Link
          href="/schedules"
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Create schedule
          <ChevronRight size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Schedule selector */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeader
            icon={CalendarRange}
            title="Availability schedule"
            description="Choose which schedule these exceptions apply to."
          />

          <div className="w-full sm:max-w-xs">
            <label className={labelClass}>Select schedule</label>
            <select
              value={scheduleId}
              onChange={(event) => {
                setScheduleId(event.target.value);
                clearFeedback();
              }}
              disabled={isPending}
              className={inputClass}
            >
              {schedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {schedule.name}
                  {schedule.isDefault ? " (Default)" : ""}
                </option>
              ))}
            </select>
            {selectedSchedule?.isDefault && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck size={13} />
                Your default availability schedule
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarDays size={16} />
            <span className="text-xs font-medium">Total overrides</span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {overrides.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Upcoming exceptions
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-red-600">
            <CalendarOff size={16} />
            <span className="text-xs font-medium">Unavailable dates</span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {unavailableCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Full days blocked
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-emerald-600">
            <Clock size={16} />
            <span className="text-xs font-medium">Custom hours</span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {customCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Dates with custom slots
          </p>
        </div>
      </div>

      {/* Add date override */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border p-5 sm:p-6">
          <SectionHeader
            icon={CalendarDays}
            title="Add date override"
            description="Change your availability for an individual date."
          />
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                min={today}
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  clearFeedback();
                }}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Holiday, personal leave..."
                maxLength={100}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Availability type</label>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setMode("unavailable");
                  clearFeedback();
                }}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  mode === "unavailable"
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                  <CalendarOff size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Unavailable
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Block the entire selected date.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("custom");
                  clearFeedback();
                }}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  mode === "custom"
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Clock size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Custom hours
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Set different working hours for this date.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {mode === "custom" && (
            <div className="rounded-xl border border-border bg-muted/20 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Working time slots
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Add one or more available time periods.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addSlot}
                  disabled={isPending}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-semibold transition hover:bg-muted disabled:opacity-50"
                >
                  <Plus size={15} />
                  Add time slot
                </button>
              </div>

              <div className="space-y-3">
                {slots.map((slot, index) => (
                  <div
                    key={index}
                    className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                        Start time
                      </label>
                      <input
                        aria-label={`Start time for slot ${index + 1}`}
                        type="time"
                        value={slot.startTime}
                        onChange={(event) =>
                          updateSlot(index, "startTime", event.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                        End time
                      </label>
                      <input
                        aria-label={`End time for slot ${index + 1}`}
                        type="time"
                        value={slot.endTime}
                        onChange={(event) =>
                          updateSlot(index, "endTime", event.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeSlot(index)}
                      disabled={slots.length === 1 || isPending}
                      aria-label="Remove time slot"
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-border pt-5">
            <button
              type="button"
              onClick={handleSaveDate}
              disabled={isPending || loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Save date override
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Block date range */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border p-5 sm:p-6">
          <SectionHeader
            icon={CalendarRange}
            title="Block a date range"
            description="Block multiple dates at once for holidays or time off."
          />
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Start date</label>
              <input
                type="date"
                min={today}
                value={rangeStart}
                onChange={(event) => {
                  setRangeStart(event.target.value);

                  if (rangeEnd && event.target.value > rangeEnd) {
                    setRangeEnd("");
                  }

                  clearFeedback();
                }}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>End date</label>
              <input
                type="date"
                min={rangeStart || today}
                value={rangeEnd}
                onChange={(event) => {
                  setRangeEnd(event.target.value);
                  clearFeedback();
                }}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Description</label>
            <input
              value={rangeLabel}
              onChange={(event) => setRangeLabel(event.target.value)}
              maxLength={100}
              placeholder="Holiday, vacation..."
              className={inputClass}
            />
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
            <p className="text-xs leading-5 text-muted-foreground">
              Both the start date and end date will be blocked.
            </p>

            <button
              type="button"
              onClick={handleBlockRange}
              disabled={isPending || loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-destructive/30 px-4 text-sm font-semibold text-destructive transition hover:bg-destructive/5 disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Blocking...
                </>
              ) : (
                <>
                  <CalendarOff size={16} />
                  Block date range
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Feedback */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>{message}</p>
        </div>
      )}

      {/* Upcoming overrides */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Upcoming overrides
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your saved date-specific availability exceptions.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadOverrides();
            }}
            disabled={loading || isPending}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground">
            <Loader2 size={17} className="animate-spin" />
            Loading overrides...
          </div>
        ) : overrides.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted">
              <CalendarDays size={21} className="text-muted-foreground" />
            </div>

            <p className="mt-3 text-sm font-semibold text-foreground">
              No upcoming overrides
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your date-specific availability exceptions will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {overrides.map((override) => (
              <div
                key={override.id}
                className="flex flex-col justify-between gap-4 p-5 transition hover:bg-muted/20 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                      override.isUnavailable
                        ? "bg-red-50 text-red-600"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {override.isUnavailable ? (
                      <CalendarOff size={19} />
                    ) : (
                      <Clock size={19} />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {formatDate(override.date)}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {override.label || "No description"}
                    </p>

                    {override.isUnavailable ? (
                      <span className="mt-2 inline-flex rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                        Unavailable all day
                      </span>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {override.timeSlots.map((slot) => (
                          <span
                            key={slot.id}
                            className="rounded-lg border border-border bg-muted/50 px-2.5 py-1.5 text-xs font-medium text-muted-foreground"
                          >
                            {slot.startTime} – {slot.endTime}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDelete(override.id)}
                  disabled={isPending}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive disabled:opacity-50 sm:self-center"
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
