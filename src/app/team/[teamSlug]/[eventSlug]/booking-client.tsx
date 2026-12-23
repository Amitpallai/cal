"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createTeamBooking } from "./actions";

type Question = {
  id: string;
  label: string;
  description: string | null;
  type: string;
  required: boolean;
  options: string[];
};

type TeamEvent = {
  teamName: string;
  title: string;
  description: string | null;
  duration: number;
  location: string | null;
  meetingProvider: string;
  schedulingMode: "ROUND_ROBIN" | "COLLECTIVE";
  hostNames: string[];
};

type Slot = {
  startTime: string;
  endTime: string;
  date: string;
  displayTime: string;
};

type Props = {
  teamSlug: string;
  eventSlug: string;
  event: TeamEvent;
  questions: Question[];
};

function dateKey(value: string) {
  const date = new Date(value);

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day, 12).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatLocalTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatLocalDateTime(value: string) {
  return new Date(value).toLocaleString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TeamBookingClient({
  teamSlug,
  eventSlug,
  event,
  questions,
}: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  const [attendeeName, setAttendeeName] = useState("");
  const [attendeeEmail, setAttendeeEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [loadingSlots, setLoadingSlots] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [manageUrl, setManageUrl] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;

    async function loadSlots() {
      setLoadingSlots(true);
      setError("");
      setSelectedSlot(null);

      try {
        const query = new URLSearchParams({
          teamSlug,
          eventSlug,
          days: "30",
        });

        const response = await fetch(
          `/api/team-availability?${query.toString()}`,
          { cache: "no-store" },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load available times.");
        }

        if (!cancelled) {
          const availableSlots: Slot[] = Array.isArray(data.slots)
            ? data.slots.filter(
                (slot: Slot) =>
                  typeof slot.startTime === "string" &&
                  typeof slot.endTime === "string" &&
                  Number.isFinite(new Date(slot.startTime).getTime()) &&
                  Number.isFinite(new Date(slot.endTime).getTime()),
              )
            : [];

          setSlots(availableSlots);

          const dates = Array.from(
            new Set(availableSlots.map((slot) => dateKey(slot.startTime))),
          ).sort();

          setSelectedDate(dates[0] ?? "");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load available times.",
          );
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }

    void loadSlots();

    return () => {
      cancelled = true;
    };
  }, [teamSlug, eventSlug]);

  const availableDates = useMemo(
    () =>
      Array.from(new Set(slots.map((slot) => dateKey(slot.startTime)))).sort(),
    [slots],
  );

  const dailySlots = useMemo(
    () =>
      slots
        .filter((slot) => dateKey(slot.startTime) === selectedDate)
        .sort(
          (a, b) =>
            new Date(a.startTime).getTime() -
            new Date(b.startTime).getTime(),
        ),
    [slots, selectedDate],
  );

  const visitorTimezone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    [],
  );

  function updateAnswer(questionId: string, value: string) {
    setAnswers((current) => ({
      ...current,
      [questionId]: value,
    }));
  }

  function submitBooking(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setError("");

    if (!selectedSlot) {
      setError("Please select an available time.");
      return;
    }

    if (
      !Number.isFinite(new Date(selectedSlot.startTime).getTime()) ||
      new Date(selectedSlot.startTime) <= new Date()
    ) {
      setError("That time is no longer available. Please select another.");
      setSelectedSlot(null);
      return;
    }

    startTransition(async () => {
      try {
        const result = await createTeamBooking({
          teamSlug,
          eventSlug,
          attendeeName,
          attendeeEmail,
          attendeeTimeZone: visitorTimezone,
          startTime: selectedSlot.startTime,
          notes,
          answers: questions.map((question) => ({
            questionId: question.id,
            answer: answers[question.id] ?? "",
          })),
        });

        if (!result.success) {
          setError(result.error || "Unable to create your booking.");
          return;
        }

        setManageUrl(result.manageUrl || "");
        setSuccess(true);
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  if (success) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/30 p-5">
        <section className="w-full max-w-lg rounded-2xl border bg-background p-8 text-center shadow-sm">
          <div
            aria-hidden="true"
            className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl font-semibold text-green-700"
          >
            ✓
          </div>

          <h1 className="text-2xl font-semibold">Booking confirmed</h1>

          <p className="mt-3 text-muted-foreground">
            Your booking with {event.teamName} has been created successfully.
          </p>

          {selectedSlot && (
            <div className="mt-6 rounded-xl bg-muted p-4 text-left">
              <p className="font-medium">{event.title}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {formatLocalDateTime(selectedSlot.startTime)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {visitorTimezone}
              </p>
            </div>
          )}

          {manageUrl && (
            <a
              href={manageUrl}
              className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground"
            >
              Manage booking
            </a>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border bg-background shadow-sm md:grid-cols-[0.85fr_1.15fr]">
        <section className="border-b p-7 md:border-b-0 md:border-r md:p-9">
          <p className="text-sm font-medium text-muted-foreground">
            {event.teamName}
          </p>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            {event.title}
          </h1>

          {event.description && (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {event.description}
            </p>
          )}

          <div className="mt-7 space-y-3 text-sm">
            <p className="flex items-center gap-2">
              <span aria-hidden="true">◷</span>
              {event.duration} minutes
            </p>

            {event.location && (
              <p className="flex items-center gap-2">
                <span aria-hidden="true">⌖</span>
                {event.location}
              </p>
            )}

            <p className="flex items-center gap-2">
              <span aria-hidden="true">◎</span>
              {event.schedulingMode === "COLLECTIVE"
                ? "Meeting with the whole team"
                : "Meeting with one available team member"}
            </p>
          </div>

          {event.hostNames.length > 0 && (
            <div className="mt-7">
              <p className="text-sm font-medium">Team members</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {event.hostNames.join(", ")}
              </p>
            </div>
          )}
        </section>

        <section className="p-7 md:p-9">
          <h2 className="text-xl font-semibold">Select a date and time</h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Times are displayed in your local timezone ({visitorTimezone}).
          </p>

          {loadingSlots ? (
            <p className="mt-8 text-sm text-muted-foreground" role="status">
              Loading available times...
            </p>
          ) : error && availableDates.length === 0 ? (
            <div className="mt-8 rounded-lg border border-dashed p-5">
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Try again
              </button>
            </div>
          ) : availableDates.length === 0 ? (
            <p className="mt-8 rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
              No available times were found in the next 30 days. Please check
              again later.
            </p>
          ) : (
            <>
              <div className="mt-6">
                <label className="mb-2 block text-sm font-medium">
                  Available dates
                </label>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {availableDates.map((date) => (
                    <button
                      key={date}
                      type="button"
                      aria-pressed={selectedDate === date}
                      onClick={() => {
                        setSelectedDate(date);
                        setSelectedSlot(null);
                        setError("");
                      }}
                      className={`rounded-lg border px-3 py-3 text-left text-sm transition ${
                        selectedDate === date
                          ? "border-primary bg-primary/5 font-medium"
                          : "hover:bg-muted"
                      }`}
                    >
                      {formatDate(date)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <p className="mb-3 text-sm font-medium">Available times</p>

                {dailySlots.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                    No available times on this date.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {dailySlots.map((slot) => (
                      <button
                        key={slot.startTime}
                        type="button"
                        aria-pressed={
                          selectedSlot?.startTime === slot.startTime
                        }
                        onClick={() => {
                          setSelectedSlot(slot);
                          setError("");
                        }}
                        className={`rounded-lg border px-3 py-3 text-sm transition ${
                          selectedSlot?.startTime === slot.startTime
                            ? "border-primary bg-primary/5 font-semibold"
                            : "hover:bg-muted"
                        }`}
                      >
                        {formatLocalTime(slot.startTime)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {selectedSlot && (
            <form onSubmit={submitBooking} className="mt-8 space-y-5">
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium">Selected time</p>
                <p className="mt-1 text-muted-foreground">
                  {formatLocalDateTime(selectedSlot.startTime)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {visitorTimezone}
                </p>
              </div>

              <div>
                <label
                  htmlFor="team-attendee-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Your name
                </label>
                <input
                  id="team-attendee-name"
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter your name"
                />
              </div>

              <div>
                <label
                  htmlFor="team-attendee-email"
                  className="mb-2 block text-sm font-medium"
                >
                  Email address
                </label>
                <input
                  id="team-attendee-email"
                  required
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  value={attendeeEmail}
                  onChange={(e) => setAttendeeEmail(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                  placeholder="you@example.com"
                />
              </div>

              {questions.map((question) => (
                <div key={question.id}>
                  <label
                    htmlFor={`team-question-${question.id}`}
                    className="mb-2 block text-sm font-medium"
                  >
                    {question.label}
                    {question.required && (
                      <span className="ml-1 text-red-500">*</span>
                    )}
                  </label>

                  {question.description && (
                    <p className="mb-2 text-xs text-muted-foreground">
                      {question.description}
                    </p>
                  )}

                  {question.type.toUpperCase() === "SELECT" ? (
                    <select
                      id={`team-question-${question.id}`}
                      required={question.required}
                      value={answers[question.id] ?? ""}
                      onChange={(e) =>
                        updateAnswer(question.id, e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    >
                      <option value="">Choose an option</option>
                      {question.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : question.type.toUpperCase() === "TEXTAREA" ? (
                    <textarea
                      id={`team-question-${question.id}`}
                      required={question.required}
                      maxLength={2000}
                      rows={3}
                      value={answers[question.id] ?? ""}
                      onChange={(e) =>
                        updateAnswer(question.id, e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  ) : (
                    <input
                      id={`team-question-${question.id}`}
                      required={question.required}
                      maxLength={500}
                      type={
                        question.type.toUpperCase() === "EMAIL"
                          ? "email"
                          : question.type.toUpperCase() === "NUMBER"
                            ? "number"
                            : "text"
                      }
                      value={answers[question.id] ?? ""}
                      onChange={(e) =>
                        updateAnswer(question.id, e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  )}
                </div>
              ))}

              <div>
                <label
                  htmlFor="team-booking-notes"
                  className="mb-2 block text-sm font-medium"
                >
                  Additional notes (optional)
                </label>
                <textarea
                  id="team-booking-notes"
                  rows={3}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                  placeholder="Anything the team should know?"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? "Confirming booking..." : "Confirm booking"}
              </button>
            </form>
          )}

          {!selectedSlot && error && availableDates.length > 0 && (
            <p role="alert" className="mt-5 text-sm text-red-600">
              {error}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
