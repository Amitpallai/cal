"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  LayoutDashboard, CalendarDays, Clock3, Settings, ExternalLink,
  CalendarCheck, CalendarClock, CalendarRange, Plus, Menu, X, Users,
  Workflow, GitBranch, ChartNoAxesCombined, Webhook, Code2, PanelsTopLeft,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const groups = [
  {
    label: "Scheduling",
    items: [
      { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { title: "Event types", href: "/event-types", icon: CalendarDays },
      { title: "Bookings", href: "/bookings", icon: CalendarCheck },
      { title: "Calendar", href: "/calendar", icon: CalendarRange },
      { title: "Availability", href: "/availability", icon: Clock3 },
      { title: "Schedules", href: "/schedules", icon: CalendarClock },
      { title: "Teams", href: "/teams", icon: Users },
    ],
  },
  {
    label: "Automation",
    items: [
      { title: "Workflows", href: "/workflows", icon: Workflow },
      { title: "Routing forms", href: "/routing-forms", icon: GitBranch },
      { title: "Analytics", href: "/analytics", icon: ChartNoAxesCombined },
    ],
  },
  {
    label: "Developers",
    items: [
      { title: "Developer", href: "/developer", icon: Code2 },
      { title: "Embeds", href: "/embed", icon: PanelsTopLeft },
      { title: "Webhooks", href: "/webhooks", icon: Webhook },
    ],
  },
];

const footerLinks = [
  { title: "Settings", href: "/settings", icon: Settings },
  { title: "Public website", href: "/", icon: ExternalLink },
];

// `rail` = icon-only between md and lg
function SidebarContent({
  rail = false,
  onNavigate,
}: {
  rail?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { isLoaded, user } = useUser();
  const hide = rail ? "md:hidden lg:inline" : "";
  const center = rail ? "md:justify-center lg:justify-start" : "";

  const renderLink = ({ title, href, icon: Icon }: (typeof footerLinks)[number]) => {
    const active =
      pathname === href ||
      (href !== "/" && href !== "/dashboard" && pathname.startsWith(href + "/"));

    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        title={title}
        aria-label={title}
        aria-current={active ? "page" : undefined}
        className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${center} ${
          active
            ? "bg-primary font-medium text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground"
        }`}
      >
        <Icon size={18} className="shrink-0" />
        <span className={`truncate ${hide}`}>{title}</span>
      </Link>
    );
  };

  return (
    <>
      <div className="p-3">
        <Link
          href="/event-types/new"
          onClick={onNavigate}
          aria-label="Create event type"
          className="flex h-10 items-center justify-center gap-2 rounded-lg border border-dashed text-sm font-medium hover:border-primary hover:text-primary"
        >
          <Plus size={16} />
          <span className={hide}>Create event type</span>
        </Link>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {groups.map((group) => (
          <div key={group.label} className="mt-4 space-y-0.5 first:mt-1">
            <p className={`px-3 pb-1 text-xs font-medium text-muted-foreground/70 ${rail ? "md:hidden lg:block" : ""}`}>
              {group.label}
            </p>
            {group.items.map(renderLink)}
          </div>
        ))}
      </nav>

      <div className="space-y-0.5 border-t p-3">
        {footerLinks.map(renderLink)}
        <div className={`flex items-center gap-3 px-1 pt-3 ${center}`}>
          <UserButton />
          <div className={`min-w-0 ${rail ? "md:hidden lg:block" : ""}`}>
            <p className="truncate text-sm font-medium">
              {!isLoaded ? "Loading account..." : user?.fullName || user?.username || "My account"}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {user?.primaryEmailAddress?.emailAddress}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function Brand({ rail = false }: { rail?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <CalendarDays size={18} />
      </span>
      <span className={`font-semibold tracking-tight ${rail ? "md:hidden lg:inline" : ""}`}>
        CalClone
      </span>
    </Link>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const previous = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", close);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation"
        aria-expanded={open}
        className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-accent md:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Portal: the header's backdrop blur would otherwise trap the drawer */}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[100] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <div onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50" />
            <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r bg-background pb-[env(safe-area-inset-bottom)] shadow-xl">
              <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
                <Brand />
                <button
                  type="button"
                  autoFocus
                  onClick={() => setOpen(false)}
                  aria-label="Close navigation"
                  className="flex size-10 items-center justify-center rounded-lg hover:bg-accent"
                >
                  <X size={18} />
                </button>
              </div>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}

export default function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[72px] shrink-0 flex-col border-r bg-background md:flex lg:w-60">
      <div className="flex h-14 shrink-0 items-center border-b px-5">
        <Brand rail />
      </div>
      <SidebarContent rail />
    </aside>
  );
}