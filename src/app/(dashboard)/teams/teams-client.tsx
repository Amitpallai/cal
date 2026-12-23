
"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  Users,
  Plus,
  Search,
  UsersRound,
  ShieldCheck,
  Loader2,
  X,
  Building2,
  ArrowUpRight,
} from "lucide-react";

import { createTeam, getTeams } from "./actions";

type TeamResult = Awaited<ReturnType<typeof getTeams>>;
type Team = Extract<TeamResult, { success: true }>["teams"][number];

export default function TeamsClient() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  async function loadTeams() {
    setLoading(true);
    setError("");

    const result = await getTeams();

    if (result.success) {
      setTeams(result.teams);
    } else {
      setError(result.error);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function load() {
      const result = await getTeams();

      if (!active) return;

      if (result.success) {
        setTeams(result.teams);
      } else {
        setError(result.error);
      }

      setLoading(false);
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      const result = await createTeam({ name, description });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setName("");
      setDescription("");
      setShowCreate(false);
      await loadTeams();
    });
  }

  const filteredTeams = teams.filter((team) => {
    const query = search.toLowerCase();

    return (
      team.name.toLowerCase().includes(query) ||
      team.slug.toLowerCase().includes(query) ||
      (team.description ?? "").toLowerCase().includes(query)
    );
  });

  function roleLabel(role: string) {
    return role.charAt(0) + role.slice(1).toLowerCase();
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Building2 className="h-4 w-4" />
            Workspace
          </div>

          <h1 className="text-3xl font-semibold tracking-tight">
            Teams
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Create teams and organize your scheduling workspace.
          </p>
        </div>

        <button
          onClick={() => {
            setError("");
            setShowCreate(true);
          }}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Create team
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Your teams</p>
            <UsersRound className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="mt-3 text-3xl font-semibold">{teams.length}</p>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total members</p>
            <Users className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="mt-3 text-3xl font-semibold">
            {teams.reduce(
              (total, team) => total + team._count.members,
              0,
            )}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Pending invitations
            </p>
            <ShieldCheck className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="mt-3 text-3xl font-semibold">
            {teams.reduce(
              (total, team) => total + team._count.invitations,
              0,
            )}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold">All teams</h2>
            <p className="text-sm text-muted-foreground">
              Teams you own or belong to.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search teams..."
              className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border py-16 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading teams...
          </div>
        ) : filteredTeams.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
              <UsersRound className="h-7 w-7 text-muted-foreground" />
            </div>

            <h3 className="text-lg font-semibold">
              {search ? "No teams found" : "Create your first team"}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              {search
                ? "Try another search term."
                : "Bring people together and manage team scheduling from one workspace."}
            </p>

            {!search && (
              <button
                onClick={() => setShowCreate(true)}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Create your first team
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredTeams.map((team) => {
              const role = team.members[0]?.role ?? "MEMBER";

              return (
                <Link
                  href={`/teams/${team.id}`}
                  key={team.id}
                  className="group block rounded-xl border bg-card p-5 transition hover:border-primary/40 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted">
                      <Building2 className="h-5 w-5 text-muted-foreground" />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        {roleLabel(role)}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
                    </div>
                  </div>

                  <h3 className="mt-4 text-lg font-semibold">
                    {team.name}
                  </h3>

                  <p className="mt-1 min-h-10 text-sm text-muted-foreground">
                    {team.description || "No team description added."}
                  </p>

                  <div className="mt-5 flex items-center gap-4 border-t pt-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Users className="h-4 w-4" />
                      {team._count.members} members
                    </span>

                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" />
                      {team._count.invitations} invitations
                    </span>
                  </div>

                  <p className="mt-3 truncate text-xs text-muted-foreground">
                    /{team.slug}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Create a team</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Set up a new team workspace.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="team-name" className="text-sm font-medium">
                  Team name
                </label>

                <input
                  id="team-name"
                  required
                  minLength={2}
                  maxLength={60}
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Engineering"
                  className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="team-description"
                  className="text-sm font-medium"
                >
                  Description{" "}
                  <span className="text-muted-foreground">
                    (optional)
                  </span>
                </label>

                <textarea
                  id="team-description"
                  maxLength={300}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What is this team responsible for?"
                  className="w-full resize-none rounded-lg border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  disabled={isPending}
                  className="h-10 rounded-lg border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isPending || name.trim().length < 2}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Create team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
