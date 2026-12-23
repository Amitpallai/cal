
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Search,
  CalendarDays,
  Plus,
  Loader2,
  CalendarCheck,
  Clock,
  CalendarRange,
  X,
  ArrowLeft,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type SearchResult = {
  id: string;
  type: "event" | "booking" | "schedule";
  title: string;
  subtitle: string;
  href: string;
  active?: boolean;
  status?: string;
  date?: string;
};

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/event-types": "Event types",
  "/bookings": "Bookings",
  "/calendar": "Calendar",
  "/availability": "Availability",
  "/availability/overrides": "Date overrides",
  "/schedules": "Schedules",
  "/settings": "Settings",
};

function ResultIcon({ type }: { type: SearchResult["type"] }) {
  if (type === "event") return <CalendarDays size={16} />;
  if (type === "booking") return <CalendarCheck size={16} />;
  return <Clock size={16} />;
}

function SearchResults({
  results,
  loading,
  error,
  selectedIndex,
  onSelect,
}: {
  results: SearchResult[];
  loading: boolean;
  error: string;
  selectedIndex: number;
  onSelect: () => void;
}) {
  if (loading) {
    return (
      <p className="px-3 py-4 text-xs text-muted-foreground">
        Searching...
      </p>
    );
  }

  if (error) {
    return (
      <p className="px-3 py-4 text-xs text-destructive">{error}</p>
    );
  }

  if (!results.length) {
    return (
      <p className="px-3 py-4 text-xs text-muted-foreground">
        No results found.
      </p>
    );
  }

  return (
    <>
      {results.map((result, index) => (
        <Link
          id={`search-result-${result.type}-${result.id}`}
          key={`${result.type}-${result.id}`}
          href={result.href}
          role="option"
          aria-selected={selectedIndex === index}
          onClick={onSelect}
          className={`flex items-center gap-3 rounded-md px-3 py-3 transition ${
            selectedIndex === index ? "bg-accent" : "hover:bg-accent/70"
          }`}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <ResultIcon type={result.type} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{result.title}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {result.subtitle}
            </p>
          </div>

          <span className="shrink-0 text-[10px] capitalize text-muted-foreground">
            {result.type}
          </span>
        </Link>
      ))}
    </>
  );
}

export default function DashboardHeader() {
  const pathname = usePathname();

  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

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
    const query = search.trim();

    if (query.length < 2) {
      setResults([]);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          {
            signal: controller.signal,
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error("Search failed. Please try again.");
        }

        const data = await response.json();

        setResults(data.results || []);
        setSelectedIndex(0);
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [search]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setSearch("");
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () =>
      document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && mobileSearchOpen) {
        closeMobileSearch();
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileSearchOpen]);

  function closeMobileSearch() {
    setMobileSearchOpen(false);
    setSearch("");
    setResults([]);
    setError("");
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setSelectedIndex((index) => (index + 1) % results.length);
    }

    if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setSelectedIndex(
        (index) => (index - 1 + results.length) % results.length
      );
    }

    if (event.key === "Escape") {
      if (mobileSearchOpen) {
        closeMobileSearch();
      } else {
        setSearch("");
      }
    }

    if (event.key === "Enter" && results[selectedIndex]) {
      window.location.href = results[selectedIndex].href;
    }
  }

  const showResults = search.trim().length >= 2;

  return (
    <>
      <header className="sticky top-14 z-30 flex min-h-[60px] items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur md:top-0 md:px-7">
        <h1 className="truncate text-sm font-semibold tracking-tight">
          {pageTitle}
        </h1>

        {/* Desktop search */}
        <div
          ref={searchRef}
          className="relative hidden w-full max-w-[380px] md:block"
        >
          <div className="flex h-9 items-center gap-2 rounded-lg border bg-muted/30 px-3 focus-within:border-primary/50 focus-within:bg-background">
            {loading ? (
              <Loader2 size={15} className="animate-spin text-muted-foreground" />
            ) : (
              <Search size={15} className="text-muted-foreground" />
            )}

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search bookings, events, schedules..."
              className="h-full min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              aria-label="Search bookings, events and schedules"
              aria-expanded={showResults}
              aria-controls="dashboard-search-results"
              role="combobox"
              aria-autocomplete="list"
              aria-activedescendant={
                results[selectedIndex]
                  ? `search-result-${results[selectedIndex].type}-${results[selectedIndex].id}`
                  : undefined
              }
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="text-muted-foreground hover:text-foreground"
              >
                <X size={14} />
              </button>
            )}

            <kbd className="hidden rounded border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground lg:block">
              Search
            </kbd>
          </div>

          {showResults && (
            <div
              id="dashboard-search-results"
              role="listbox"
              className="absolute left-0 right-0 top-11 z-50 max-h-[420px] overflow-y-auto rounded-lg border bg-popover p-1 shadow-xl"
            >
              <SearchResults
                results={results}
                loading={loading}
                error={error}
                selectedIndex={selectedIndex}
                onSelect={() => setSearch("")}
              />
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Mobile search button */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            aria-label="Open search"
            className="flex size-9 items-center justify-center rounded-lg border bg-background text-muted-foreground transition hover:bg-accent hover:text-foreground md:hidden"
          >
            <Search size={17} />
          </button>

          <div className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
            <CalendarRange size={15} />
            {new Intl.DateTimeFormat("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            }).format(new Date())}
          </div>

          <Link
            href="/event-types/new"
            className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90"
          >
            <Plus size={14} />
            <span className="hidden sm:inline">Create event</span>
          </Link>

          <div className="border-l pl-2 sm:pl-3">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "size-8",
                },
              }}
            />
          </div>
        </div>
      </header>

      {/* Mobile full-screen search */}
      {mobileSearchOpen && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-background md:hidden">
          <div className="flex h-16 shrink-0 items-center gap-3 border-b px-4">
            <button
              type="button"
              onClick={closeMobileSearch}
              aria-label="Close search"
              className="flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-accent"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border bg-muted/30 px-3 focus-within:border-primary/50 focus-within:bg-background">
              {loading ? (
                <Loader2 size={16} className="animate-spin text-muted-foreground" />
              ) : (
                <Search size={16} className="text-muted-foreground" />
              )}

              <input
                ref={mobileInputRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search anything..."
                className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                aria-label="Search bookings, events and schedules"
                aria-expanded={showResults}
                aria-controls="mobile-search-results"
                role="combobox"
                aria-autocomplete="list"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    mobileInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {search.trim().length < 2 ? (
              <div className="px-3 py-8 text-center">
                <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-muted">
                  <Search size={19} className="text-muted-foreground" />
                </div>
                <p className="text-sm font-medium">Search your workspace</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Find bookings, event types and schedules.
                </p>
              </div>
            ) : (
              <div
                id="mobile-search-results"
                role="listbox"
                className="space-y-1"
              >
                <SearchResults
                  results={results}
                  loading={loading}
                  error={error}
                  selectedIndex={selectedIndex}
                  onSelect={closeMobileSearch}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
