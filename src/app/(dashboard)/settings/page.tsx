import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  UserRound,
  CalendarDays,
  ChevronRight,
  Settings2,
  ShieldCheck,
  Globe,
} from "lucide-react";

import ProfileForm from "./profile-form";
import ThemeSettings from "./theme-settings";
import { getOrCreateDbUser } from "@/lib/auth";

async function SettingsContent() {
  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 p-5 md:p-8">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Settings2 className="h-4 w-4" />
          <span>Workspace</span>
          <span>/</span>
          <span className="text-foreground">Settings</span>
        </div>

        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your account, public profile and connected services.
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* Settings navigation */}
        <aside className="space-y-6">
          <div>
            <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Account
            </p>

            <nav className="space-y-1">
              <div className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2.5 text-sm font-medium">
                <UserRound className="h-4 w-4" />
                Profile
              </div>

              <Link
                href="/settings/calendar"
                className="group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <span className="flex items-center gap-3">
                  <CalendarDays className="h-4 w-4" />
                  Calendar
                </span>
                <ChevronRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            </nav>
          </div>

          <div className="rounded-xl border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              Account security
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Your account authentication is managed securely through
              your connected sign-in provider.
            </p>
          </div>
        </aside>

        {/* Settings content */}
        <div className="min-w-0 space-y-8">
          {/* Profile */}
          <section className="space-y-4">
            <div className="border-b pb-4">
              <h2 className="text-base font-semibold">
                Public profile
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                This information helps people identify you when they
                book a meeting.
              </p>
            </div>

            <ProfileForm
              name={user.name || ""}
              email={user.email}
              image={user.image}
              initialUsername={user.username}
              initialTimezone={user.timezone}
            />
          </section>

          <ThemeSettings />

          {/* Calendar integration */}
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                  <CalendarDays className="h-5 w-5 text-muted-foreground" />
                </div>

                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">
                    Calendar connections
                  </h2>
                  <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                    Connect Google Calendar to check for scheduling
                    conflicts and synchronize your confirmed bookings.
                  </p>
                </div>
              </div>

              <Link
                href="/settings/calendar"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
              >
                Manage calendars
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-3 border-t bg-muted/20 p-5 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">
                    Conflict protection
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Avoid booking over existing calendar events.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Globe className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">
                    Calendar synchronization
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Keep confirmed meetings synchronized with Google Calendar.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4 p-6">
          <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded-md bg-muted" />
          <div className="mt-8 h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
