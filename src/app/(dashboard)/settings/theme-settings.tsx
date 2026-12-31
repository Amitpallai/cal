"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor } from "lucide-react";

export default function ThemeSettings() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    void Promise.resolve().then(() => setMounted(true));
  }, []);

  return (
    <section className="rounded-xl border bg-card p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border bg-muted">
          <Monitor className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">Appearance</h2>
          <p className="text-sm text-muted-foreground">
            Customize how your scheduling dashboard looks.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">Theme preference</p>
          <p className="text-xs text-muted-foreground">
            Choose light, dark, or follow your system settings.
          </p>
        </div>

        <select
          value={mounted ? theme : "system"}
          disabled={!mounted}
          onChange={(event) => setTheme(event.target.value)}
          className="h-10 w-full rounded-lg border bg-background px-3 text-sm sm:w-48"
        >
          <option value="light">?? Light</option>
          <option value="dark">?? Dark</option>
          <option value="system">?? System default</option>
        </select>
      </div>
    </section>
  );
}
