
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Clock,
  Video,
  Check,
  CalendarDays,
  Link2,
  AlignLeft,
} from "lucide-react";
import { createEventType } from "../actions";

const durations = [15, 30, 45, 60];

export default function NewEventTypePage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(30);
  const [error, setError] = useState("");

  function handleTitleChange(value: string) {
    setTitle(value);

    setSlug(
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    startTransition(async () => {
      try {
        const result = await createEventType({
          title,
          slug,
          description,
          duration,
        });

        if (!result.success) {
          setError(
            result.error ?? "Unable to create event. Please try again."
          );
          return;
        }

        router.push("/event-types");
        router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-7 p-5 md:p-8">
      <div>
        <Link
          href="/event-types"
          className="inline-flex items-center gap-2 text-xs text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to event types
        </Link>

        <div className="mt-5">
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Workspace</span>
            <span>/</span>
            <Link href="/event-types" className="hover:text-foreground">
              Event types
            </Link>
            <span>/</span>
            <span className="text-foreground">New event</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Create an event type
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Set up a booking page that people can use to schedule time with you.
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-xl border bg-card"
        >
          <div className="space-y-7 p-5 md:p-7">
            <section className="space-y-5">
              <div className="flex items-center gap-3 border-b pb-4">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Video className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Basic information</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Define what your event is about.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="event-title" className="text-sm font-medium">
                  Event name <span className="text-destructive">*</span>
                </label>
                <input
                  id="event-title"
                  required
                  minLength={2}
                  maxLength={80}
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="30 Minute Meeting"
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="text-xs text-muted-foreground">
                  Use a short, clear name that describes your meeting.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="event-slug" className="flex items-center gap-2 text-sm font-medium">
                  <Link2 className="size-4 text-muted-foreground" />
                  Booking URL
                </label>

                <div className="flex min-h-10 overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
                  <span className="flex shrink-0 items-center border-r bg-muted/50 px-3 text-xs text-muted-foreground">
                    /username/
                  </span>
                  <input
                    id="event-slug"
                    required
                    maxLength={80}
                    value={slug}
                    onChange={(e) =>
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "")
                      )
                    }
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
                    placeholder="30-minute-meeting"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  This unique URL is where invitees will book your event.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="event-description"
                  className="flex items-center gap-2 text-sm font-medium"
                >
                  <AlignLeft className="size-4 text-muted-foreground" />
                  Description
                </label>
                <textarea
                  id="event-description"
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell people what this meeting is about..."
                  rows={4}
                  className="w-full resize-y rounded-md border bg-background px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Optional information for your invitees.</span>
                  <span>{description.length}/500</span>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <div className="flex items-center gap-3 border-b pb-4">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Clock className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Duration</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Choose how long each booking should last.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {durations.map((minutes) => {
                  const selected = duration === minutes;

                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setDuration(minutes)}
                      aria-pressed={selected}
                      className={`relative flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition ${
                        selected
                          ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                          : "bg-background text-muted-foreground hover:border-foreground/30 hover:bg-muted/40 hover:text-foreground"
                      }`}
                    >
                      {selected && <Check className="size-4" />}
                      {minutes} min
                    </button>
                  );
                })}
              </div>
            </section>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                {error}
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse justify-between gap-3 border-t bg-muted/20 p-4 sm:flex-row sm:items-center md:px-7">
            <p className="text-xs text-muted-foreground">
              You can configure availability and advanced settings next.
            </p>

            <div className="flex items-center justify-end gap-2">
              <Link
                href="/event-types"
                className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-4 text-sm font-medium transition hover:bg-muted"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ArrowRight className="size-4" />
                )}
                {isPending ? "Creating..." : "Create event"}
              </button>
            </div>
          </div>
        </form>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Live preview</h3>
              <span className="rounded-md bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground">
                PREVIEW
              </span>
            </div>

            <p className="mt-1 text-xs text-muted-foreground">
              This is how your event details will appear.
            </p>

            <div className="mt-4 rounded-xl border bg-background p-4">
              <div className="flex size-10 items-center justify-center rounded-lg border bg-muted/40">
                <Video className="size-5 text-muted-foreground" />
              </div>

              <h4 className="mt-4 break-words text-base font-semibold">
                {title || "Your event name"}
              </h4>

              <p className="mt-2 min-h-10 break-words text-xs leading-5 text-muted-foreground">
                {description || "Your event description will appear here."}
              </p>

              <div className="mt-4 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                <Clock className="size-4" />
                {duration} minutes
              </div>
            </div>

            <div className="mt-3 rounded-lg bg-muted/40 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                BOOKING URL
              </p>
              <p className="mt-1 break-all text-xs font-medium">
                /username/{slug || "your-event"}
              </p>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <h3 className="text-sm font-semibold">Next steps</h3>
            <ul className="mt-4 space-y-4">
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  1
                </span>
                <div>
                  <p className="text-xs font-medium">Create your event</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Save your event name and duration.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  2
                </span>
                <div>
                  <p className="text-xs font-medium">Set your availability</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Choose when people can book you.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  3
                </span>
                <div>
                  <p className="text-xs font-medium">Share your link</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Let invitees schedule a meeting.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs leading-5 text-muted-foreground">
            <CalendarDays className="mt-0.5 size-4 shrink-0" />
            Your event will use your configured scheduling availability.
          </div>
        </aside>
      </div>
    </div>
  );
}
