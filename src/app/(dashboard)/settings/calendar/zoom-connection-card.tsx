"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Zoom OAuth requires a full-page redirect. */

import { useState } from "react";
import { Video, Unplug, Loader2 } from "lucide-react";
import { disconnectZoom } from "./actions";

type Props = {
  connection: {
    email: string;
    createdAt: Date;
  } | null;
};

export default function ZoomConnectionCard({ connection }: Props) {
  const [disconnecting, setDisconnecting] = useState(false);
  const [message, setMessage] = useState("");

  async function handleDisconnect() {
    if (!window.confirm("Are you sure you want to disconnect Zoom?")) return;

    setDisconnecting(true);
    setMessage("");

    try {
      const result = await disconnectZoom();

      if (!result.success) {
        setMessage(result.error ?? "Unable to disconnect Zoom.");
        return;
      }

      window.location.reload();
    } catch {
      setMessage("Unable to disconnect Zoom.");
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <section className="rounded-xl border bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/40">
            <Video className="h-5 w-5 text-muted-foreground" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">Zoom Meetings</h3>
              {connection && (
                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Connected
                </span>
              )}
            </div>

            <p className="mt-1 break-all text-sm text-muted-foreground">
              {connection
                ? connection.email
                : "Connect Zoom to create meeting links automatically for bookings."}
            </p>

            {connection && (
              <p className="mt-1 text-xs text-muted-foreground">
                Connected {new Date(connection.createdAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>

        {connection ? (
          <button
            type="button"
            disabled={disconnecting}
            onClick={handleDisconnect}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-destructive/30 px-3 text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
          >
            {disconnecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unplug className="h-4 w-4" />
            )}
            {disconnecting ? "Disconnecting..." : "Disconnect"}
          </button>
        ) : (
          <a
            href="/api/zoom/connect"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Video className="h-4 w-4" />
            Connect Zoom
          </a>
        )}
      </div>

      {message && (
        <p role="status" className="mt-3 text-xs text-destructive">
          {message}
        </p>
      )}
    </section>
  );
}
