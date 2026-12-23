"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  CalendarDays,
  Copy,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
  Check,
  AlertCircle,
  Search,
  Clock,
  Layers3,
  MoreHorizontal,
} from "lucide-react";

import {
  getSchedules,
  createSchedule,
  renameSchedule,
  duplicateSchedule,
  setDefaultSchedule,
  deleteSchedule,
} from "./actions";

type ScheduleItem = Extract<
  Awaited<ReturnType<typeof getSchedules>>,
  { success: true }
>["schedules"][number];

type DialogMode = "create" | "rename" | "duplicate" | null;

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50";

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: number;
  description: string;
  icon: typeof CalendarDays;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [search, setSearch] = useState("");

  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [selectedSchedule, setSelectedSchedule] =
    useState<ScheduleItem | null>(null);
  const [scheduleName, setScheduleName] = useState("");

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getSchedules();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setSchedules(result.schedules);
    } catch {
      setError("Unable to load schedules. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

  const filteredSchedules = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return schedules;

    return schedules.filter((schedule) =>
      schedule.name.toLowerCase().includes(query)
    );
  }, [schedules, search]);

  const defaultCount = schedules.filter(
    (schedule) => schedule.isDefault
  ).length;

  const additionalCount = schedules.filter(
    (schedule) => !schedule.isDefault
  ).length;

  const totalSlots = schedules.reduce(
    (total, schedule) => total + schedule._count.availability,
    0
  );

  function openDialog(
    mode: Exclude<DialogMode, null>,
    schedule?: ScheduleItem
  ) {
    setError("");
    setSuccessMessage("");
    setSelectedSchedule(schedule ?? null);

    setScheduleName(
      mode === "create"
        ? ""
        : mode === "duplicate"
          ? `${schedule?.name ?? "Schedule"} Copy`
          : schedule?.name ?? ""
    );

    setDialogMode(mode);
  }

  function closeDialog() {
    if (busy) return;

    setDialogMode(null);
    setSelectedSchedule(null);
    setScheduleName("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = scheduleName.trim();

    if (!name) {
      setError("Please enter a schedule name.");
      return;
    }

    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      let result;

      if (dialogMode === "create") {
        result = await createSchedule({ name });
      } else if (dialogMode === "rename" && selectedSchedule) {
        result = await renameSchedule(selectedSchedule.id, { name });
      } else if (dialogMode === "duplicate" && selectedSchedule) {
        result = await duplicateSchedule(selectedSchedule.id, { name });
      } else {
        setError("Invalid operation.");
        return;
      }

      if (!result.success) {
        setError(result.error);
        return;
      }

      const completedMode = dialogMode;

      setDialogMode(null);
      setSelectedSchedule(null);
      setScheduleName("");

      await loadSchedules();

      setSuccessMessage(
        completedMode === "create"
          ? "Schedule created successfully."
          : completedMode === "rename"
            ? "Schedule renamed successfully."
            : "Schedule duplicated successfully."
      );
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefault(schedule: ScheduleItem) {
    if (schedule.isDefault || busy) return;

    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const result = await setDefaultSchedule(schedule.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      await loadSchedules();
      setSuccessMessage(`${schedule.name} is now your default schedule.`);
    } catch {
      setError("Could not change the default schedule.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(schedule: ScheduleItem) {
    if (schedule.isDefault || busy) {
      setError("The default schedule cannot be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Delete "${schedule.name}"? Its availability hours will be deleted. Event types using it will be moved to your default schedule.`
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const result = await deleteSchedule(schedule.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      await loadSchedules();
      setSuccessMessage("Schedule deleted successfully.");
    } catch {
      setError("Could not delete this schedule.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 p-5 md:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            Scheduling
            <span>/</span>
            <span className="text-foreground">Schedules</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Availability schedules
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Create different availability schedules for your meetings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openDialog("create")}
          disabled={busy || loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Create schedule
        </button>
      </div>

      {/* Feedback */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm"
        >
          <Check className="h-4 w-4 shrink-0 text-green-600" />
          {successMessage}
        </div>
      )}

      {/* Summary */}
      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Total schedules"
          value={schedules.length}
          description="Your availability configurations"
          icon={CalendarDays}
        />
        <SummaryCard
          label="Default schedule"
          value={defaultCount}
          description="Used when no schedule is selected"
          icon={Star}
        />
        <SummaryCard
          label="Availability slots"
          value={totalSlots}
          description={`${additionalCount} additional schedules`}
          icon={Clock}
        />
      </section>

      {/* Schedule list */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">Your schedules</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your weekly availability configurations.
            </p>
          </div>

          {!loading && schedules.length > 0 && (
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search schedules..."
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading schedules...
          </div>
        ) : schedules.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
              <CalendarDays className="h-6 w-6 text-muted-foreground" />
            </div>

            <h3 className="mt-4 text-sm font-semibold">
              No schedules found
            </h3>

            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Create your first availability schedule to define when people
              can book meetings with you.
            </p>

            <button
              type="button"
              onClick={() => openDialog("create")}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              Create schedule
            </button>
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Search className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 text-sm font-semibold">
              No matching schedules
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search term.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {filteredSchedules.map((schedule) => (
              <div
                key={schedule.id}
                className="flex flex-col gap-4 p-5 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/30">
                    <CalendarDays className="h-5 w-5 text-muted-foreground" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">
                        {schedule.name}
                      </h3>

                      {schedule.isDefault && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                          <Star className="h-3 w-3" />
                          Default
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {schedule._count.availability} availability slots
                      </span>
                      <span className="flex items-center gap-1">
                        <Layers3 className="h-3.5 w-3.5" />
                        {schedule._count.eventTypes} event types
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {!schedule.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(schedule)}
                      disabled={busy}
                      className={buttonClass}
                    >
                      <Star className="h-3.5 w-3.5" />
                      Set default
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openDialog("rename", schedule)}
                    disabled={busy}
                    title="Rename schedule"
                    aria-label={`Rename ${schedule.name}`}
                    className="rounded-lg border p-2.5 transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openDialog("duplicate", schedule)}
                    disabled={busy}
                    title="Duplicate schedule"
                    aria-label={`Duplicate ${schedule.name}`}
                    className="rounded-lg border p-2.5 transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    <Copy className="h-4 w-4" />
                  </button>

                  {!schedule.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleDelete(schedule)}
                      disabled={busy}
                      title="Delete schedule"
                      aria-label={`Delete ${schedule.name}`}
                      className="rounded-lg border border-destructive/30 p-2.5 text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && schedules.length > 0 && (
          <div className="border-t bg-muted/20 px-5 py-3">
            <p className="text-xs text-muted-foreground">
              Showing {filteredSchedules.length} of {schedules.length} schedules
            </p>
          </div>
        )}
      </section>

      {/* Create / rename / duplicate dialog */}
      {dialogMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-dialog-title"
            className="w-full max-w-md rounded-xl border bg-background p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="schedule-dialog-title"
                  className="text-lg font-semibold tracking-tight"
                >
                  {dialogMode === "create"
                    ? "Create schedule"
                    : dialogMode === "rename"
                      ? "Rename schedule"
                      : "Duplicate schedule"}
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  {dialogMode === "create"
                    ? "Create a new set of availability hours."
                    : dialogMode === "rename"
                      ? "Change the name of this schedule."
                      : "Create a copy of this schedule's availability."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="schedule-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Schedule name
                </label>

                <input
                  id="schedule-name"
                  value={scheduleName}
                  onChange={(event) => setScheduleName(event.target.value)}
                  maxLength={50}
                  required
                  autoFocus
                  placeholder="e.g. Office hours"
                  className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />

                <p className="mt-1.5 text-xs text-muted-foreground">
                  {scheduleName.length}/50 characters
                </p>
              </div>

              {dialogMode === "duplicate" && (
                <div className="rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
                  Your weekly availability slots will be copied. Existing
                  event types will remain assigned to the original schedule.
                </div>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={closeDialog}
                  disabled={busy}
                  className={buttonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={busy || !scheduleName.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}

                  {dialogMode === "create"
                    ? "Create schedule"
                    : dialogMode === "rename"
                      ? "Save changes"
                      : "Duplicate schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}