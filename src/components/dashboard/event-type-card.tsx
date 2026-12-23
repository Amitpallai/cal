
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Settings2,
  Video,
} from "lucide-react";

type EventTypeCardProps = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  duration: number;
  isActive: boolean;
  username: string;
};

export default function EventTypeCard({
  id,
  title,
  slug,
  description,
  duration,
  isActive,
  username,
}: EventTypeCardProps) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}/${username}/${slug}`;

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className="group flex min-h-[230px] flex-col rounded-xl border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg border bg-muted/50">
          <Video className="size-5 text-muted-foreground" />
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
            isActive
              ? "bg-emerald-500/10 text-emerald-600"
              : "bg-muted text-muted-foreground"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              isActive ? "bg-emerald-500" : "bg-muted-foreground/50"
            }`}
          />
          {isActive ? "Active" : "Inactive"}
        </span>
      </div>

      <div className="mt-4 min-w-0">
        <h3 className="truncate text-[15px] font-semibold tracking-tight">
          {title}
        </h3>

        <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
          {description || "No description provided."}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="size-3.5" />
        <span>{duration} minutes</span>
        <span className="text-border">·</span>
        <span>One-on-one</span>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          /{username}/{slug}
        </span>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={copyLink}
            title="Copy booking link"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            {copied ? (
              <Check className="size-4 text-emerald-600" />
            ) : (
              <Copy className="size-4" />
            )}
          </button>

          <a
            href={`/${username}/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Open booking page"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <ExternalLink className="size-4" />
          </a>

          <Link
            href={`/event-types/${id}/settings`}
            title="Event settings"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Settings2 className="size-4" />
          </Link>
        </div>
      </div>

      <Link
        href={`/event-types/${id}/settings`}
        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary"
      >
        Edit event
        <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
    </article>
  );
}
