
"use client";

import Link from "next/link";



const bookings = [
  { time: "09:00 AM", name: "Product Design Meeting", color: "bg-violet-100 text-violet-700" },
  { time: "10:30 AM", name: "Team Standup", color: "bg-blue-100 text-blue-700" },
  { time: "12:00 PM", name: "Client Consultation", color: "bg-emerald-100 text-emerald-700" },
  { time: "02:30 PM", name: "Project Discussion", color: "bg-orange-100 text-orange-700" },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#d0d0d0] px-3 py-5 text-[#111] sm:px-8 sm:py-10">

      {/* MAIN LANDING CONTAINER */}
      <section className="relative mx-auto flex min-h-[680px] w-full items-center overflow-hidden rounded-[12px] border-[7px] border-white bg-[#e9e9e9] shadow-sm lg:min-h-[720px]">

        {/* BACKGROUND GRID */}
        <div className="pointer-events-none absolute inset-0 z-0">
          <div className="absolute inset-0 grid grid-cols-5">
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="border-r border-black/[0.035]" />
            ))}
          </div>

          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,transparent_15%,rgba(255,255,255,0.35)_100%)]" />
        </div>

        {/* PURPLE BOTTOM LEFT GRADIENT */}
        <div className="pointer-events-none absolute -bottom-[330px] -left-[260px] z-0 h-[750px] w-[850px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.55)_0%,rgba(147,51,234,0.30)_35%,rgba(168,85,247,0.12)_60%,transparent_75%)] blur-[95px]" />

        {/* SECONDARY PURPLE GLOW */}
        <div className="pointer-events-none absolute bottom-0 left-0 z-0 h-[55%] w-[55%] bg-[radial-gradient(ellipse_at_bottom_left,rgba(167,139,250,0.15),transparent_70%)]" />

        {/* NAVBAR */}
        <nav className="absolute left-1/2 top-5 z-50 flex h-[48px] w-[min(94%,570px)] -translate-x-1/2 items-center justify-between rounded-full border border-white/10 bg-[#111111] px-3 text-white shadow-[0_6px_20px_rgba(0,0,0,0.22)] sm:px-4">

          <Link
            href="/"
            className="shrink-0 text-[17px] font-black italic tracking-[-1.5px]"
          >
            cal
          </Link>

           

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/sign-in"
              className="rounded-full bg-white/10 px-3 py-2 text-[9px] transition hover:bg-white/20 sm:text-[10px]"
            >
              Sign in
            </Link>

            <Link
              href="/sign-up"
              className="whitespace-nowrap rounded-full bg-white px-3 py-2 text-[9px] font-semibold text-black transition hover:bg-zinc-200 sm:text-[10px]"
            >
              Sign up
            </Link>
          </div>
        </nav>

        {/* HERO CONTENT */}
        <div className="relative z-20 grid w-full grid-cols-1 items-center gap-12 px-5 pb-16 pt-28 sm:px-10 md:px-12 lg:grid-cols-2 lg:px-14">

          {/* LEFT HERO CONTENT */}
          <div className="relative z-10 mx-auto w-full max-w-[510px] animate-[fadeUp_0.8s_ease-out] lg:mx-0">

            {/* STAR ICON */}
            <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-xl border border-white/80 bg-white/60 shadow-sm backdrop-blur-md">
              <span className="text-3xl">✦</span>
            </div>

            {/* HEADING */}
            <h1 className="text-[43px] font-medium leading-[1.04] tracking-[-2.8px] sm:text-[54px] lg:text-[62px]">
              <span className="font-serif italic font-normal">
                Smart
              </span>
              <br />

              <span className="font-semibold">
                Scheduling
                <br />
                Made Simple
              </span>
            </h1>

            {/* DESCRIPTION */}
            <p className="mt-6 max-w-[400px] text-[13px] leading-[1.9] text-zinc-700 sm:text-[14px]">
              Simplify the way you schedule meetings. Connect your calendars,
              automate bookings, manage your availability, and let clients
              book meetings effortlessly — all in one place.
            </p>

            {/* FEATURE TAGS */}
            <div className="mt-5 flex flex-wrap gap-2">
              {["Smart Scheduling", "Calendar Sync", "Automated Booking"].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full border border-purple-200/70 bg-white/50 px-3 py-1.5 text-[9px] font-medium text-purple-950 shadow-sm backdrop-blur-md sm:text-[10px]"
                  >
                    ✦ {item}
                  </span>
                )
              )}
            </div>

            {/* CTA */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="#waitlist"
                className="group inline-flex items-center justify-center gap-3 rounded-xl bg-[#090909] px-6 py-3.5 text-[12px] font-medium text-white shadow-[0_7px_20px_rgba(0,0,0,0.22)] transition duration-300 hover:-translate-y-1 hover:bg-zinc-800"
              >
                Join the waitlist

                <span className="transition-transform duration-300 group-hover:translate-x-1">
                  ↗
                </span>
              </Link>

              <Link
                href="#products"
                className="text-[11px] font-medium text-zinc-600 transition hover:text-black"
              >
                Explore features →
              </Link>
            </div>

            {/* SMALL TRUST TEXT */}
            <div className="mt-9 flex items-center gap-3">
              <div className="flex -space-x-2">
                {["A", "J", "M", "S"].map((letter, i) => (
                  <div
                    key={letter}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#e9e9e9] text-[9px] font-bold text-white ${
                      ["bg-violet-500", "bg-zinc-700", "bg-purple-400", "bg-neutral-500"][i]
                    }`}
                  >
                    {letter}
                  </div>
                ))}
              </div>

              <p className="text-[10px] text-zinc-600">
                Built for teams that value their time.
              </p>
            </div>
          </div>

          {/* RIGHT DASHBOARD */}
          <div className="relative z-10 mx-auto w-full max-w-[590px] animate-[fadeUp_1s_ease-out] lg:translate-x-8">

            {/* GMAIL FLOATING ICON */}
            <div className="absolute -right-1 -top-14 z-30 flex h-[62px] w-[62px] rotate-[12deg] items-center justify-center rounded-2xl border border-white/90 bg-white/70 shadow-[0_10px_25px_rgba(0,0,0,0.10)] backdrop-blur-xl transition duration-500 hover:rotate-0 sm:-right-7 sm:-top-12">
              <svg viewBox="0 0 48 48" className="h-9 w-9">
                <path fill="#4285F4" d="M6 12v25h7V19z" />
                <path fill="#34A853" d="M35 19v18h7V12z" />
                <path fill="#EA4335" d="M6 12l18 14 18-14-5-5L24 17 11 7z" />
                <path fill="#FBBC04" d="M35 7v9l7-4z" />
              </svg>
            </div>

            {/* DASHBOARD WINDOW */}
            <div className="relative mt-3 overflow-hidden rounded-t-[17px] border border-zinc-200/90 bg-white shadow-[0_20px_65px_rgba(0,0,0,0.12)]">

              {/* BROWSER BAR */}
              <div className="flex h-[43px] items-center justify-between border-b border-zinc-100 bg-[#fafafa] px-4">

                <div className="flex items-center gap-2">
                  <span className="h-[7px] w-[7px] rounded-full bg-[#f5a3a3]" />
                  <span className="h-[7px] w-[7px] rounded-full bg-[#e9d28b]" />
                  <span className="h-[7px] w-[7px] rounded-full bg-[#a6d9ac]" />

                  <span className="ml-3 text-xs text-zinc-400">‹</span>
                  <span className="text-xs text-zinc-400">›</span>
                </div>

                <div className="hidden h-6 w-[45%] items-center justify-center rounded-md border border-zinc-200 bg-white text-[8px] text-zinc-400 sm:flex">
                  ◉ &nbsp; app.clipp.ai
                </div>

                <div className="flex gap-2 text-[10px] text-zinc-400">
                  <span>◉</span>
                  <span>⋮</span>
                </div>
              </div>

              {/* APP INTERFACE */}
              <div className="grid min-h-[440px] grid-cols-[105px_1fr] sm:grid-cols-[155px_1fr]">

                {/* SIDEBAR */}
                <aside className="border-r border-zinc-100 bg-[#fcfcfc] p-3 sm:p-4">

                  <div className="mb-6 flex items-center gap-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-black text-[11px] text-white">
                      C
                    </div>
                    <span className="hidden text-sm font-bold sm:block">
                      clipp
                    </span>
                  </div>

                  <div className="mb-5 flex items-center gap-2 rounded-md bg-zinc-100 px-2 py-2 text-[9px] font-medium">
                    <span>＋</span>
                    <span className="hidden sm:inline">New booking</span>
                  </div>

                  <p className="mb-3 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
                    Workspace
                  </p>

                  {[
                    ["▦", "Overview"],
                    ["▣", "Bookings"],
                    ["◷", "Availability"],
                    ["▤", "Event Types"],
                    ["◎", "Contacts"],
                  ].map(([icon, item]) => (
                    <div
                      key={item}
                      className={`mb-3 flex items-center gap-2 rounded-md px-1 py-1.5 text-[9px] transition ${
                        item === "Overview"
                          ? "bg-violet-50 font-semibold text-violet-700"
                          : "text-zinc-500 hover:bg-zinc-100"
                      }`}
                    >
                      <span>{icon}</span>
                      <span className="hidden sm:inline">{item}</span>
                    </div>
                  ))}

                  <div className="mt-12 border-t border-zinc-100 pt-4">
                    <p className="text-[9px] text-zinc-400">⚙ Settings</p>
                    <p className="mt-3 text-[9px] text-zinc-400">◉ Help</p>
                  </div>
                </aside>

                {/* MAIN DASHBOARD */}
                <div className="min-w-0 bg-white p-3 sm:p-5">

                  {/* DASHBOARD HEADER */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[8px] text-zinc-400 sm:text-[10px]">
                        Tuesday, December 16
                      </p>
                      <h2 className="mt-1 text-sm font-semibold tracking-tight sm:text-lg">
                        Good morning, Alex
                      </h2>
                    </div>

                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-700">
                      A
                    </div>
                  </div>

                  {/* STAT CARDS */}
                  <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3">

                    <div className="rounded-lg border border-zinc-100 p-2.5 sm:p-3">
                      <p className="text-[8px] text-zinc-400 sm:text-[9px]">
                        Total bookings
                      </p>
                      <div className="mt-2 flex items-end justify-between">
                        <span className="text-xl font-semibold">128</span>
                        <span className="text-[8px] text-emerald-600">↗ 12%</span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-zinc-100 p-2.5 sm:p-3">
                      <p className="text-[8px] text-zinc-400 sm:text-[9px]">
                        Upcoming meetings
                      </p>
                      <div className="mt-2 flex items-end justify-between">
                        <span className="text-xl font-semibold">08</span>
                        <span className="text-[8px] text-violet-600">Today</span>
                      </div>
                    </div>
                  </div>

                  {/* CALENDAR */}
                  <div className="mt-5 rounded-lg border border-zinc-100 p-3 sm:p-4">

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[11px] font-semibold sm:text-sm">
                          Upcoming bookings
                        </h3>
                        <p className="mt-1 text-[8px] text-zinc-400">
                          Your scheduled meetings
                        </p>
                      </div>

                      <button className="rounded-md border border-zinc-200 px-2 py-1 text-[8px] text-zinc-600">
                        View all →
                      </button>
                    </div>

                    <div className="mt-4 space-y-3">
                      {bookings.map((booking) => (
                        <div
                          key={booking.name}
                          className="flex items-center gap-2 border-b border-zinc-50 pb-3 last:border-0 last:pb-0"
                        >
                          <span className="w-[53px] shrink-0 text-[8px] text-zinc-400 sm:w-[65px] sm:text-[9px]">
                            {booking.time}
                          </span>

                          <div className={`min-w-0 flex-1 rounded-md px-2.5 py-2 ${booking.color}`}>
                            <p className="truncate text-[8px] font-semibold sm:text-[9px]">
                              {booking.name}
                            </p>
                          </div>

                          <span className="text-[8px] text-zinc-400">
                            ↗
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* BOTTOM DASHBOARD */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fafafa] p-3">
                    <div>
                      <p className="text-[9px] font-semibold">
                        Your booking link
                      </p>
                      <p className="mt-1 text-[8px] text-zinc-400">
                        clipp.ai/alex
                      </p>
                    </div>

                    <button className="rounded-md bg-black px-3 py-2 text-[8px] text-white transition hover:bg-zinc-700">
                      Copy link
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* NOTION FLOATING ICON */}
            <div className="absolute -bottom-8 -left-5 z-30 flex h-[62px] w-[62px] -rotate-[17deg] items-center justify-center rounded-2xl border border-white/90 bg-white/70 shadow-[0_10px_25px_rgba(0,0,0,0.10)] backdrop-blur-xl transition duration-500 hover:rotate-0 sm:-left-8">
              <div className="flex h-9 w-9 items-center justify-center rounded-md border-[2px] border-black text-2xl font-black">
                N
              </div>
            </div>

          </div>
        </div>

        {/* BOTTOM RIGHT SOFT LIGHT */}
        <div className="pointer-events-none absolute bottom-0 right-0 z-0 h-72 w-72 rounded-full bg-white/40 blur-[100px]" />

      </section>

      {/* ANIMATION */}
      <style jsx global>{`
        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(24px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        html {
          scroll-behavior: smooth;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>

    </main>
  );
}
