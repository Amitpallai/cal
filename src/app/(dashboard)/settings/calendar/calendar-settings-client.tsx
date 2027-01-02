
"use client";

import { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  Unplug,
  Globe2,
  ShieldCheck,
  Loader2,
  Clock,
  ChevronDown,
} from "lucide-react";

import {
  disconnectGoogleCalendar,
  setGoogleCalendarSync,
} from "./actions";

import {
  getGoogleCalendars,
  selectGoogleCalendar,
} from "./calendar-list-actions";

type CalendarConnection = {
  id: string;
  provider: string;
  email: string;
  calendarId: string;
  syncEnabled: boolean;
  syncStatus: string;
  lastSyncAttemptAt: Date | null;
  lastSuccessfulSyncAt: Date | null;
  lastSyncError: string | null;
  createdAt: Date;
};

type CalendarOption = {
  id: string;
  name: string;
  primary: boolean;
  accessRole: string;
};

type Props = {
  connections: CalendarConnection[];
};

function formatDate(date: Date | null) {
  if (!date) return "Never";

  return new Date(date).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getHealth(connection: CalendarConnection) {
  if (!connection.syncEnabled) return "DISABLED";
  if (connection.syncStatus === "ERROR") return "ERROR";
  if (connection.syncStatus === "HEALTHY") return "HEALTHY";
  return "UNKNOWN";
}

export default function CalendarSettingsClient({
  connections: initialConnections,
}: Props) {
  const [connections, setConnections] = useState(initialConnections);

  const [calendarOptions, setCalendarOptions] = useState<
    Record<string, CalendarOption[]>
  >({});

  const [selectedCalendars, setSelectedCalendars] = useState<
    Record<string, string>
  >({});

  const [loadingCalendars, setLoadingCalendars] = useState<
    Record<string, boolean>
  >({});

  const [savingCalendars, setSavingCalendars] = useState<
    Record<string, boolean>
  >({});

  const [updatingSync, setUpdatingSync] = useState<
    Record<string, boolean>
  >({});

  const [disconnecting, setDisconnecting] = useState<
    Record<string, boolean>
  >({});

  const [messages, setMessages] = useState<Record<string, string>>({});

  function setMessage(id: string, message: string) {
    setMessages((previous) => ({
      ...previous,
      [id]: message,
    }));
  }

  async function loadCalendars(connectionId: string) {
    setLoadingCalendars((previous) => ({
      ...previous,
      [connectionId]: true,
    }));

    setMessage(connectionId, "");

    try {
      const result = await getGoogleCalendars(connectionId);

      if (!result.success) {
        setMessage(connectionId, result.error);
        return;
      }

      setCalendarOptions((previous) => ({
        ...previous,
        [connectionId]: result.calendars,
      }));

      setSelectedCalendars((previous) => ({
        ...previous,
        [connectionId]: result.selectedCalendarId,
      }));

      setMessage(connectionId, "Calendars loaded successfully.");
    } catch {
      setMessage(connectionId, "Unable to load calendars.");
    } finally {
      setLoadingCalendars((previous) => ({
        ...previous,
        [connectionId]: false,
      }));
    }
  }

  async function saveCalendar(connectionId: string) {
    const calendarId = selectedCalendars[connectionId];

    if (!calendarId) {
      setMessage(connectionId, "Please select a calendar.");
      return;
    }

    setSavingCalendars((previous) => ({
      ...previous,
      [connectionId]: true,
    }));

    setMessage(connectionId, "");

    try {
      const result = await selectGoogleCalendar(
        connectionId,
        calendarId,
      );

      if (!result.success) {
        setMessage(connectionId, result.error);
        return;
      }

      setConnections((previous) =>
        previous.map((connection) =>
          connection.id === connectionId
            ? { ...connection, calendarId }
            : connection,
        ),
      );

      setMessage(connectionId, "Calendar selection saved.");
    } catch {
      setMessage(connectionId, "Unable to save calendar selection.");
    } finally {
      setSavingCalendars((previous) => ({
        ...previous,
        [connectionId]: false,
      }));
    }
  }

  async function toggleSync(connectionId: string, enabled: boolean) {
    setUpdatingSync((previous) => ({
      ...previous,
      [connectionId]: true,
    }));

    setMessage(connectionId, "");

    try {
      const result = await setGoogleCalendarSync(
        connectionId,
        enabled,
      );

      if (!result.success) {
        setMessage(
          connectionId,
          result.error ?? "Unable to update calendar settings.",
        );
        return;
      }

      setConnections((previous) =>
        previous.map((connection) =>
          connection.id === connectionId
            ? { ...connection, syncEnabled: enabled }
            : connection,
        ),
      );

      setMessage(
        connectionId,
        enabled
          ? "Calendar conflict checking enabled."
          : "Calendar conflict checking disabled.",
      );
    } catch {
      setMessage(connectionId, "Unable to update calendar settings.");
    } finally {
      setUpdatingSync((previous) => ({
        ...previous,
        [connectionId]: false,
      }));
    }
  }

  async function disconnect(connectionId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to disconnect this Google Calendar?",
    );

    if (!confirmed) return;

    setDisconnecting((previous) => ({
      ...previous,
      [connectionId]: true,
    }));

    setMessage(connectionId, "");

    try {
      const result = await disconnectGoogleCalendar(connectionId);

      if (!result.success) {
        setMessage(
          connectionId,
          result.error ?? "Unable to disconnect this calendar.",
        );
        return;
      }

      setConnections((previous) =>
        previous.filter(
          (connection) => connection.id !== connectionId,
        ),
      );

      setMessage(connectionId, "Calendar disconnected.");
    } catch {
      setMessage(connectionId, "Unable to disconnect this calendar.");
    } finally {
      setDisconnecting((previous) => ({
        ...previous,
        [connectionId]: false,
      }));
    }
  }

  const enabledCount = connections.filter(
    (connection) => connection.syncEnabled,
  ).length;

  const healthyCount = connections.filter(
    (connection) => getHealth(connection) === "HEALTHY",
  ).length;

  const errorCount = connections.filter(
    (connection) => getHealth(connection) === "ERROR",
  ).length;

  if (connections.length === 0) {
    return (
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border bg-muted">
            <CalendarDays className="h-7 w-7 text-muted-foreground" />
          </div>

          <h2 className="mt-5 text-base font-semibold">
            No calendars connected
          </h2>

          <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
            Connect your Google Calendar to check busy times and
            prevent double bookings automatically.
          </p>

          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/api/calendar/google/connect"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <CalendarDays className="h-4 w-4" />
            Connect Google Calendar
          </a>

          <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure connection through Google OAuth
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            <span className="text-xs font-medium">
              Connected calendars
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {connections.length}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-xs font-medium">
              Conflict checking
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {enabledCount}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            <span className="text-xs font-medium">
              Healthy connections
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {healthyCount}
          </p>
          {errorCount > 0 && (
            <p className="mt-1 text-xs text-destructive">
              {errorCount} connection(s) need attention
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {connections.map((connection) => {
          const calendars = calendarOptions[connection.id] ?? [];

          const selectedCalendar =
            selectedCalendars[connection.id] ??
            connection.calendarId;

          const isLoading = loadingCalendars[connection.id];
          const isSaving = savingCalendars[connection.id];
          const isUpdating = updatingSync[connection.id];
          const isDisconnecting = disconnecting[connection.id];

          const health = getHealth(connection);

          return (
            <section
              key={connection.id}
              className="overflow-hidden rounded-xl border bg-card"
            >
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/40">
                    <CalendarDays className="h-5 w-5 text-muted-foreground" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">
                        Google Calendar
                      </h3>

                      {health === "HEALTHY" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Healthy
                        </span>
                      )}

                      {health === "ERROR" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/20 bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                          <AlertCircle className="h-3 w-3" />
                          Error
                        </span>
                      )}

                      {health === "UNKNOWN" && (
                        <span className="rounded-full border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                          Not tested
                        </span>
                      )}

                      {health === "DISABLED" && (
                        <span className="rounded-full border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                          Disabled
                        </span>
                      )}
                    </div>

                    <p className="mt-1 break-all text-sm text-muted-foreground">
                      {connection.email}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Connected{" "}
                        {new Date(connection.createdAt).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Globe2 className="h-3 w-3" />
                        Calendar: {connection.calendarId}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isDisconnecting}
                  onClick={() => disconnect(connection.id)}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border border-destructive/30 px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                >
                  {isDisconnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unplug className="h-4 w-4" />
                  )}
                  {isDisconnecting ? "Disconnecting..." : "Disconnect"}
                </button>
              </div>

              <div className="border-t bg-muted/20 p-5">
                <h4 className="text-sm font-medium">
                  Synchronization health
                </h4>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground">
                      Last successful synchronization
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {formatDate(connection.lastSuccessfulSyncAt)}
                    </p>
                  </div>

                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground">
                      Last synchronization attempt
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {formatDate(connection.lastSyncAttemptAt)}
                    </p>
                  </div>
                </div>

                {health === "ERROR" && connection.lastSyncError && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                    <p className="text-xs leading-5 text-destructive">
                      {connection.lastSyncError}
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t">
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    </div>

                    <div>
                      <h4 className="text-sm font-medium">
                        Check calendar conflicts
                      </h4>
                      <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
                        Check this calendar for busy periods before
                        allowing someone to book a meeting.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      toggleSync(connection.id, !connection.syncEnabled)
                    }
                    aria-pressed={connection.syncEnabled}
                    className={`inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      connection.syncEnabled
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground hover:bg-muted/70"
                    }`}
                  >
                    {isUpdating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          connection.syncEnabled
                            ? "bg-emerald-500"
                            : "bg-muted-foreground"
                        }`}
                      />
                    )}
                    {isUpdating
                      ? "Updating..."
                      : connection.syncEnabled
                        ? "Enabled"
                        : "Disabled"}
                  </button>
                </div>
              </div>

              <div className="border-t p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h4 className="text-sm font-medium">
                      Availability calendar
                    </h4>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Choose which Google Calendar is used for conflict checking.
                    </p>
                  </div>

                  {calendars.length === 0 && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => loadCalendars(connection.id)}
                      className="inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      {isLoading ? "Loading..." : "Load calendars"}
                    </button>
                  )}
                </div>

                {calendars.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <div className="relative">
                      <select
                        value={selectedCalendar}
                        onChange={(event) =>
                          setSelectedCalendars((previous) => ({
                            ...previous,
                            [connection.id]: event.target.value,
                          }))
                        }
                        className="h-10 w-full appearance-none rounded-md border bg-background px-3 pr-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                      >
                        {calendars.map((calendar) => (
                          <option key={calendar.id} value={calendar.id}>
                            {calendar.name}
                            {calendar.primary ? " (Primary)" : ""}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={
                          isSaving ||
                          selectedCalendar === connection.calendarId
                        }
                        onClick={() => saveCalendar(connection.id)}
                        className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        {isSaving ? "Saving..." : "Save calendar"}
                      </button>

                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => loadCalendars(connection.id)}
                        className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                        Refresh list
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {messages[connection.id] && (
                <div className="border-t px-5 py-3">
                  <p
                    role="status"
                    className="flex items-start gap-2 text-xs text-muted-foreground"
                  >
                    {messages[connection.id].toLowerCase().includes("unable") ||
                    messages[connection.id].toLowerCase().includes("error") ||
                    messages[connection.id].toLowerCase().includes("please") ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                    {messages[connection.id]}
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
