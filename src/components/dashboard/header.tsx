"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Search, CalendarDays, Plus, Loader2, CalendarCheck, Clock, X, ArrowLeft,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MobileNav } from "@/components/dashboard/sidebar";

type SearchResult = {
  id: string;
  type: "event" | "booking" | "schedule";
  title: string;
  subtitle: string;
  href: string;
};

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/event-types": "Event types",
  "/bookings": "Bookings",
  "/calendar": "Calendar",
  "/availability": "Availability",
  "/availability/overrides": "Date overrides",
  "/schedules": "Schedules",
  "/teams": "Teams",
  "/workflows": "Workflows",
  "/routing-forms": "Routing forms",
  "/analytics": "Analytics",
  "/developer": "Developer",
  "/embed": "Embeds",
  "/webhooks": "Webhooks",
  "/settings": "Settings",
};

const icons = { event: CalendarDays, booking: CalendarCheck, schedule: Clock };

export default function DashboardHeader() {
  const pathname = usePathname();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(0);
  const [focused, setFocused] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const query = search.trim();
  const showResults = query.length >= 2 && (focused || mobileOpen);

  const pageTitle =
    pageTitles[pathname] ||
    (pathname.startsWith("/event-types/")
      ? "Event type settings"
      : pathname.startsWith("/bookings/")
        ? "Booking details"
        : pathname.startsWith("/settings/")
          ? "Settings"
          : "Workspace");

  useEffect(() => {
    if (query.length < 2) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setResults(data.results || []);
      } catch {
        if (!controller.signal.aborted) setError("Search failed. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  // Ctrl/Cmd + K
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) inputRef.current?.focus();
        else setMobileOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (mobileOpen) inputRef.current?.focus();
  }, [mobileOpen]);

  function updateSearch(value: string) {
    setSearch(value);
    setResults([]);
    setError("");
    setSelected(0);
    setLoading(value.trim().length >= 2);
  }

  function close() {
    updateSearch("");
    setFocused(false);
    setMobileOpen(false);
    inputRef.current?.blur();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const count = results.length;
    if (event.key === "Escape") close();
    if (!count) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setSelected((i) => (i + step + count) % count);
    }
    if (event.key === "Enter" && results[selected]) {
      router.push(results[selected].href);
      close();
    }
  }

  const message = loading ? "Searching..." : error || (!results.length ? "No results found." : "");

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-2 backdrop-blur sm:px-4 lg:px-6">
      <MobileNav key={pathname} />

      <h1 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight">
        {pageTitle}
      </h1>

      {/* One search box: dropdown on desktop, full screen on phones */}
      <div
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
        }}
        className={
          mobileOpen
            ? "absolute inset-x-0 top-0 z-50 flex h-dvh flex-col bg-background p-3 md:relative md:h-auto md:w-72 md:bg-transparent md:p-0 lg:w-96"
            : "relative hidden md:block md:w-72 lg:w-96"
        }
      >
        <div className="flex h-10 shrink-0 items-center gap-2">
          {mobileOpen && (
            <button type="button" onClick={close} aria-label="Close search" className="flex size-10 items-center justify-center md:hidden">
              <ArrowLeft size={19} />
            </button>
          )}
          <div className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg border bg-muted/40 px-3 focus-within:border-primary focus-within:bg-background">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            <input
              ref={inputRef}
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
              onFocus={() => setFocused(true)}
              onKeyDown={onKeyDown}
              placeholder="Search bookings, events..."
              aria-label="Search bookings, events and schedules"
              role="combobox"
              aria-expanded={showResults}
              aria-controls="search-results"
              aria-activedescendant={results[selected] ? `result-${selected}` : undefined}
              className="min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm"
            />
            {search ? (
              <button type="button" onClick={() => { updateSearch(""); inputRef.current?.focus(); }} aria-label="Clear search">
                <X size={15} />
              </button>
            ) : (
              <kbd className="hidden rounded border px-1.5 text-[10px] text-muted-foreground lg:block">Ctrl K</kbd>
            )}
          </div>
        </div>

        {showResults && (
          <div
            id="search-results"
            role="listbox"
            onMouseDown={(e) => e.preventDefault()}
            className="mt-2 min-h-0 flex-1 overflow-y-auto md:absolute md:inset-x-0 md:top-10 md:max-h-[420px] md:rounded-lg md:border md:bg-popover md:p-1 md:shadow-xl"
          >
            {message ? (
              <p className={`p-3 text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}>{message}</p>
            ) : (
              results.map((result, i) => {
                const Icon = icons[result.type];
                return (
                  <Link
                    id={`result-${i}`}
                    key={`${result.type}-${result.id}`}
                    href={result.href}
                    role="option"
                    aria-selected={selected === i}
                    onClick={close}
                    className={`flex items-center gap-3 rounded-md p-3 hover:bg-accent ${selected === i ? "bg-accent" : ""}`}
                  >
                    <Icon size={17} className="shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{result.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{result.subtitle}</span>
                    </span>
                    <span className="text-xs capitalize text-muted-foreground">{result.type}</span>
                  </Link>
                );
              })
            )}
          </div>
        )}
      </div>

      <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open search" className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-accent md:hidden">
        <Search size={19} />
      </button>

      <Link
        href="/event-types/new"
        aria-label="Create event"
        className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        <Plus size={16} />
        <span className="hidden sm:inline">Create event</span>
      </Link>

      <div className="flex shrink-0 px-1 md:hidden">
        <UserButton />
      </div>
    </header>
  );
}