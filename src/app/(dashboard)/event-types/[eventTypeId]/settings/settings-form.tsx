
"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Loader2,
  Clock,
  CalendarDays,
  CheckCircle,
  AlertCircle,
  CalendarClock,
  Repeat,
  Video,
  ShieldCheck,
  Settings2,
  MapPin,
  Phone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { updateEventSettings, getEventAvailabilityDiagnostics } from "./action";

type EventSettings = {
  id: string;
  title: string;
  scheduleId: string;
  minimumNoticeMinutes: number;
  bookingWindowDays: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  allowRecurring: boolean;
  maxOccurrences: number;
  maxBookingsPerDay: number;
  maxBookingsPerWeek: number;
  meetingProvider: string;
  location: string;
};

type ScheduleOption = {
  id: string;
  name: string;
  isDefault: boolean;
};

function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start gap-3 border-b px-5 py-4 md:px-6">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/50">
          <Icon className="size-4 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <div className="space-y-5 p-5 md:p-6">{children}</div>
    </section>
  );
}

const selectClass =
  "h-10 w-full rounded-md border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "h-10 w-full rounded-md border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

const labelClass = "text-sm font-medium";

export default function EventSettingsForm({
  event,
  schedules,
}: {
  event: EventSettings;
  schedules: ScheduleOption[];
}) {
  const router = useRouter();

  const [scheduleId, setScheduleId] = useState(event.scheduleId);
  const [minimumNoticeMinutes, setMinimumNoticeMinutes] = useState(
    event.minimumNoticeMinutes
  );
  const [bookingWindowDays, setBookingWindowDays] = useState(
    event.bookingWindowDays
  );
  const [bufferBeforeMinutes, setBufferBeforeMinutes] = useState(
    event.bufferBeforeMinutes
  );
  const [bufferAfterMinutes, setBufferAfterMinutes] = useState(
    event.bufferAfterMinutes
  );
  const [meetingProvider, setMeetingProvider] = useState(
    event.meetingProvider
  );
  const [location, setLocation] = useState(event.location);
  const [allowRecurring, setAllowRecurring] = useState(
    event.allowRecurring
  );
  const [maxOccurrences, setMaxOccurrences] = useState(
    event.maxOccurrences
  );
  const [maxBookingsPerDay, setMaxBookingsPerDay] = useState(
    event.maxBookingsPerDay
  );
  const [maxBookingsPerWeek, setMaxBookingsPerWeek] = useState(
    event.maxBookingsPerWeek
  );

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [diagnosticPending, startDiagnosticTransition] = useTransition();
  const [diagnostics, setDiagnostics] = useState<{
    slotsFound: number;
    diagnostics: Record<string, { dates: string[]; blockedSlots: number; occurrences: number }>;
  } | null>(null);
  const [diagnosticError, setDiagnosticError] = useState("");

  function handleRunDiagnostics() {
    setDiagnostics(null);
    setDiagnosticError("");

    startDiagnosticTransition(async () => {
      try {
        const result = await getEventAvailabilityDiagnostics(event.id);

        if (!result.success) {
          setDiagnosticError(result.error);
          return;
        }

        setDiagnostics({
          slotsFound: result.slotsFound,
          diagnostics: result.diagnostics,
        });
      } catch {
        setDiagnosticError("Unable to run availability diagnostics.");
      }
    });
  }

  function handleSave() {
    setError("");
    setSuccess(false);

    if (location.trim().length > 500) {
      setError("Location details cannot exceed 500 characters.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await updateEventSettings({
          eventTypeId: event.id,
          scheduleId,
          minimumNoticeMinutes,
          bookingWindowDays,
          bufferBeforeMinutes,
          bufferAfterMinutes,
          allowRecurring,
          maxOccurrences,
          maxBookingsPerDay,
          maxBookingsPerWeek,
          meetingProvider,
          location: location.trim(),
        });

        if (!result.success) {
          setError(result.error);
          return;
        }

        setSuccess(true);
        router.refresh();
      } catch (error) {
        console.error("Settings save error:", error);
        setError("Unable to save settings. Please try again.");
      }
    });
  }

  const locationPlaceholder =
    meetingProvider === "IN_PERSON"
      ? "Enter your full meeting address"
      : meetingProvider === "PHONE"
        ? "Enter phone number or call instructions"
        : "Enter meeting location details";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-24">
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
          <span>Event types</span>
          <span>/</span>
          <span className="truncate text-foreground">{event.title}</span>
          <span>/</span>
          <span>Settings</span>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-card">
            <Settings2 className="size-5 text-muted-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Booking settings
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Configure how and when people can book {event.title}.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-600"
        >
          <CheckCircle className="size-4 shrink-0" />
          Settings saved successfully.
        </div>
      )}

      <SettingsSection
        icon={Video}
        title="Meeting location"
        description="Choose how attendees will join your meeting."
      >
        <div className="space-y-2">
          <label htmlFor="meeting-provider" className={labelClass}>
            Location type
          </label>
          <select
            id="meeting-provider"
            value={meetingProvider}
            onChange={(e) => {
              setMeetingProvider(e.target.value);
              setSuccess(false);
            }}
            disabled={isPending}
            className={selectClass}
          >
            <option value="NONE">No meeting provider</option>
            <option value="GOOGLE_MEET">
              Google Meet (automatic link)
            </option>
            <option value="ZOOM">Zoom Meeting (automatic link)</option>
            <option value="IN_PERSON">In-person meeting</option>
            <option value="PHONE">Phone call</option>
          </select>
        </div>

        {meetingProvider === "ZOOM" && (
          <div className="flex gap-3 rounded-lg border bg-muted/30 p-3">
            <Video className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-5 text-muted-foreground">
              A Zoom meeting link will be generated automatically when a booking is created. Your Zoom account must be connected in Calendar settings.
            </p>
          </div>
        )}

        {meetingProvider === "GOOGLE_MEET" && (
          <div className="flex gap-3 rounded-lg border bg-muted/30 p-3">
            <Video className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-5 text-muted-foreground">
              A Google Meet link will be generated when a booking is
              confirmed. Your Google Calendar connection must be active
              with event sync enabled.
            </p>
          </div>
        )}

        {(meetingProvider === "IN_PERSON" ||
          meetingProvider === "PHONE") && (
          <div className="space-y-2">
            <label htmlFor="meeting-location" className={labelClass}>
              {meetingProvider === "IN_PERSON"
                ? "Meeting address"
                : "Phone number or instructions"}
            </label>
            <div className="relative">
              {meetingProvider === "IN_PERSON" ? (
                <MapPin className="absolute left-3 top-3 size-4 text-muted-foreground" />
              ) : (
                <Phone className="absolute left-3 top-3 size-4 text-muted-foreground" />
              )}
              <textarea
                id="meeting-location"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setSuccess(false);
                }}
                placeholder={locationPlaceholder}
                maxLength={500}
                rows={3}
                disabled={isPending}
                className="w-full resize-y rounded-md border bg-background py-2.5 pl-10 pr-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {location.length}/500 characters. These details are saved
              with this event type.
            </p>
          </div>
        )}

        {meetingProvider === "NONE" && (
          <p className="text-xs text-muted-foreground">
            Attendees will not receive an automatic meeting location.
          </p>
        )}
      </SettingsSection>

      <SettingsSection
        icon={CalendarClock}
        title="Availability schedule"
        description="Choose which weekly availability controls this event."
      >
        <div className="space-y-2">
          <label htmlFor="schedule" className={labelClass}>
            Select schedule
          </label>
          <select
            id="schedule"
            value={scheduleId}
            onChange={(e) => setScheduleId(e.target.value)}
            disabled={isPending}
            className={selectClass}
          >
            {schedules.map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {schedule.name}
                {schedule.isDefault ? " (Default)" : ""}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            Changes to this schedule&apos;s availability will affect this
            event&apos;s booking slots.
          </p>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={Clock}
        title="Minimum booking notice"
        description="Prevent last-minute bookings by requiring advance notice."
      >
        <div className="space-y-2">
          <label htmlFor="minimum-notice" className={labelClass}>
            Minimum notice
          </label>
          <select
            id="minimum-notice"
            value={minimumNoticeMinutes}
            onChange={(e) =>
              setMinimumNoticeMinutes(Number(e.target.value))
            }
            disabled={isPending}
            className={selectClass}
          >
            <option value={0}>No minimum notice</option>
            <option value={30}>30 minutes</option>
            <option value={60}>1 hour</option>
            <option value={120}>2 hours</option>
            <option value={360}>6 hours</option>
            <option value={720}>12 hours</option>
            <option value={1440}>24 hours</option>
            <option value={2880}>48 hours</option>
            <option value={10080}>7 days</option>
          </select>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={CalendarDays}
        title="Booking window"
        description="Control how far into the future attendees can reserve a time."
      >
        <div className="space-y-2">
          <label htmlFor="booking-window" className={labelClass}>
            Maximum booking window
          </label>
          <select
            id="booking-window"
            value={bookingWindowDays}
            onChange={(e) =>
              setBookingWindowDays(Number(e.target.value))
            }
            disabled={isPending}
            className={selectClass}
          >
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
            <option value={60}>60 days</option>
            <option value={90}>90 days</option>
            <option value={180}>180 days</option>
            <option value={365}>365 days</option>
          </select>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={Clock}
        title="Buffer time"
        description="Reserve time before or after meetings to prevent back-to-back appointments."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="buffer-before" className={labelClass}>
              Buffer before
            </label>
            <select
              id="buffer-before"
              value={bufferBeforeMinutes}
              onChange={(e) =>
                setBufferBeforeMinutes(Number(e.target.value))
              }
              disabled={isPending}
              className={selectClass}
            >
              <option value={0}>No buffer</option>
              <option value={5}>5 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="buffer-after" className={labelClass}>
              Buffer after
            </label>
            <select
              id="buffer-after"
              value={bufferAfterMinutes}
              onChange={(e) =>
                setBufferAfterMinutes(Number(e.target.value))
              }
              disabled={isPending}
              className={selectClass}
            >
              <option value={0}>No buffer</option>
              <option value={5}>5 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={Repeat}
        title="Recurring bookings"
        description="Allow attendees to reserve repeating appointments."
      >
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition hover:bg-muted/30">
          <input
            type="checkbox"
            checked={allowRecurring}
            onChange={(e) => setAllowRecurring(e.target.checked)}
            disabled={isPending}
            className="mt-0.5 size-4 accent-primary"
          />
          <span>
            <span className="block text-sm font-medium">
              Enable recurring bookings
            </span>
            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
              Attendees can request daily, weekly or monthly appointments.
            </span>
          </span>
        </label>

        {allowRecurring && (
          <div className="space-y-2">
            <label htmlFor="max-occurrences" className={labelClass}>
              Maximum occurrences per series
            </label>
            <select
              id="max-occurrences"
              value={maxOccurrences}
              onChange={(e) =>
                setMaxOccurrences(Number(e.target.value))
              }
              disabled={isPending}
              className={selectClass}
            >
              {[2, 3, 4, 5, 6, 8, 10, 12].map((count) => (
                <option key={count} value={count}>
                  {count} appointments
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              This limit applies to each new recurring booking series.
            </p>
          </div>
        )}
      </SettingsSection>

      <SettingsSection
        icon={ShieldCheck}
        title="Booking limits"
        description="Limit the number of appointments this event can receive. Set to zero for unlimited bookings."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="max-per-day" className={labelClass}>
              Maximum bookings per day
            </label>
            <input
              id="max-per-day"
              type="number"
              min={0}
              max={100}
              value={maxBookingsPerDay}
              onChange={(e) =>
                setMaxBookingsPerDay(Number(e.target.value))
              }
              disabled={isPending}
              className={inputClass}
            />
            <p className="text-xs text-muted-foreground">
              0 = unlimited. Maximum 100.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="max-per-week" className={labelClass}>
              Maximum bookings per week
            </label>
            <input
              id="max-per-week"
              type="number"
              min={0}
              max={500}
              value={maxBookingsPerWeek}
              onChange={(e) =>
                setMaxBookingsPerWeek(Number(e.target.value))
              }
              disabled={isPending}
              className={inputClass}
            />
            <p className="text-xs text-muted-foreground">
              0 = unlimited. Maximum 500.
            </p>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={CalendarClock}
        title="Availability diagnostics"
        description="Check the next 30 days to understand why booking times may be unavailable."
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Run a private availability check for this event type.
          </p>
          <button
            type="button"
            onClick={handleRunDiagnostics}
            disabled={diagnosticPending}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-medium transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            {diagnosticPending && (
              <Loader2 className="size-4 animate-spin" />
            )}
            {diagnosticPending ? "Checking..." : "Run diagnostics"}
          </button>
        </div>

        {diagnosticError && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {diagnosticError}
          </p>
        )}

        {diagnostics && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-xs text-muted-foreground">
                Available booking slots in the next 30 days
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {diagnostics.slotsFound}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Availability blockers</h3>
                <div className="flex gap-5 text-xs font-medium text-muted-foreground">
                  <span className="w-16 text-right">Dates</span>
                  <span className="w-20 text-right">Blocked slots</span>
                </div>
              </div>

              {([
                ["booking_limit", "Daily or weekly booking limit"],
                ["date_unavailable", "Dates marked unavailable"],
                ["no_working_hours", "No working hours configured"],
                ["minimum_notice", "Minimum notice period"],
                ["booking_conflict", "Conflicts with existing bookings"],
                ["calendar_conflict", "Conflicts with external calendar"],
                ["no_schedule", "No schedule configured"],
                ["event_not_found", "Event type unavailable"],
              ] as const).map(([key, label]) => {
                const item = diagnostics.diagnostics[key];

                return (
                  <div key={key} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 text-muted-foreground">{label}</span>
                    <div className="flex shrink-0 gap-5 font-medium tabular-nums">
                      <span className="w-16 text-right">{item.dates.length}</span>
                      <span className="w-20 text-right">{item.blockedSlots}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-muted-foreground">
              Dates are counted once per blocker. Blocked slots count individual candidate times rejected by that blocker. Multiple blockers can affect the same date or time.
            </p>
          </div>
        )}
      </SettingsSection>
      <div className="sticky bottom-3 z-10 flex flex-col-reverse gap-3 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Changes apply after you save your settings.
        </p>

        <button
          type="button"
          onClick={handleSave}
          disabled={isPending || schedules.length === 0}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          {isPending ? "Saving changes..." : "Save changes"}
        </button>
      </div>
    </div>
  );
}
