"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Users,
  ShieldCheck,
  Mail,
  Clock,
  X,
  Copy,
  Check,
  Loader2,
  Plus,
  Ban,
  AlertCircle,
  UserMinus,
  ClipboardList,
} from "lucide-react";

import {
  createTeamInvitation,
  revokeTeamInvitation,
  updateTeamMemberRole,
  removeTeamMember,
} from "../actions";

type TeamDetails = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  owner: {
    name: string | null;
    email: string;
  };
  members: {
    id: string;
    role: string;
    joinedAt: Date;
    user: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    };
  }[];
  invitations: {
    id: string;
    email: string;
    role: string;
    status: string;
    expiresAt: Date;
    createdAt: Date;
  }[];
};

type Props = {
  team: TeamDetails;
  currentUserRole: string;
};

type InvitationRole = "ADMIN" | "MANAGER" | "MEMBER";
type MemberRole = "ADMIN" | "MANAGER" | "MEMBER";

function formatRole(role: string) {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

function initials(name: string | null, email: string) {
  const value = name?.trim() || email;

  return value
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function TeamDetailsClient({
  team,
  currentUserRole,
}: Props) {
  const router = useRouter();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitationRole>("MEMBER");
  const [error, setError] = useState("");
  const [invitationLink, setInvitationLink] = useState("");
  const [copied, setCopied] = useState(false);

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState("");

  const [memberActionError, setMemberActionError] = useState("");
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(
    null,
  );
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(
    null,
  );

  const [isPending, startTransition] = useTransition();

  const canManage = ["OWNER", "ADMIN", "MANAGER"].includes(
    currentUserRole,
  );

  const canManageMembers =
    currentUserRole === "OWNER" || currentUserRole === "ADMIN";

  const canInviteElevatedRoles =
    currentUserRole === "OWNER" || currentUserRole === "ADMIN";

  function closeInviteDialog() {
    setInviteOpen(false);
    setEmail("");
    setRole("MEMBER");
    setError("");
    setInvitationLink("");
    setCopied(false);
  }

  function handleCreateInvitation(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setInvitationLink("");
    setCopied(false);

    startTransition(async () => {
      const result = await createTeamInvitation({
        teamId: team.id,
        email,
        role,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setInvitationLink(
        `${window.location.origin}${result.invitationUrl}`,
      );

      setEmail("");
      router.refresh();
    });
  }

  async function handleCopyLink() {
    if (!invitationLink) return;

    try {
      await navigator.clipboard.writeText(invitationLink);
      setCopied(true);
    } catch {
      setError(
        "Could not copy automatically. Select and copy the invitation link manually.",
      );
    }
  }

  function handleRevoke(
    invitationId: string,
    invitationEmail: string,
  ) {
    const confirmed = window.confirm(
      `Revoke the invitation sent to ${invitationEmail}? This link will stop working.`,
    );

    if (!confirmed) return;

    setRevokeError("");
    setRevokingId(invitationId);

    startTransition(async () => {
      const result = await revokeTeamInvitation({
        teamId: team.id,
        invitationId,
      });

      setRevokingId(null);

      if (!result.success) {
        setRevokeError(result.error);
        return;
      }

      router.refresh();
    });
  }

  function handleRoleChange(
    memberId: string,
    memberName: string,
    newRole: MemberRole,
  ) {
    const confirmed = window.confirm(
      `Change ${memberName}'s role to ${formatRole(newRole)}?`,
    );

    if (!confirmed) return;

    setMemberActionError("");
    setUpdatingMemberId(memberId);

    startTransition(async () => {
      const result = await updateTeamMemberRole({
        teamId: team.id,
        memberId,
        role: newRole,
      });

      setUpdatingMemberId(null);

      if (!result.success) {
        setMemberActionError(result.error);
        return;
      }

      router.refresh();
    });
  }

  function handleRemoveMember(
    memberId: string,
    memberName: string,
  ) {
    const confirmed = window.confirm(
      `Remove ${memberName} from ${team.name}? They will lose access to this team.`,
    );

    if (!confirmed) return;

    setMemberActionError("");
    setRemovingMemberId(memberId);

    startTransition(async () => {
      const result = await removeTeamMember({
        teamId: team.id,
        memberId,
      });

      setRemovingMemberId(null);

      if (!result.success) {
        setMemberActionError(result.error);
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 p-4 md:p-8">
      <Link
        href="/teams"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to teams
      </Link>

      <section className="rounded-2xl border bg-card p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted">
              <Building2 className="h-7 w-7 text-muted-foreground" />
            </div>

            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">
                {team.name}
              </h1>

              <p className="mt-1 text-sm text-muted-foreground">
                {team.description || "No description added."}
              </p>

              <p className="mt-2 text-xs text-muted-foreground">
                Workspace / {team.slug}
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />
            {formatRole(currentUserRole)}
          </span>
        </div>

        {canManageMembers && (
          <div className="mt-5 flex justify-end">
            <Link
              href={`/teams/${team.id}/audit`}
              className="inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition hover:bg-muted"
            >
              <ClipboardList className="h-4 w-4" />
              View audit log
            </Link>
          </div>
        )}

        <div className="mt-6 grid gap-3 border-t pt-5 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/50 p-4">
            <Users className="h-4 w-4 text-muted-foreground" />
            <p className="mt-2 text-2xl font-semibold">
              {team.members.length}
            </p>
            <p className="text-xs text-muted-foreground">
              Active members
            </p>
          </div>

          <div className="rounded-xl bg-muted/50 p-4">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <p className="mt-2 text-2xl font-semibold">
              {team.invitations.length}
            </p>
            <p className="text-xs text-muted-foreground">
              Pending invitations
            </p>
          </div>

          <div className="rounded-xl bg-muted/50 p-4">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            <p className="mt-2 truncate text-base font-semibold">
              {team.owner.name || team.owner.email}
            </p>
            <p className="text-xs text-muted-foreground">
              Team owner
            </p>
          </div>
        </div>
           </section>

      {canManage && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold">Team booking events</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Create round-robin and collective booking pages for your team.
            </p>
          </div>

          <Link
            href={`/teams/${team.id}/events`}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Manage team events →
          </Link>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold">Team members</h2>
            <p className="text-sm text-muted-foreground">
              People who have access to this workspace.
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setInviteOpen(true);
                setError("");
                setInvitationLink("");
              }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Invite members
            </button>
          )}
        </div>

        {memberActionError && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {memberActionError}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border bg-card">
          {team.members.map((member) => {
            const isOwner = member.role === "OWNER";
            const isCurrentUser =
              team.members.some(
                (item) =>
                  item.user.id === member.user.id &&
                  item.user.email === member.user.email,
              ) && false;

            const memberName =
              member.user.name || member.user.email;

            const isAdminTarget = member.role === "ADMIN";

            const canEditThisMember =
              canManageMembers &&
              !isOwner &&
              (currentUserRole === "OWNER" || !isAdminTarget);

            const isMemberBusy =
              updatingMemberId === member.id ||
              removingMemberId === member.id;

            return (
              <div
                key={member.id}
                className="flex flex-col gap-3 border-b p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {member.user.image ? (
                    <img
                      src={member.user.image}
                      alt=""
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                      {initials(
                        member.user.name,
                        member.user.email,
                      )}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {memberName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.user.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  {isOwner ? (
                    <>
                      <span className="rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        Owner
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Team owner
                      </span>
                    </>
                  ) : (
                    <>
                      {canEditThisMember ? (
                        <select
                          aria-label={`Change ${memberName}'s role`}
                          value={member.role}
                          disabled={isPending || isMemberBusy}
                          onChange={(event) =>
                            handleRoleChange(
                              member.id,
                              memberName,
                              event.target.value as MemberRole,
                            )
                          }
                          className="h-9 rounded-lg border bg-background px-3 text-xs font-medium outline-none focus:border-primary disabled:opacity-50"
                        >
                          {currentUserRole === "OWNER" && (
                            <option value="ADMIN">Admin</option>
                          )}
                          <option value="MANAGER">Manager</option>
                          <option value="MEMBER">Member</option>
                        </select>
                      ) : (
                        <span className="rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          {formatRole(member.role)}
                        </span>
                      )}

                      {canEditThisMember && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveMember(
                              member.id,
                              memberName,
                            )
                          }
                          disabled={isPending || isMemberBusy}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-destructive/30 px-3 text-xs font-medium text-destructive transition hover:bg-destructive/5 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {removingMemberId === member.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UserMinus className="h-3.5 w-3.5" />
                          )}
                          {removingMemberId === member.id
                            ? "Removing..."
                            : "Remove"}
                        </button>
                      )}

                      <span className="text-xs text-muted-foreground">
                        Joined{" "}
                        {new Date(
                          member.joinedAt,
                        ).toLocaleDateString("en-GB")}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">
            Pending invitations
          </h2>
          <p className="text-sm text-muted-foreground">
            Invitations waiting to be accepted.
          </p>
        </div>

        {revokeError && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {revokeError}
          </div>
        )}

        <div className="rounded-xl border bg-card">
          {team.invitations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Mail className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">
                No pending invitations
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                New invitations will appear here.
              </p>
            </div>
          ) : (
            team.invitations.map((invitation) => (
              <div
                key={invitation.id}
                className="flex flex-col gap-3 border-b p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {invitation.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatRole(invitation.role)}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      Expires{" "}
                      {new Date(
                        invitation.expiresAt,
                      ).toLocaleDateString("en-GB")}
                    </span>
                  </div>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() =>
                      handleRevoke(
                        invitation.id,
                        invitation.email,
                      )
                    }
                    disabled={isPending}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-destructive/30 px-3 text-xs font-medium text-destructive transition hover:bg-destructive/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {revokingId === invitation.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Ban className="h-3.5 w-3.5" />
                    )}
                    {revokingId === invitation.id
                      ? "Revoking..."
                      : "Revoke"}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isPending
            ) {
              closeInviteDialog();
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Invite team member
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create an invitation link for {team.name}.
                </p>
              </div>

              <button
                type="button"
                onClick={closeInviteDialog}
                disabled={isPending}
                className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!invitationLink ? (
              <form
                onSubmit={handleCreateInvitation}
                className="mt-6 space-y-4"
              >
                <div className="space-y-2">
                  <label
                    htmlFor="invite-email"
                    className="text-sm font-medium"
                  >
                    Email address
                  </label>

                  <input
                    id="invite-email"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    placeholder="colleague@example.com"
                    className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="invite-role"
                    className="text-sm font-medium"
                  >
                    Team role
                  </label>

                  <select
                    id="invite-role"
                    value={role}
                    onChange={(event) =>
                      setRole(
                        event.target.value as InvitationRole,
                      )
                    }
                    className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    {canInviteElevatedRoles && (
                      <>
                        <option value="ADMIN">Admin</option>
                        <option value="MANAGER">Manager</option>
                      </>
                    )}
                    <option value="MEMBER">Member</option>
                  </select>

                  <p className="text-xs text-muted-foreground">
                    {role === "ADMIN"
                      ? "Admins can manage team members and invitations."
                      : role === "MANAGER"
                        ? "Managers can invite regular members."
                        : "Members can access the team workspace."}
                  </p>
                </div>

                {error && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeInviteDialog}
                    disabled={isPending}
                    className="h-10 rounded-lg border px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isPending || !email.trim()}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create invitation"
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-400">
                    <Check className="h-4 w-4" />
                    Invitation created
                  </div>

                  <p className="mt-2 text-xs text-muted-foreground">
                    Share this link with the invited person. It expires
                    after seven days.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="invitation-link"
                    className="text-sm font-medium"
                  >
                    Invitation link
                  </label>

                  <input
                    id="invitation-link"
                    readOnly
                    value={invitationLink}
                    onFocus={(event) =>
                      event.target.select()
                    }
                    className="h-11 w-full rounded-lg border bg-muted/50 px-3 text-xs outline-none"
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive">
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy invitation link
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={closeInviteDialog}
                    className="h-10 rounded-lg border px-4 text-sm font-medium transition hover:bg-muted"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}