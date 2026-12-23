
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  cancelBooking,
  confirmBooking,
  rejectBooking,
} from "../actions";
import {
  CheckCircle2,
  XCircle,
  Ban,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

type Props = {
  bookingId: string;
  status: string;
};

type ActionType = "confirm" | "reject" | "cancel";

export default function BookingActions({ bookingId, status }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function runAction(action: ActionType) {
    const messages: Record<ActionType, string> = {
      confirm: "Are you sure you want to confirm this booking?",
      reject:
        "Are you sure you want to reject this booking? This action cannot be undone.",
      cancel:
        "Are you sure you want to cancel this booking? This action cannot be undone.",
    };

    if (!window.confirm(messages[action])) return;

    setError("");
    setSuccess("");

    startTransition(async () => {
      try {
        const result =
          action === "confirm"
            ? await confirmBooking(bookingId)
            : action === "reject"
              ? await rejectBooking(bookingId)
              : await cancelBooking(bookingId);

        if (!result.success) {
          setError(result.error);
          return;
        }

        const successMessages: Record<ActionType, string> = {
          confirm: "Booking confirmed successfully.",
          reject: "Booking rejected successfully.",
          cancel: "Booking cancelled successfully.",
        };

        setSuccess(successMessages[action]);
        router.refresh();
      } catch (err) {
        console.error("Booking action failed:", err);
        setError("Something went wrong. Please try again.");
      }
    });
  }

  const hasActions =
    status === "PENDING" || status === "CONFIRMED";

  if (!hasActions) return null;

  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start gap-3 border-b p-5 sm:p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
          <ShieldCheck className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">
            Manage booking
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {status === "PENDING"
              ? "Review this request and choose how to proceed."
              : "Manage or cancel this confirmed appointment."}
          </p>
        </div>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {status === "PENDING" && (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => runAction("confirm")}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Confirm booking
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => runAction("reject")}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/40"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Reject booking
              </button>
            </>
          )}

          <button
            type="button"
            disabled={isPending}
            onClick={() => runAction("cancel")}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:border-red-900 dark:hover:bg-red-950/40"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Ban className="h-4 w-4" />
            )}
            Cancel booking
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-400"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{success}</p>
          </div>
        )}
      </div>
    </section>
  );
}
