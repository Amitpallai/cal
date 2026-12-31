
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Clock,
  Video,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Globe,
  User,
  Mail,
  RefreshCw,
  MapPin,
  ShieldCheck,
  Phone,
} from "lucide-react";

import { createBooking } from "./actions";

type BookingQuestion = {
  id: string;
  label: string;
  description: string | null;
  type: string;
  required: boolean;
  options: string[];
};

type BookingClientProps = {
  event: {
    title: string;
    description: string | null;
    duration: number;
    location: string | null;
    hostName: string | null;
    hostUsername: string;
    allowRecurring: boolean;
    maxOccurrences: number;
    meetingProvider: string;
  };
  username: string;
  eventSlug: string;
  questions: BookingQuestion[];
  embed?: boolean;
};

type AvailableSlot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

function isAvailableSlot(value: unknown): value is AvailableSlot {
  if (!value || typeof value !== "object") return false;

  const slot = value as Record<string, unknown>;

  if (
    typeof slot.startTime !== "string" ||
    typeof slot.endTime !== "string" ||
    typeof slot.date !== "string" ||
    typeof slot.displayTime !== "string"
  ) {
    return false;
  }

  const start = new Date(slot.startTime).getTime();
  const end = new Date(slot.endTime).getTime();

  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    end > start
  );
}

function getVisitorDateKey(isoDate: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(isoDate));

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function dateFromKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function formatDate(dateKey: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dateFromKey(dateKey));
}

function formatFullDate(dateKey: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dateFromKey(dateKey));
}

function formatTime(isoDate: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  }).format(new Date(isoDate));
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function PublicBookingPage({
  event,
  username,
  eventSlug,
  questions,
  embed = false,
}: BookingClientProps) {
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [manageToken, setManageToken] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const visitorTimezone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    [],
  );

 useEffect(() => {
  const controller = new AbortController();

  async function loadAvailability() {
    setLoading(true);
    setError("");
    setSlots([]);
    setSelectedSlot(null);
    setSelectedDate("");

    try {
      const params = new URLSearchParams({
        username,
        eventSlug,
        days: "30",
      });

      const response = await fetch(
        `/api/availability?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            Accept: "application/json",
          },
        },
      );

      const data: unknown = await response.json();

      if (!response.ok) {
        const message =
          data &&
          typeof data === "object" &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Unable to load available appointments.";

        throw new Error(message);
      }

      if (
        !data ||
        typeof data !== "object" ||
        !("slots" in data) ||
        !Array.isArray(data.slots)
      ) {
        throw new Error(
          "The availability server returned an invalid response.",
        );
      }

      const receivedSlots = data.slots.filter(isAvailableSlot);

      const validSlots = receivedSlots
        .filter((slot) => {
          try {
            getVisitorDateKey(slot.startTime, visitorTimezone);
            return true;
          } catch {
            return false;
          }
        })
        .sort(
          (a, b) =>
            new Date(a.startTime).getTime() -
            new Date(b.startTime).getTime(),
        );

      if (controller.signal.aborted) return;

      setSlots(validSlots);

      const groupedDates = Array.from(
        new Set(
          validSlots.map((slot) =>
            getVisitorDateKey(slot.startTime, visitorTimezone),
          ),
        ),
      ).sort();

      setSelectedDate(groupedDates[0] ?? "");
    } catch (err) {
      if (controller.signal.aborted) return;

      console.error("Availability loading failed:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load available appointments.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  void loadAvailability();

  return () => {
    controller.abort();
  };
}, [username, eventSlug, visitorTimezone, reloadKey]);

  const slotsByDate = useMemo(() => {
    const grouped: Record<string, AvailableSlot[]> = {};

    for (const slot of slots) {
      const dateKey = getVisitorDateKey(slot.startTime, visitorTimezone);

      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(slot);
    }

    for (const dateSlots of Object.values(grouped)) {
      dateSlots.sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      );
    }

    return grouped;
  }, [slots, visitorTimezone]);

  const dates = useMemo(() => Object.keys(slotsByDate).sort(), [slotsByDate]);

  const selectedDateSlots = slotsByDate[selectedDate] ?? [];

  async function handleBooking(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (bookingLoading) return;

    if (!selectedSlot) {
      setBookingError("Please select a time slot.");
      return;
    }

    if (name.trim().length < 2) {
      setBookingError("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setBookingError("Please enter your email address.");
      return;
    }

    for (const question of questions) {
      const answer = (answers[question.id] ?? "").trim();

      if (question.required && !answer) {
        setBookingError(`Please answer: ${question.label}`);
        return;
      }

      if (answer.length > 2000) {
        setBookingError(`Your answer to "${question.label}" is too long.`);
        return;
      }
    }

    setBookingLoading(true);
    setBookingError("");

    try {
      const result = await createBooking({
        username,
        eventSlug,
        attendeeName: name.trim(),
        attendeeEmail: email.trim(),
        attendeeTimeZone: visitorTimezone,
        startTime: selectedSlot.startTime,
        notes: notes.trim(),
        answers: questions.map((question) => ({
          questionId: question.id,
          answer: (answers[question.id] ?? "").trim(),
        })),
      });

      if (result.success === false) {
        setBookingError(result.error);
        return;
      }

      setBookingId(result.bookingId);
      setManageToken(result.manageToken);
      setMeetingUrl(result.meetingUrl ?? "");
      setSubmitted(true);
    } catch (err) {
      console.error("Booking submission failed:", err);
      setBookingError("Something went wrong. Please try again.");
    } finally {
      setBookingLoading(false);
    }
  }

  function changeDate(date: string) {
    setSelectedDate(date);
    setSelectedSlot(null);
  }

  const hostName = event.hostName || event.hostUsername;

  return (
    <main className={`min-h-screen text-slate-900 ${embed ? "bg-transparent p-0" : "bg-[#f8f9fb] px-3 py-6 sm:px-6 sm:py-10"}`}>
      <div className={embed ? "w-full" : "mx-auto max-w-6xl"}>
        

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_40px_rgba(15,23,42,0.05)]">
          <div className="grid md:grid-cols-[310px_minmax(0,1fr)]">
            {/* Event details */}
            <aside className="border-b border-slate-200 bg-slate-50/80 p-6 sm:p-8 md:border-b-0 md:border-r">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                <CalendarDays size={22} />
              </div>

              <p className="mt-7 text-sm font-medium text-slate-500">
                {hostName}
              </p>

              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
                {event.title}
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                {event.description ||
                  "Book a meeting at a time that works for you."}
              </p>

              <div className="mt-7 space-y-4 border-t border-slate-200 pt-6">
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Clock size={17} className="shrink-0 text-slate-400" />
                  <span>{event.duration} minutes</span>
                </div>

                {event.meetingProvider !== "NONE" && (
                  <div className="flex items-start gap-3 text-sm text-slate-600">
                    {event.meetingProvider === "GOOGLE_MEET" ? (
                      <Video
                        size={17}
                        className="mt-0.5 shrink-0 text-slate-400"
                      />
                    ) : event.meetingProvider === "PHONE" ? (
                      <Phone
                        size={17}
                        className="mt-0.5 shrink-0 text-slate-400"
                      />
                    ) : (
                      <MapPin
                        size={17}
                        className="mt-0.5 shrink-0 text-slate-400"
                      />
                    )}

                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">
                        {event.meetingProvider === "GOOGLE_MEET"
                          ? "Google Meet"
                          : event.meetingProvider === "PHONE"
                            ? "Phone call"
                            : "In-person meeting"}
                      </p>

                      <p className="mt-1 whitespace-pre-wrap wrap-break-word text-slate-500">
                        {event.location?.trim() ||
                          (event.meetingProvider === "GOOGLE_MEET"
                            ? "Online meeting details will be shared by the host."
                            : event.meetingProvider === "PHONE"
                              ? "Phone call details will be shared by the host."
                              : "Meeting address will be shared by the host.")}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Globe size={16} className="text-slate-400" />
                  Time zone
                </div>

                <p className="mt-2 wrap-break-word text-sm text-slate-600">
                  {visitorTimezone}
                </p>

                <p className="mt-2 text-xs leading-5 text-slate-400">
                  All appointment times are shown in your local time zone.
                </p>
              </div>

              <div className="mt-6 hidden text-xs leading-5 text-slate-400 md:block">
                Powered by your scheduling workspace.
              </div>
            </aside>

            {/* Booking content */}
            <section className="min-w-0 p-5 sm:p-8 lg:p-10">
              {submitted ? (
                <div className="flex min-h-[520px] flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
                    <CheckCircle2 size={34} className="text-emerald-600" />
                  </div>

                  <h2 className="mt-6 text-2xl font-bold tracking-tight">
                    Booking request received
                  </h2>

                  <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
                    Your appointment request has been saved. The host may need
                    to confirm it before it is finalized.
                  </p>

                  {selectedSlot && (
                    <div className="mt-7 w-full max-w-md rounded-xl border border-slate-200 bg-slate-50 p-5 text-left">
                      <p className="font-semibold text-slate-900">
                        {event.title}
                      </p>

                      <div className="mt-4 flex items-center gap-3 text-sm text-slate-600">
                        <CalendarDays size={17} className="text-slate-400" />
                        {formatFullDate(
                          getVisitorDateKey(
                            selectedSlot.startTime,
                            visitorTimezone,
                          ),
                        )}
                      </div>

                      <div className="mt-3 flex items-center gap-3 text-sm text-slate-600">
                        <Clock size={17} className="text-slate-400" />
                        {formatTime(selectedSlot.startTime, visitorTimezone)}
                        {" · "}
                        {event.duration} minutes
                      </div>

                      <div className="mt-3 flex items-center gap-3 text-sm text-slate-600">
                        <Globe size={17} className="text-slate-400" />
                        <span className="break-all">{visitorTimezone}</span>
                      </div>

                      <div className="mt-5 border-t border-slate-200 pt-4">
                        <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                          Pending confirmation
                        </span>
                      </div>
                    </div>
                  )}

                  {bookingId && (
                    <div className="mt-5 w-full max-w-md rounded-xl border border-slate-200 p-4 text-left">
                      <p className="text-xs font-medium text-slate-500">
                        Booking reference
                      </p>
                      <p className="mt-1 break-all font-mono text-sm text-slate-800">
                        {bookingId}
                      </p>
                    </div>
                  )}

                  {meetingUrl && (
                    <div className="mt-5 w-full max-w-md rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-left">
                      <div className="flex items-center gap-2">
                        <Video size={20} className="text-emerald-700" />
                        <h3 className="font-semibold text-emerald-900">
                          Your Google Meet link is ready
                        </h3>
                      </div>

                      <p className="mt-2 text-sm text-emerald-800">
                        Join your meeting using the link below.
                      </p>

                      <a
                        href={meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
                      >
                        <Video size={17} />
                        Join Google Meet
                        <ArrowRight size={16} />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(meetingUrl);
                        }}
                        className="mt-3 w-full rounded-lg border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Copy meeting link
                      </button>
                    </div>
                  )}

                  {manageToken && (
                    <div className="mt-5 w-full max-w-md rounded-xl border border-blue-200 bg-blue-50/70 p-5 text-left">
                      <h3 className="font-semibold text-slate-900">
                        Manage your appointment
                      </h3>

                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        Use this private link to view, cancel, or reschedule
                        your booking. Keep it secure.
                      </p>

                      <a
                        href={`/manage-booking?token=${encodeURIComponent(
                          manageToken,
                        )}`}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                      >
                        Manage booking
                        <ArrowRight size={16} />
                      </a>

                      <p className="mt-3 text-xs text-slate-500">
                        This private link expires after 30 days.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Progress */}
                  <div className="mb-8 flex items-center gap-3">
                    <div className="flex flex-1 items-center gap-2">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                          step === 1
                            ? "bg-slate-900 text-white"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                       1
                      </span>
                      <span className="text-sm font-semibold text-slate-800">
                        Date and time
                      </span>
                    </div>

                    <div className="h-px w-8 bg-slate-200 sm:w-14" />

                    <div className="flex flex-1 items-center gap-2">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                          step === 2
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        2
                      </span>
                      <span
                        className={`text-sm font-semibold ${
                          step === 2 ? "text-slate-800" : "text-slate-400"
                        }`}
                      >
                        Your details
                      </span>
                    </div>
                  </div>

                  {step === 1 ? (
                    <>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Choose your appointment
                        </p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight">
                          Select a date and time
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          Select an available time for your meeting.
                        </p>
                      </div>

                      {loading ? (
                        <div className="flex min-h-72 flex-col items-center justify-center gap-3 text-sm text-slate-500">
                          <Loader2
                            className="animate-spin text-slate-700"
                            size={25}
                          />
                          Loading available appointments...
                        </div>
                      ) : error ? (
                        <div
                          role="alert"
                          className="mt-8 rounded-xl border border-red-200 bg-red-50 p-5"
                        >
                          <p className="text-sm text-red-700">{error}</p>
                          <button
                            type="button"
                            onClick={() => setReloadKey((key) => key + 1)}
                            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                          >
                            <RefreshCw size={15} />
                            Try again
                          </button>
                        </div>
                      ) : dates.length === 0 ? (
                        <div className="mt-8 rounded-xl border border-dashed border-slate-300 px-5 py-12 text-center">
                          <CalendarDays
                            className="mx-auto text-slate-400"
                            size={36}
                          />
                          <h3 className="mt-4 font-semibold text-slate-800">
                            No available times
                          </h3>
                          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                            There are currently no available appointments in the
                            next 30 days. Please check again later.
                          </p>
                          <button
                            type="button"
                            onClick={() => setReloadKey((key) => key + 1)}
                            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:underline"
                          >
                            <RefreshCw size={15} />
                            Refresh availability
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="mt-8">
                            <div className="flex items-center justify-between gap-3">
                              <h3 className="text-sm font-semibold text-slate-900">
                                Available dates
                              </h3>
                              <span className="text-xs text-slate-400">
                                Next 30 days
                              </span>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                              {dates.map((date) => {
                                const isSelected = selectedDate === date;
                                const count = slotsByDate[date]?.length ?? 0;

                                return (
                                  <button
                                    key={date}
                                    type="button"
                                    onClick={() => changeDate(date)}
                                    aria-pressed={isSelected}
                                    className={`rounded-xl border p-3 text-left transition ${
                                      isSelected
                                        ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                                        : "border-slate-200 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                                    }`}
                                  >
                                    <span className="block text-sm font-semibold">
                                      {formatDate(date)}
                                    </span>
                                    <span
                                      className={`mt-1 block text-xs ${
                                        isSelected
                                          ? "text-slate-300"
                                          : "text-slate-400"
                                      }`}
                                    >
                                      {count} {count === 1 ? "time" : "times"}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="mt-8">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-semibold text-slate-900">
                                Available times
                              </h3>
                              {selectedDate && (
                                <span className="text-xs text-slate-500">
                                  {formatFullDate(selectedDate)}
                                </span>
                              )}
                            </div>

                            {selectedDateSlots.length === 0 ? (
                              <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                                Select a date to see available times.
                              </p>
                            ) : (
                              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                {selectedDateSlots.map((slot) => {
                                  const isSelected =
                                    selectedSlot?.startTime === slot.startTime;

                                  return (
                                    <button
                                      key={slot.startTime}
                                      type="button"
                                      onClick={() => setSelectedSlot(slot)}
                                      aria-pressed={isSelected}
                                      className={`rounded-lg border px-3 py-3 text-sm font-semibold transition ${
                                        isSelected
                                          ? "border-slate-900 bg-slate-900 text-white"
                                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-500 hover:bg-slate-50"
                                      }`}
                                    >
                                      {formatTime(
                                        slot.startTime,
                                        visitorTimezone,
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {selectedSlot && (
                            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                Selected appointment
                              </p>
                              <p className="mt-2 font-semibold text-slate-900">
                                {formatFullDate(
                                  getVisitorDateKey(
                                    selectedSlot.startTime,
                                    visitorTimezone,
                                  ),
                                )}
                              </p>
                              <p className="mt-1 text-sm text-slate-600">
                                {formatTime(
                                  selectedSlot.startTime,
                                  visitorTimezone,
                                )}
                                {" · "}
                                {event.duration} minutes
                              </p>
                            </div>
                          )}

                          <div className="mt-8 flex justify-end border-t border-slate-100 pt-6">
                            <button
                              type="button"
                              disabled={!selectedSlot}
                              onClick={() => {
                                setBookingError("");
                                setStep(2);
                              }}
                              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Continue
                              <ArrowRight size={16} />
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setStep(1);
                          setBookingError("");
                        }}
                        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
                      >
                        <ArrowLeft size={16} />
                        Back to date selection
                      </button>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Almost there
                        </p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight">
                          Your details
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          Enter your contact information to complete your
                          booking request.
                        </p>
                      </div>

                      {selectedSlot && (
                        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-slate-900">
                              Booking summary
                            </p>
                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                            >
                              Change
                            </button>
                          </div>

                          <p className="mt-3 font-semibold text-slate-800">
                            {event.title}
                          </p>

                          <div className="mt-3 space-y-3 text-sm text-slate-600">
                            <div className="flex items-center gap-3">
                              <CalendarDays
                                size={16}
                                className="shrink-0 text-slate-400"
                              />
                              {formatFullDate(
                                getVisitorDateKey(
                                  selectedSlot.startTime,
                                  visitorTimezone,
                                ),
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <Clock
                                size={16}
                                className="shrink-0 text-slate-400"
                              />
                              {formatTime(
                                selectedSlot.startTime,
                                visitorTimezone,
                              )}
                              {" · "}
                              {event.duration} minutes
                            </div>
                            <div className="flex items-center gap-3">
                              <Globe
                                size={16}
                                className="shrink-0 text-slate-400"
                              />
                              <span className="break-all">
                                {visitorTimezone}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      <form onSubmit={handleBooking} className="mt-7 space-y-5">
                        <div>
                          <label
                            htmlFor="name"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                          >
                            Full name <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <User
                              size={17}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              id="name"
                              required
                              minLength={2}
                              maxLength={100}
                              autoComplete="name"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                              placeholder="Your full name"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="email"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                          >
                            Email address{" "}
                            <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <Mail
                              size={17}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              id="email"
                              required
                              type="email"
                              maxLength={255}
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                              placeholder="you@example.com"
                            />
                          </div>
                        </div>

                        {questions.map((question) => (
                          <div key={question.id}>
                            <label
                              htmlFor={`question-${question.id}`}
                              className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                              {question.label}
                              {question.required ? (
                                <span className="text-red-500"> *</span>
                              ) : (
                                <span className="font-normal text-slate-400">
                                  {" "}
                                  (optional)
                                </span>
                              )}
                            </label>

                            {question.description && (
                              <p className="mb-2 text-xs leading-5 text-slate-500">
                                {question.description}
                              </p>
                            )}

                            {question.type === "TEXTAREA" ? (
                              <textarea
                                id={`question-${question.id}`}
                                value={answers[question.id] ?? ""}
                                maxLength={2000}
                                required={question.required}
                                onChange={(e) =>
                                  setAnswers((previous) => ({
                                    ...previous,
                                    [question.id]: e.target.value,
                                  }))
                                }
                                rows={3}
                                className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                                placeholder="Enter your answer"
                              />
                            ) : question.type === "SELECT" ? (
                              <select
                                id={`question-${question.id}`}
                                value={answers[question.id] ?? ""}
                                required={question.required}
                                onChange={(e) =>
                                  setAnswers((previous) => ({
                                    ...previous,
                                    [question.id]: e.target.value,
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                              >
                                <option value="">Choose an option</option>
                                {question.options.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                id={`question-${question.id}`}
                                type="text"
                                value={answers[question.id] ?? ""}
                                maxLength={2000}
                                required={question.required}
                                onChange={(e) =>
                                  setAnswers((previous) => ({
                                    ...previous,
                                    [question.id]: e.target.value,
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                                placeholder="Enter your answer"
                              />
                            )}
                          </div>
                        ))}

                        <div>
                          <label
                            htmlFor="notes"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                          >
                            Additional notes{" "}
                            <span className="font-normal text-slate-400">
                              (optional)
                            </span>
                          </label>
                          <textarea
                            id="notes"
                            value={notes}
                            maxLength={1000}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={4}
                            className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                            placeholder="Anything we should know before the meeting?"
                          />
                          <p className="mt-1 text-right text-xs text-slate-400">
                            {notes.length}/1000
                          </p>
                        </div>

                        {bookingError && (
                          <div
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                          >
                            {bookingError}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={bookingLoading || !selectedSlot}
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {bookingLoading ? (
                            <>
                              <Loader2 size={17} className="animate-spin" />
                              Submitting request...
                            </>
                          ) : (
                            <>
                              Confirm booking request
                              <ArrowRight size={17} />
                            </>
                          )}
                        </button>

                        <p className="text-center text-xs leading-5 text-slate-400">
                          Your appointment request will be saved and may require
                          confirmation from the host.
                        </p>
                      </form>
                    </>
                  )}
                </>
              )}
            </section>
          </div>
        </div>

        {!embed && (
          <p className="mt-5 text-center text-xs text-slate-400">
            Scheduling made simple.
          </p>
        )}
      </div>
    </main>
  );
}


