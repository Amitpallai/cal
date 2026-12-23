"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  createTeamEvent,
  updateTeamEvent,
  deleteTeamEvent,
} from "../../team-event-actions";

type TeamRole = "OWNER" | "ADMIN" | "MANAGER" | "MEMBER";

type Member = {
  id: string;
  name: string | null;
  email: string;
  role: TeamRole;
};

type TeamEvent = {
  id: string;
  schedulingMode: "ROUND_ROBIN" | "COLLECTIVE";
  eventType: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    duration: number;
    isActive: boolean;
    location: string | null;
    meetingProvider: string;
    bookingCount: number;
  };
  members: {
    id: string;
    role: TeamRole;
    name: string | null;
    email: string;
  }[];
};

type Props = {
  teamId: string;
  teamSlug: string;
  teamName: string;
  currentUserRole: TeamRole;
  members: Member[];
  events: TeamEvent[];
};

type FormState = {
  title: string;
  slug: string;
  description: string;
  duration: number;
  schedulingMode: "ROUND_ROBIN" | "COLLECTIVE";
  memberIds: string[];
  isActive: boolean;
};

const emptyForm: FormState = {
  title: "",
  slug: "",
  description: "",
  duration: 30,
  schedulingMode: "ROUND_ROBIN",
  memberIds: [],
  isActive: true,
};

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function TeamEventsClient({
  teamId,
  teamSlug,
  teamName,
  currentUserRole,
  members,
  events,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const canManage = ["OWNER", "ADMIN", "MANAGER"].includes(currentUserRole);

  function updateForm<K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function openCreateForm() {
    setEditingEventId(null);
    setForm({
      ...emptyForm,
      memberIds: members.map((member) => member.id),
    });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(event: TeamEvent) {
    setEditingEventId(event.id);
    setForm({
      title: event.eventType.title,
      slug: event.eventType.slug,
      description: event.eventType.description ?? "",
      duration: event.eventType.duration,
      schedulingMode: event.schedulingMode,
      memberIds: event.members.map((member) => member.id),
      isActive: event.eventType.isActive,
    });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function toggleMember(memberId: string) {
    setForm((current) => ({
      ...current,
      memberIds: current.memberIds.includes(memberId)
        ? current.memberIds.filter((id) => id !== memberId)
        : [...current.memberIds, memberId],
    }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (form.memberIds.length === 0) {
      setError("Select at least one team member.");
      return;
    }

    startTransition(async () => {
      const result = editingEventId
        ? await updateTeamEvent({
            teamId,
            teamEventId: editingEventId,
            title: form.title,
            description: form.description,
            duration: form.duration,
            schedulingMode: form.schedulingMode,
            memberIds: form.memberIds,
            isActive: form.isActive,
          })
        : await createTeamEvent({
            teamId,
            title: form.title,
            slug: form.slug || makeSlug(form.title),
            description: form.description,
            duration: form.duration,
            schedulingMode: form.schedulingMode,
            memberIds: form.memberIds,
          });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setShowForm(false);
      setEditingEventId(null);
      setForm(emptyForm);
      setMessage(
        editingEventId
          ? "Team event updated successfully."
          : "Team event created successfully.",
      );
      router.refresh();
    });
  }

  function handleDelete(event: TeamEvent) {
    const confirmed = window.confirm(
      `Delete "${event.eventType.title}"? This cannot be undone.`,
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    startTransition(async () => {
      const result = await deleteTeamEvent(teamId, event.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setMessage("Team event deleted successfully.");
      router.refresh();
    });
  }

  async function copyLink(slug: string) {
    const url = `${window.location.origin}/team/${teamSlug}/${slug}`;

    try {
      await navigator.clipboard.writeText(url);
      setMessage("Public booking link copied.");
      setError("");
    } catch {
      setError("Could not copy the link. Please copy it from the address manually.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <a
            href={`/teams/${teamId}`}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ← Back to {teamName}
          </a>

          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            Team events
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Create and manage booking events for your team.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateForm}
            className="rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            + Create team event
          </button>
        )}
      </div>

      {message && (
        <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-300">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {showForm && canManage && (
        <section className="rounded-xl border bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">
              {editingEventId ? "Edit team event" : "Create team event"}
            </h2>

            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="event-title">
                  Event title
                </label>
                <input
                  id="event-title"
                  required
                  minLength={2}
                  maxLength={80}
                  value={form.title}
                  onChange={(event) => {
                    const title = event.target.value;
                    setForm((current) => ({
                      ...current,
                      title,
                      slug: editingEventId
                        ? current.slug
                        : makeSlug(title),
                    }));
                  }}
                  placeholder="e.g. Product consultation"
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {!editingEventId && (
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="event-slug">
                    Public URL slug
                  </label>
                  <input
                    id="event-slug"
                    required
                    minLength={2}
                    maxLength={80}
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    value={form.slug}
                    onChange={(event) =>
                      updateForm("slug", makeSlug(event.target.value))
                    }
                    placeholder="product-consultation"
                    className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-xs text-muted-foreground">
                    /team/{teamSlug}/{form.slug || "your-event"}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="event-duration">
                  Duration
                </label>
                <select
                  id="event-duration"
                  value={form.duration}
                  onChange={(event) =>
                    updateForm("duration", Number(event.target.value))
                  }
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                >
                  {[15, 30, 45, 60].map((duration) => (
                    <option key={duration} value={duration}>
                      {duration} minutes
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="scheduling-mode">
                  Scheduling mode
                </label>
                <select
                  id="scheduling-mode"
                  value={form.schedulingMode}
                  onChange={(event) =>
                    updateForm(
                      "schedulingMode",
                      event.target.value as FormState["schedulingMode"],
                    )
                  }
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                >
                  <option value="ROUND_ROBIN">
                    Round Robin — assign one available host
                  </option>
                  <option value="COLLECTIVE">
                    Collective — require all selected hosts
                  </option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="event-description">
                Description
              </label>
              <textarea
                id="event-description"
                maxLength={500}
                rows={3}
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder="Explain what this meeting is about..."
                className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold">Participating members</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Select who can host this event. At least one member is required.
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {members.map((member) => (
                  <label
                    key={member.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={form.memberIds.includes(member.id)}
                      onChange={() => toggleMember(member.id)}
                      className="size-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {member.name || member.email}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {member.email}
                      </span>
                    </span>
                  </label>
                ))}
              </div>

              <p className="text-xs text-muted-foreground">
                {form.memberIds.length} member(s) selected
              </p>
            </div>

            {editingEventId && (
              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) =>
                    updateForm("isActive", event.target.checked)
                  }
                  className="size-4 accent-primary"
                />
                Event is active and available for booking
              </label>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {isPending
                  ? "Saving..."
                  : editingEventId
                    ? "Save changes"
                    : "Create event"}
              </button>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border px-5 py-2.5 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">All team events</h2>
          <span className="text-sm text-muted-foreground">
            {events.length} event(s)
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <h3 className="font-semibold">No team events yet</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Create your first team event to start accepting bookings.
            </p>
            {canManage && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                Create your first event
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.map((event) => (
              <article
                key={event.id}
                className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold">
                      {event.eventType.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      /team/{teamSlug}/{event.eventType.slug}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      event.eventType.isActive
                        ? "bg-green-500/10 text-green-700 dark:text-green-300"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {event.eventType.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                {event.eventType.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {event.eventType.description}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3">
                  <div>
                    <p className="text-lg font-semibold">
                      {event.eventType.duration}
                    </p>
                    <p className="text-xs text-muted-foreground">Minutes</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold">
                      {event.eventType.bookingCount}
                    </p>
                    <p className="text-xs text-muted-foreground">Bookings</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold">
                      {event.members.length}
                    </p>
                    <p className="text-xs text-muted-foreground">Hosts</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {event.schedulingMode === "ROUND_ROBIN"
                      ? "Round Robin"
                      : "Collective"}{" "}
                    scheduling
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {event.members.map((member) => (
                      <span
                        key={member.id}
                        className="rounded-full border px-2.5 py-1 text-xs"
                      >
                        {member.name || member.email}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <button
                    type="button"
                    onClick={() => copyLink(event.eventType.slug)}
                    className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    Copy booking link
                  </button>

                  <a
                    href={`/team/${teamSlug}/${event.eventType.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    Preview
                  </a>

                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditForm(event)}
                        className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted"
                      >
                        Edit
                      </button>

                      {event.eventType.bookingCount === 0 && (
                        <button
                          type="button"
                          onClick={() => handleDelete(event)}
                          disabled={isPending}
                          className="rounded-lg border border-destructive/30 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      )}
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}