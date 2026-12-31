
"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  Globe,
  MapPin,
  User,
  Mail,
  XCircle,
  Loader2,
  CheckCircle2,
  RefreshCw,
  Video,
  ArrowLeft,
  ShieldCheck,
  CalendarCheck,
  ChevronRight,
  Phone,
} from "lucide-react";

import {
  cancelBookingWithToken,
  getRescheduleSlots,
  rescheduleBookingWithToken,
} from "./actions";

type AvailableSlot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

type BookingDetails = {
  title: string;
  startTime: string;
  endTime: string;
  duration: number;
  meetingProvider: string;
  location: string | null;
  meetingUrl: string | null;
  attendeeName: string;
  attendeeEmail: string;
  attendeeTimeZone: string;
  status: string;
  hostTimeZone: string;
};

type ManagementClientProps = {
  now: number;
  token: string;
  booking: BookingDetails;
};

function formatDate(date: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: timezone,
  }).format(new Date(date));
}

function formatShortDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

function formatTime(date: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  }).format(new Date(date));
}

function getDateKey(date: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).formatToParts(new Date(date));

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border pt-6">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/70 text-muted-foreground">
        <Icon size={16} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="mt-1 break-words text-sm font-medium text-foreground">
          {children}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "border-amber-200 bg-amber-50 text-amber-700",
    CONFIRMED: "border-emerald-200 bg-emerald-50 text-emerald-700",
    CANCELLED: "border-red-200 bg-red-50 text-red-700",
    REJECTED: "border-slate-200 bg-slate-100 text-slate-600",
    COMPLETED: "border-blue-200 bg-blue-50 text-blue-700",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${
        styles[status] ?? "border-border bg-muted text-muted-foreground"
      }`}
    >
      <span className="mr-2 size-1.5 rounded-full bg-current" />
      {status.replaceAll("_", " ")}
    </span>
  );
}

function getMeetingDetails(provider: string) {
  switch (provider) {
    case "GOOGLE_MEET":
      return {
        label: "Google Meet",
        icon: Video,
        fallback: "The host will share the meeting details.",
      };
    case "ZOOM":
      return {
        label: "Zoom",
        icon: Video,
        fallback: "The host will share the Zoom meeting details.",
      };
    case "PHONE":
      return {
        label: "Phone call",
        icon: Phone,
        fallback: "The host will contact you using the provided details.",
      };
    case "IN_PERSON":
      return {
        label: "In-person meeting",
        icon: MapPin,
        fallback: "The host will share the meeting address.",
      };
    default:
      return null;
  }
}

export default function ManagementClient({
  now,
  token,
  booking: initialBooking,
}: ManagementClientProps) {
  const [booking, setBooking] = useState(initialBooking);
  const [status, setStatus] = useState(initialBooking.status);

  const [loading, setLoading] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] =
    useState<AvailableSlot | null>(null);
  const [showReschedule, setShowReschedule] = useState(false);

  const isUpcoming =
    new Date(booking.startTime).getTime() > now;

  const canManage =
    isUpcoming &&
    (status === "PENDING" || status === "CONFIRMED");

  const meetingDetails = getMeetingDetails(booking.meetingProvider);

  const groupedSlots = useMemo(() => {
    const groups = new Map<string, AvailableSlot[]>();

    for (const slot of slots) {
      const dateKey = getDateKey(
        slot.startTime,
        booking.attendeeTimeZone,
      );

      const existing = groups.get(dateKey) ?? [];
      existing.push(slot);
      groups.set(dateKey, existing);
    }

    return groups;
  }, [slots, booking.attendeeTimeZone]);

  const availableDates = Array.from(groupedSlots.keys()).sort();

  async function handleCancel() {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this appointment?",
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await cancelBookingWithToken(token);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setStatus("CANCELLED");
      setSuccess("Your appointment has been cancelled successfully.");
      setShowReschedule(false);
      setSlots([]);
      setSelectedSlot(null);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadSlots() {
    setLoadingSlots(true);
    setError("");
    setSuccess("");
    setSelectedSlot(null);

    try {
      const result = await getRescheduleSlots(token);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setSlots(result.slots);

      if (result.slots.length === 0) {
        setError(
          "No alternative appointment times are currently available.",
        );
        return;
      }

      const firstDate = getDateKey(
        result.slots[0].startTime,
        booking.attendeeTimeZone,
      );

      setSelectedDate(firstDate);
      setShowReschedule(true);
    } catch {
      setError("Unable to load available times. Please try again.");
    } finally {
      setLoadingSlots(false);
    }
  }

  async function handleReschedule() {
    if (!selectedSlot) {
      setError("Please select a new appointment time.");
      return;
    }

    const confirmed = window.confirm(
      `Reschedule your appointment to ${formatDate(
        selectedSlot.startTime,
        booking.attendeeTimeZone,
      )} at ${formatTime(
        selectedSlot.startTime,
        booking.attendeeTimeZone,
      )}?`,
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await rescheduleBookingWithToken({
        token,
        startTime: selectedSlot.startTime,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setBooking((previous) => ({
        ...previous,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
      }));

      setSlots([]);
      setSelectedSlot(null);
      setSelectedDate("");
      setShowReschedule(false);

      setSuccess("Your appointment has been rescheduled successfully.");
    } catch {
      setError("Unable to reschedule your appointment. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CalendarDays size={20} />
            </div>

            <div>
              <p className="text-base font-bold tracking-tight text-foreground">
                Booking
              </p>
              <p className="text-xs text-muted-foreground">
                Appointment management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
            <ShieldCheck size={15} className="text-emerald-600" />
            Private management link
          </div>
        </header>

        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-b border-border bg-gradient-to-br from-muted/70 to-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Your appointment
                </p>

                <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Manage your booking
                </h1>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  View your appointment details, choose a different time, or
                  cancel your booking.
                </p>
              </div>

              <StatusBadge status={status} />
            </div>
          </div>

          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_250px]">
            <div className="min-w-0 space-y-7">
              <section>
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CalendarCheck size={21} />
                  </div>

                  <div className="min-w-0">
                    <h2 className="text-xl font-bold tracking-tight text-foreground">
                      {booking.title}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {booking.duration} minute appointment
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <DetailRow icon={CalendarDays} label="Date">
                    {formatDate(
                      booking.startTime,
                      booking.attendeeTimeZone,
                    )}
                  </DetailRow>

                  <DetailRow icon={Clock} label="Time">
                    {formatTime(
                      booking.startTime,
                      booking.attendeeTimeZone,
                    )}
                    {" – "}
                    {formatTime(
                      booking.endTime,
                      booking.attendeeTimeZone,
                    )}
                  </DetailRow>

                  <DetailRow icon={Globe} label="Your timezone">
                    {booking.attendeeTimeZone}
                  </DetailRow>

                  {meetingDetails && (
                    <DetailRow
                      icon={meetingDetails.icon}
                      label="Meeting type"
                    >
                      {meetingDetails.label}
                    </DetailRow>
                  )}

                  {booking.location && (
                    <DetailRow
                      icon={meetingDetails?.icon ?? MapPin}
                      label={
                        booking.meetingProvider === "PHONE"
                          ? "Phone details"
                          : booking.meetingProvider === "IN_PERSON"
                            ? "Meeting address"
                            : "Meeting details"
                      }
                    >
                      {booking.location}
                    </DetailRow>
                  )}

                  {meetingDetails && !booking.location && (
                    <DetailRow
                      icon={meetingDetails.icon}
                      label="Meeting instructions"
                    >
                      {meetingDetails.fallback}
                    </DetailRow>
                  )}

                  {booking.meetingUrl && (
                    <DetailRow icon={Video} label="Online meeting">
                      <a
                        href={booking.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Join meeting
                        <ChevronRight size={14} />
                      </a>
                    </DetailRow>
                  )}
                </div>
              </section>

              <Section title="Attendee information">
                <div className="grid gap-5 sm:grid-cols-2">
                  <DetailRow icon={User} label="Name">
                    {booking.attendeeName}
                  </DetailRow>

                  <DetailRow icon={Mail} label="Email">
                    {booking.attendeeEmail}
                  </DetailRow>
                </div>
              </Section>

              {success && (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
                >
                  <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                  <p>{success}</p>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  <XCircle size={19} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              {canManage && (
                <Section
                  title="Reschedule appointment"
                  description="Choose another available date and time. Your current appointment will remain unchanged until you confirm."
                >
                  {!showReschedule ? (
                    <button
                      type="button"
                      onClick={handleLoadSlots}
                      disabled={loadingSlots || loading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {loadingSlots ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          Loading available times...
                        </>
                      ) : (
                        <>
                          <RefreshCw size={17} />
                          Choose a new time
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="space-y-5">
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-semibold text-foreground">
                            Select a date
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {availableDates.length} available dates
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {availableDates.map((date) => {
                            const selected = selectedDate === date;
                            const count = groupedSlots.get(date)?.length ?? 0;

                            return (
                              <button
                                key={date}
                                type="button"
                                onClick={() => {
                                  setSelectedDate(date);
                                  setSelectedSlot(null);
                                  setError("");
                                }}
                                className={`rounded-xl border p-3 text-left transition ${
                                  selected
                                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                                    : "border-border bg-background hover:border-primary/50 hover:bg-muted/50"
                                }`}
                              >
                                <p
                                  className={`text-sm font-semibold ${
                                    selected
                                      ? "text-primary"
                                      : "text-foreground"
                                  }`}
                                >
                                  {formatShortDate(date)}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {count} {count === 1 ? "time" : "times"}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="mb-1 text-sm font-semibold text-foreground">
                          Available times
                        </p>
                        <p className="mb-3 text-xs text-muted-foreground">
                          Times shown in {booking.attendeeTimeZone}
                        </p>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {(groupedSlots.get(selectedDate) ?? []).map(
                            (slot) => {
                              const selected =
                                selectedSlot?.startTime === slot.startTime;

                              return (
                                <button
                                  key={slot.startTime}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSlot(slot);
                                    setError("");
                                  }}
                                  className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                                    selected
                                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                      : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted/50"
                                  }`}
                                >
                                  {formatTime(
                                    slot.startTime,
                                    booking.attendeeTimeZone,
                                  )}
                                </button>
                              );
                            },
                          )}
                        </div>

                        {(groupedSlots.get(selectedDate) ?? []).length ===
                          0 && (
                          <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                            No available times on this date.
                          </p>
                        )}
                      </div>

                      {selectedSlot && (
                        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                            <CalendarCheck size={15} />
                            New appointment
                          </div>

                          <p className="mt-2 text-sm font-semibold text-foreground">
                            {formatDate(
                              selectedSlot.startTime,
                              booking.attendeeTimeZone,
                            )}
                          </p>

                          <p className="mt-1 text-sm text-muted-foreground">
                            {formatTime(
                              selectedSlot.startTime,
                              booking.attendeeTimeZone,
                            )}
                            {" – "}
                            {formatTime(
                              selectedSlot.endTime,
                              booking.attendeeTimeZone,
                            )}
                          </p>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleReschedule}
                        disabled={!selectedSlot || loading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={17} className="animate-spin" />
                            Rescheduling...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={17} />
                            Confirm new appointment
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowReschedule(false);
                          setSelectedSlot(null);
                          setError("");
                        }}
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium text-muted-foreground transition hover:bg-muted disabled:opacity-50"
                      >
                        <ArrowLeft size={16} />
                        Keep current appointment
                      </button>
                    </div>
                  )}
                </Section>
              )}

              {canManage && (
                <Section
                  title="Cancel appointment"
                  description="Cancelling releases this appointment time for other visitors."
                >
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={loading || loadingSlots}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-background px-4 py-3.5 text-sm font-semibold text-destructive transition hover:bg-destructive/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        Cancelling...
                      </>
                    ) : (
                      <>
                        <XCircle size={17} />
                        Cancel appointment
                      </>
                    )}
                  </button>
                </Section>
              )}

              {status === "CANCELLED" && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <div className="flex items-center gap-2 font-semibold">
                    <XCircle size={17} />
                    Appointment cancelled
                  </div>
                  <p className="mt-1">
                    This appointment has been cancelled and can no longer be
                    managed.
                  </p>
                </div>
              )}

              {status === "REJECTED" && (
                <div className="rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">
                  This booking request was rejected by the host.
                </div>
              )}

              {(status === "COMPLETED" || !isUpcoming) &&
                status !== "CANCELLED" &&
                status !== "REJECTED" && (
                  <div className="rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">
                    This appointment is in the past and can no longer be
                    changed.
                  </div>
                )}
            </div>

            <aside className="h-fit space-y-5">
              <div className="rounded-xl border border-border bg-muted/30 p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <ShieldCheck size={17} className="text-emerald-600" />
                  Booking security
                </div>

                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  This is a private booking management page. Anyone with this
                  link may be able to manage this appointment. Keep it secure
                  and do not share it publicly.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-5">
                <p className="text-xs font-medium text-muted-foreground">
                  Booking status
                </p>
                <div className="mt-2">
                  <StatusBadge status={status} />
                </div>

                <div className="my-4 border-t border-border" />

                <p className="text-xs font-medium text-muted-foreground">
                  Appointment duration
                </p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {booking.duration} minutes
                </p>

                <div className="my-4 border-t border-border" />

                <p className="text-xs font-medium text-muted-foreground">
                  Attendee timezone
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-foreground">
                  {booking.attendeeTimeZone}
                </p>
              </div>
            </aside>
          </div>
        </div>

        <footer className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck size={14} />
          Appointment management · Secure booking link
        </footer>
      </div>
    </main>
  );
}
