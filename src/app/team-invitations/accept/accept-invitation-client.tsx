
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SignInButton, useUser } from "@clerk/nextjs";
import {
  CheckCircle2,
  Users,
  ShieldCheck,
  Loader2,
  AlertCircle,
  ArrowRight,
  LogIn,
} from "lucide-react";

import { acceptTeamInvitation } from "@/app/(dashboard)/teams/actions";

type Props = {
  token: string;
};

export default function AcceptInvitationClient({ token }: Props) {
  const router = useRouter();
  const { isLoaded, isSignedIn, user } = useUser();

  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleAccept() {
    setError("");

    startTransition(async () => {
      const result = await acceptTeamInvitation(token);

      if (!result.success) {
        setError(result.error);
        return;
      }

      router.replace(`/teams/${result.teamId}`);
    });
  }

  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border bg-card p-7 shadow-sm">
          <div className="mb-6 flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
              <Users className="h-8 w-8 text-primary" />
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              You&apos;re invited!
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              Someone has invited you to join their scheduling team.
            </p>
          </div>

          <div className="mt-7 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

              <div>
                <p className="text-sm font-medium">
                  Secure team invitation
                </p>

                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Your invitation is protected by a unique link and
                  can only be accepted using the email address it
                  was sent to.
                </p>
              </div>
            </div>
          </div>

          {!token ? (
            <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                <AlertCircle className="h-4 w-4" />
                Invalid invitation link
              </div>

              <p className="mt-2 text-xs text-muted-foreground">
                The invitation token is missing. Please use the
                complete invitation link.
              </p>
            </div>
          ) : !isLoaded ? (
            <div className="mt-7 flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking your account...
            </div>
          ) : !isSignedIn ? (
            <div className="mt-7 space-y-4">
              <p className="text-center text-sm text-muted-foreground">
                Sign in with the email address that received this
                invitation.
              </p>

              <SignInButton mode="modal">
                <button
                  type="button"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
                >
                  <LogIn className="h-4 w-4" />
                  Sign in to continue
                </button>
              </SignInButton>
            </div>
          ) : (
            <div className="mt-7 space-y-4">
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">
                  Signed in as
                </p>

                <p className="mt-1 break-all text-sm font-medium">
                  {email || "No primary email"}
                </p>
              </div>

              <p className="text-xs leading-5 text-muted-foreground">
                By accepting, you agree to join the team using
                the role assigned in your invitation.
              </p>

              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Invitation could not be accepted
                  </div>

                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    {error}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleAccept}
                disabled={isPending}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Accepting invitation...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Accept invitation
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Secure team invitations · Expires after seven days
        </p>
      </div>
    </main>
  );
}
