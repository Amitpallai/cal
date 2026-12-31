"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  PanelsTopLeft,
  RefreshCw,
} from "lucide-react";

import { getEmbedEventTypes } from "./actions";

type EventTypeItem = {
  id: string;
  title: string;
  slug: string;
};

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted";

export default function EmbedPage() {
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [username, setUsername] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [origin, setOrigin] = useState("");

  const loadEventTypes = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getEmbedEventTypes();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setEventTypes(result.eventTypes);
      setUsername(result.username || "");
      setSelectedId((current) =>
        result.eventTypes.some((item) => item.id === current)
          ? current
          : result.eventTypes[0]?.id || ""
      );
    } catch {
      setError("Could not load your event types.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setOrigin(window.location.origin);
      void loadEventTypes();
    });
  }, [loadEventTypes]);

  const selectedEvent = eventTypes.find((item) => item.id === selectedId);

  const bookingUrl = useMemo(() => {
    if (!origin || !username || !selectedEvent) return "";

    return `${origin}/${encodeURIComponent(username)}/${encodeURIComponent(selectedEvent.slug)}?embed=1`;
  }, [origin, username, selectedEvent]);

  const iframeCode = useMemo(() => {
    if (!bookingUrl || !selectedEvent) return "";

    return `<iframe
  src="${bookingUrl}"
  title="Book ${selectedEvent.title.replace(/["<>]/g, "")}"
  width="100%"
  height="850"
  frameborder="0"
  loading="lazy"
  style="border: 0; border-radius: 12px; max-width: 100%;"
></iframe>`;
  }, [bookingUrl, selectedEvent]);

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setError("");
      setMessage(`${label} copied to clipboard.`);
    } catch {
      setMessage("");
      setError("Clipboard access failed. Please select and copy the text manually.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 p-5 md:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <PanelsTopLeft className="h-4 w-4" />
            Developer
            <span>/</span>
            <span className="text-foreground">Embeds</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Booking page embeds
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Add your booking calendar to any website using an iframe.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadEventTypes()}
          disabled={loading}
          className={buttonClass}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm"
        >
          <Check className="h-4 w-4 text-green-600" />
          {message}
        </div>
      )}

      <section className="rounded-xl border bg-card p-5 md:p-6">
        <div className="mb-5">
          <h2 className="font-semibold">Choose an event type</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Select the booking page you want to embed.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading event types...
          </div>
        ) : eventTypes.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <Code2 className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">No active event types found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create and activate an event type before generating its embed.
            </p>
          </div>
        ) : (
          <>
            <label
              htmlFor="embed-event"
              className="mb-2 block text-sm font-medium"
            >
              Event type
            </label>

            <select
              id="embed-event"
              value={selectedId}
              onChange={(event) => {
                setSelectedId(event.target.value);
                setMessage("");
                setError("");
              }}
              className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring sm:max-w-md"
            >
              {eventTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>

            {selectedEvent && (
              <div className="mt-7 space-y-6">
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-medium">
                      Public embed URL
                    </label>
                    <a
                      href={bookingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                    >
                      Preview booking page
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      readOnly
                      value={bookingUrl}
                      className="min-w-0 flex-1 rounded-lg border bg-muted/30 px-3 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => void copyText(bookingUrl, "Booking URL")}
                      className={buttonClass}
                    >
                      <Copy className="h-4 w-4" />
                      Copy URL
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-medium">
                      HTML iframe code
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyText(iframeCode, "Embed code")}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      <Copy className="h-4 w-4" />
                      Copy embed code
                    </button>
                  </div>

                  <pre className="overflow-x-auto rounded-lg border bg-muted/30 p-4 text-xs leading-6">
                    <code>{iframeCode}</code>
                  </pre>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-xl border p-5 md:p-6">
        <h2 className="font-semibold">How to embed</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
          <li>Select an active event type above.</li>
          <li>Copy the generated iframe code.</li>
          <li>Paste it into your website&apos;s HTML where you want the booking calendar.</li>
          <li>Adjust the iframe height if your website needs more or less space.</li>
        </ol>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          The embedded page uses the same availability, booking questions,
          timezone handling, and confirmation flow as your regular public
          booking page.
        </p>
      </section>
    </main>
  );
}
