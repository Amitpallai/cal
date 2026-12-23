"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  LayoutDashboard,
  CalendarDays,
  Clock3,
  Settings,
  ExternalLink,
  CalendarCheck,
  Plus,
  Menu,
  X,
  CalendarRange,
  ChevronRight,
  UserRound,
  Users,
} from "lucide-react";
import { useState } from "react";

const navigation = [
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { title: "Event types", href: "/event-types", icon: CalendarDays },
  { title: "Bookings", href: "/bookings", icon: CalendarCheck },
  { title: "Calendar", href: "/calendar", icon: CalendarRange },
  { title: "Availability", href: "/availability", icon: Clock3 },
  { title: "Schedules", href: "/schedules", icon: CalendarDays },
  { title: "Teams", href: "/teams", icon: Users },
];

function SidebarContent({
  pathname,
  onNavigate,
  userName,
  userEmail,
}: {
  pathname: string;
  onNavigate?: () => void;
  userName: string;
  userEmail: string;
}) {
  return (
    <>
      <div className="flex h-16 shrink-0 items-center border-b px-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5"
        >
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CalendarDays size={18} />
          </div>
          <span className="text-base font-semibold tracking-tight">
            CalClone
          </span>
        </Link>
      </div>

      <div className="px-3 pt-5">
        <Link
          href="/event-types/new"
          onClick={onNavigate}
          className="flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <Plus size={16} />
          Create event type
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-6">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Workspace
        </p>

        {navigation.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" &&
              pathname.startsWith(item.href + "/"));

          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
              }`}
            >
              <Icon
                size={17}
                className={
                  active
                    ? "text-primary"
                    : "text-muted-foreground group-hover:text-foreground"
                }
              />
              <span>{item.title}</span>

              {active && (
                <span className="ml-auto size-1.5 rounded-full bg-primary" />
              )}
            </Link>
          );
        })}

        <div className="!mt-6 border-t border-border pt-5">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Preferences
          </p>

          <Link
            href="/settings"
            onClick={onNavigate}
            className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition ${
              pathname.startsWith("/settings")
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <Settings size={17} />
            Settings
            {pathname.startsWith("/settings") && (
              <span className="ml-auto size-1.5 rounded-full bg-primary" />
            )}
          </Link>

          <Link
            href="/"
            onClick={onNavigate}
            className="mt-1 flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <ExternalLink size={17} />
            Public website
            <ChevronRight size={14} className="ml-auto" />
          </Link>
        </div>
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg p-2 hover:bg-accent/60">
          <UserButton
            appearance={{
              elements: {
                avatarBox: "size-9",
              },
            }}
          />

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {userName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {userEmail}
            </p>
          </div>

          <UserRound size={15} className="shrink-0 text-muted-foreground" />
        </div>
      </div>
    </>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { isLoaded, user } = useUser();
  const [mobileOpen, setMobileOpen] = useState(false);

  const userName =
    user?.fullName ||
    user?.username ||
    "My Account";

  const userEmail =
    user?.primaryEmailAddress?.emailAddress ||
    "Account settings";

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col border-r border-border bg-background md:flex">
        <SidebarContent
          pathname={pathname}
          userName={isLoaded ? userName : "Loading account..."}
          userEmail={isLoaded ? userEmail : ""}
        />
      </aside>

      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b bg-background px-4 md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CalendarDays size={17} />
          </div>
          <span className="text-sm font-semibold">CalClone</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          className="flex size-9 items-center justify-center rounded-lg border hover:bg-accent"
        >
          <Menu size={19} />
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <aside className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r bg-background shadow-xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
              <span className="text-sm font-semibold">Navigation</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="flex size-8 items-center justify-center rounded-lg hover:bg-accent"
              >
                <X size={18} />
              </button>
            </div>

            <SidebarContent
              pathname={pathname}
              userName={isLoaded ? userName : "Loading account..."}
              userEmail={isLoaded ? userEmail : ""}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}
    </>
  );
}
