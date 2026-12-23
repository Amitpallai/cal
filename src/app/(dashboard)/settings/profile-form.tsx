"use client";

import { useState, useTransition } from "react";
import type { FormEvent } from "react";
import {
  UserRound,
  Globe2,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Link2,
  Clock,
} from "lucide-react";

import { updateProfileSettings } from "./actions";

const timezones = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Kathmandu",
  "Asia/Bangkok",
  "Asia/Colombo",
  "Asia/Jakarta",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Seoul",
  "Asia/Karachi",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "Europe/Madrid",
  "Europe/Amsterdam",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Vancouver",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
  "UTC",
];

type Props = {
  name: string;
  email: string;
  image: string | null;
  initialUsername: string;
  initialTimezone: string;
};

const inputClass =
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

export default function ProfileForm({
  name,
  email,
  image,
  initialUsername,
  initialTimezone,
}: Props) {
  const [username, setUsername] = useState(initialUsername);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isPending, startTransition] = useTransition();

  const normalizedUsername = username.trim().toLowerCase();

  const hasChanges =
    normalizedUsername !== initialUsername ||
    timezone !== initialTimezone;

  const validUsername =
    /^[a-z0-9_-]{3,30}$/.test(normalizedUsername);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!validUsername) {
      setError(
        "Username must be 3–30 characters and contain only lowercase letters, numbers, hyphens or underscores."
      );
      return;
    }

    startTransition(async () => {
      try {
        const result = await updateProfileSettings(
          normalizedUsername,
          timezone
        );

        if (!result.success) {
          setError(result.error || "Unable to save profile settings.");
          return;
        }

        setUsername(normalizedUsername);
        setSuccess("Your profile settings have been saved.");
      } catch {
        setError("Something went wrong while saving your profile.");
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Account information */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b px-5 py-4">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">
              Account information
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Your account identity and contact information.
          </p>
        </div>

        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          {image ? (
            <img
              src={image}
              alt="Profile"
              className="h-14 w-14 shrink-0 rounded-full border object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border bg-muted text-lg font-semibold">
              {(name || email).charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {name || "Your account"}
            </p>
            <p className="mt-1 break-all text-sm text-muted-foreground">
              {email}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 self-start rounded-full border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground sm:self-center">
            <ShieldCheck className="h-3.5 w-3.5" />
            Managed by Clerk
          </div>
        </div>
      </section>

      {/* Editable profile */}
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-xl border bg-card"
      >
        <div className="border-b px-5 py-4">
          <h2 className="text-sm font-semibold">
            Public profile
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure how people find and book meetings with you.
          </p>
        </div>

        <div className="space-y-7 p-5">
          {/* Username */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="username"
                className="text-sm font-medium"
              >
                Username
              </label>
              <p className="mt-1 text-xs text-muted-foreground">
                Your unique public booking page address.
              </p>
            </div>

            <div className="flex h-11 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
              <span className="flex items-center border-r bg-muted px-3 text-sm text-muted-foreground">
                /
              </span>

              <input
                id="username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError("");
                  setSuccess("");
                }}
                minLength={3}
                maxLength={30}
                required
                autoComplete="username"
                aria-invalid={username.length > 0 && !validUsername}
                className="min-w-0 flex-1 bg-background px-3 text-sm outline-none"
                placeholder="your-username"
              />
            </div>

            {username.length > 0 && !validUsername && (
              <p className="text-xs text-destructive">
                Use 3–30 lowercase letters, numbers, hyphens or underscores.
              </p>
            )}

            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Link2 className="h-3.5 w-3.5" />
                Public booking URL preview
              </div>

              <p className="mt-2 break-all text-sm font-medium">
                /{normalizedUsername || "your-username"}
              </p>
            </div>
          </div>

          <div className="border-t" />

          {/* Timezone */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="timezone"
                className="flex items-center gap-2 text-sm font-medium"
              >
                <Globe2 className="h-4 w-4 text-muted-foreground" />
                Timezone
              </label>

              <p className="mt-1 text-xs text-muted-foreground">
                Used to calculate your availability and display meeting times.
              </p>
            </div>

            <select
              id="timezone"
              value={timezone}
              onChange={(event) => {
                setTimezone(event.target.value);
                setError("");
                setSuccess("");
              }}
              required
              className={inputClass}
            >
              {!timezones.includes(timezone) && (
                <option value={timezone}>{timezone}</option>
              )}

              {timezones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll("_", " ")}
                </option>
              ))}
            </select>

            <div className="flex items-start gap-2 rounded-lg bg-muted/30 p-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Make sure this matches your local timezone so visitors
                see accurate available meeting times.
              </p>
            </div>
          </div>
        </div>

        {/* Feedback */}
        {error && (
          <div className="mx-5 mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="mx-5 mb-4 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            {success}
          </div>
        )}

        {/* Save */}
        <div className="flex flex-col gap-3 border-t bg-muted/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {hasChanges ? "You have unsaved changes." : "Your profile is up to date."}
          </p>

          <button
            type="submit"
            disabled={isPending || !hasChanges || !validUsername}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}