
"use client";

import { useState } from "react";
import Link from "next/link";

const features = [
  {
    number: "01",
    title: "Connect your calendar",
    description:
      "We'll handle all the cross-referencing, so you don't have to worry about double bookings.",
    type: "calendar",
  },
  {
    number: "02",
    title: "Set your availability",
    description:
      "Want to block off weekends? Set up any buffers? We make that easy.",
    type: "availability",
  },
  {
    number: "03",
    title: "Choose how to meet",
    description:
      "It could be a video chat, phone call, or a walk in the park!",
    type: "meeting",
  },
];

const benefits = [
  {
    title: "Avoid meeting overload",
    description:
      "Only get booked when you want to. Set daily, weekly or monthly limits and add buffers around your events to allow you to focus or take a break.",
    type: "notice",
  },
  {
    title: "Stand out with a custom booking link",
    description:
      "Customize your booking link so it's short and easy to remember for your bookers. No more long, complicated links one can easily forget.",
    type: "profile",
  },
  {
    title: "Streamline your bookers’ experience",
    description:
      "Let your bookers overlay their calendar, receive booking confirmations via text or email, get events added to their calendar, and allow them to reschedule with ease.",
    type: "schedule",
  },
  {
    title: "Reduce no-shows with automated reminders",
    description:
      "Easily send SMS or email reminders about bookings, and send automated follow-ups to gather relevant information before the meeting.",
    type: "reminder",
  },
];

const testimonials = [
  {
    quote:
      "Just gave it a go and it's definitely the easiest meeting I've ever scheduled!",
    name: "Aria Minaei",
    role: "CEO, Theatre.JS",
    initials: "AM",
  },
  {
    quote:
      "I just migrated from Calendly and couldn't be happier with the experience.",
    name: "Kent C. Dodds",
    role: "Founder of EpicWeb.dev",
    initials: "KD",
  },
  {
    quote:
      "A simple, powerful scheduling experience that makes managing meetings effortless.",
    name: "Product Community",
    role: "Cal.com user",
    initials: "PC",
  },
];

const integrations = [
  { name: "Google Calendar", icon: "31", color: "#4285F4" },
  { name: "Zapier", icon: "✳", color: "#F97316" },
  { name: "Outlook", icon: "O", color: "#0078D4" },
  { name: "Salesforce", icon: "☁", color: "#0EA5E9" },
  { name: "HubSpot", icon: "⬡", color: "#F97316" },
  { name: "PayPal", icon: "P", color: "#003087" },
  { name: "Slack", icon: "S", color: "#7C3AED" },
  { name: "Google Meet", icon: "▣", color: "#16A34A" },
];

const calendarDays = [
  "", "", "", "", "", "1", "",
  "", "5", "6", "7", "8", "", "",
  "", "12", "13", "14", "15", "", "",
  "", "19", "20", "21", "22", "", "",
  "", "26", "27", "28", "29", "", "",
];

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-medium shadow-sm">
      {children}
    </span>
  );
}

function BookingPreview() {
  const [selectedDay, setSelectedDay] = useState("15");

  return (
    <div className="booking-card relative w-full max-w-[570px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_0.9fr]">
        <div className="p-6 sm:p-8">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-xl">
            👨🏻
          </div>

          <p className="text-sm text-zinc-500">Alex Fisher</p>

          <h3 className="mt-1 text-xl font-bold tracking-tight">
            Design Workshop
          </h3>

          <p className="mt-2 text-sm leading-6 text-zinc-500">
            A longer chat to run through design.
          </p>

          <div className="mt-7 space-y-4 text-sm text-zinc-700">
            <p>◷ &nbsp; 30 mins</p>
            <p>▣ &nbsp; Cal video</p>
            <p>◎ &nbsp; America/New York</p>
          </div>

          <div className="mt-8 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-500">
            Selected date: <strong className="text-black">{selectedDay} November 2025</strong>
          </div>
        </div>

        <div className="border-t border-zinc-100 p-5 sm:border-l sm:border-t-0 sm:p-7">
          <h3 className="font-semibold">November 2025</h3>

          <div className="mt-7 grid grid-cols-7 gap-1 text-center text-[10px] sm:gap-2 sm:text-xs">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(
              (day) => (
                <span key={day} className="pb-3 text-zinc-400">
                  {day}
                </span>
              )
            )}

            {calendarDays.map((day, index) => (
              <button
                key={index}
                disabled={!day}
                onClick={() => day && setSelectedDay(day)}
                className={`calendar-day aspect-square rounded-md text-xs transition ${
                  selectedDay === day && day
                    ? "bg-zinc-900 font-bold text-white"
                    : ["20", "21", "22", "27", "28", "29"].includes(day)
                      ? "bg-zinc-100 text-zinc-900"
                      : "text-zinc-500 hover:bg-zinc-100"
                }`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CalendarIllustration() {
  return (
    <div className="relative mt-8 h-40 overflow-hidden">
      <div className="absolute left-1/2 top-4 flex h-28 w-56 -translate-x-1/2 items-center justify-center rounded-full border border-zinc-100">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-zinc-200 bg-white text-xs font-bold shadow-sm">
          Cal.com
        </div>
      </div>

      <div className="floating absolute left-[25%] top-8 flex h-11 w-11 items-center justify-center rounded-full border bg-white text-xl shadow-sm">
        📅
      </div>

      <div className="floating-delay absolute right-[25%] top-0 flex h-11 w-11 items-center justify-center rounded-full border bg-white text-xl shadow-sm">
        📆
      </div>

      <div className="absolute bottom-[-8px] left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border bg-white text-xl shadow-sm">
        🗓️
      </div>
    </div>
  );
}

function AvailabilityIllustration() {
  return (
    <div className="mt-8 rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      {["8:30 am", "9:00 am", "10:00 am"].map((time, index) => (
        <div key={time} className="mb-3 flex items-center gap-2">
          <span className="relative h-5 w-9 rounded-full bg-zinc-900">
            <span className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-white" />
          </span>

          <span className="flex-1 rounded-md border border-zinc-200 px-2 py-2 text-xs">
            {time}
          </span>

          <span className="text-zinc-400">-</span>

          <span className="flex-1 rounded-md border border-zinc-200 px-2 py-2 text-xs">
            {index === 0 ? "5:00 pm" : index === 1 ? "6:00 pm" : "7:00 pm"}
          </span>
        </div>
      ))}
    </div>
  );
}

function MeetingIllustration() {
  return (
    <div className="mt-8 overflow-hidden rounded-t-2xl border border-zinc-200 bg-white">
      <div className="flex h-8 items-center gap-1 border-b px-4">
        <span className="h-2 w-2 rounded-full bg-zinc-300" />
        <span className="h-2 w-2 rounded-full bg-zinc-300" />
        <span className="h-2 w-2 rounded-full bg-zinc-300" />
      </div>

      <div className="grid h-36 grid-cols-2">
        <div className="flex items-center justify-center border-r text-5xl text-zinc-300">
          ●
        </div>
        <div className="flex items-center justify-center text-5xl text-zinc-300">
          ●
        </div>
      </div>

      <div className="flex justify-center gap-5 py-3 text-sm text-zinc-600">
        <span>▣</span>
        <span>⌁</span>
        <span>●</span>
        <span>▣</span>
      </div>
    </div>
  );
}

function BenefitIllustration({ type }: { type: string }) {
  if (type === "notice") {
    return (
      <div className="mx-auto mt-7 max-w-sm rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="mb-5 text-sm text-zinc-400">Notice and buffers</p>
        <label className="mb-2 block text-xs font-medium">
          Minimum Notice
        </label>
        <div className="rounded-lg border p-3 text-sm">
          3 hours　⌄
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="mb-2 text-xs">Buffer before event</p>
            <div className="rounded-lg border p-3 text-xs">30 mins</div>
          </div>
          <div>
            <p className="mb-2 text-xs">Buffer after event</p>
            <div className="rounded-lg border p-3 text-xs">30 mins</div>
          </div>
        </div>
      </div>
    );
  }

  if (type === "profile") {
    return (
      <div className="mx-auto mt-7 max-w-sm pt-4">
        <div className="relative rounded-3xl border bg-white p-7 shadow-sm">
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-xl border bg-white px-5 py-3 text-sm font-bold shadow-sm">
            cal.com/rick
          </span>
          <div className="mt-5 text-3xl">👨🏻</div>
          <p className="mt-3 text-sm">Rick Astley</p>
          <h3 className="mt-2 text-xl font-bold">Dancing Lessons</h3>
          <p className="mt-4 text-xs text-zinc-500">
            ◉ Cal.com will never give you up.
          </p>
        </div>
      </div>
    );
  }

  if (type === "schedule") {
    return (
      <div className="mt-7 overflow-hidden rounded-xl border bg-white text-xs shadow-sm">
        <div className="flex justify-between border-b p-3">
          <span>● Overlay my calendar</span>
          <span>12h　24h</span>
        </div>

        <div className="grid grid-cols-5 text-center text-zinc-500">
          {["Mon 06", "Tue 07", "Wed 08", "Thu 09", "Fri 10"].map(
            (day) => (
              <div key={day} className="border-r py-3">
                {day}
              </div>
            )
          )}
        </div>

        <div className="grid h-36 grid-cols-5 gap-1 p-1">
          {["Coffee", "Breakfast", "Design", "Hiring", "Meeting"].map(
            (event, index) => (
              <div
                key={event}
                className={`rounded-md p-2 text-[10px] ${
                  [
                    "bg-sky-100",
                    "bg-purple-100",
                    "bg-zinc-100",
                    "bg-rose-100",
                    "bg-sky-100",
                  ][index]
                }`}
              >
                {event}
              </div>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-10 max-w-sm rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 font-bold text-white">
          Cal
        </div>
        <div>
          <p className="text-sm font-semibold">Reminder: Design meeting</p>
          <p className="text-xs text-zinc-400">8m ago</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-zinc-500">
        This is a reminder about your upcoming event with Berkay today,
        at 4:15 pm.
      </p>
    </div>
  );
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f7f7] font-sans text-zinc-950">

      {/* ANIMATIONS */}
      <style jsx global>{`
        html {
          scroll-behavior: smooth;
          scroll-padding-top: 90px;
        }

        body {
          -webkit-font-smoothing: antialiased;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(35px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-14px); }
        }

        @keyframes reveal {
          from { opacity: 0; transform: translateY(45px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }

        .hero-animate {
          animation: fadeUp .9s cubic-bezier(.22,1,.36,1) both;
        }

        .hero-delay {
          animation: fadeUp 1s .2s cubic-bezier(.22,1,.36,1) both;
        }

        .floating {
          animation: float 5s ease-in-out infinite;
        }

        .floating-delay {
          animation: float 6s ease-in-out infinite;
          animation-delay: 1s;
        }

        .reveal-card {
          animation: reveal .8s cubic-bezier(.22,1,.36,1) both;
        }

        .hover-card {
          transition: transform .4s ease, box-shadow .4s ease;
        }

        .hover-card:hover {
          transform: translateY(-7px);
          box-shadow: 0 20px 50px rgba(0,0,0,.07);
        }

        .nav-link {
          position: relative;
        }

        .nav-link::after {
          content: "";
          position: absolute;
          bottom: -6px;
          left: 0;
          width: 0;
          height: 1px;
          background: currentColor;
          transition: width .3s ease;
        }

        .nav-link:hover::after {
          width: 100%;
        }

        .integration-item {
          transition: transform .3s ease, background .3s ease;
        }

        .integration-item:hover {
          transform: scale(1.07);
          background: #fafafa;
        }

        .primary-button {
          transition: transform .25s ease, background .25s ease, box-shadow .25s ease;
        }

        .primary-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,.15);
        }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            scroll-behavior: auto !important;
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      {/* NAVBAR */}
      <header className="sticky top-0 z-50 border-b border-zinc-200/70 bg-[#f7f7f7]/90 backdrop-blur-xl">
        <nav className="mx-auto flex h-[76px] max-w-[1120px] items-center justify-between px-5">
          <a href="#" className="text-3xl font-black tracking-[-2px]">
            Cal.com<sup className="text-xs">®</sup>
          </a>

          <div className="hidden items-center gap-9 text-sm font-medium text-zinc-700 lg:flex">
            <a href="#solutions" className="nav-link">Solutions⌄</a>
            <a href="#enterprise" className="nav-link">Enterprise</a>
            <a href="#developer" className="nav-link">Developer⌄</a>
            <a href="#resources" className="nav-link">Resources⌄</a>
            <a href="#pricing" className="nav-link">Pricing</a>
          </div>

          <div className="hidden items-center gap-5 sm:flex">
            <Link href="/sign-in" className="text-sm font-semibold">
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="primary-button rounded-xl bg-zinc-950 px-5 py-3 text-sm font-semibold text-white"
            >
              Get Started
            </Link>
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white text-xl sm:hidden"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </nav>

        {menuOpen && (
          <div className="mobile-menu border-t border-zinc-200 bg-white px-5 py-6 sm:hidden">
            <div className="flex flex-col gap-5 text-sm font-medium">
              {[
                ["Solutions", "#solutions"],
                ["Enterprise", "#enterprise"],
                ["Developer", "#developer"],
                ["Resources", "#resources"],
                ["Pricing", "#pricing"],
              ].map(([name, link]) => (
                <a key={name} href={link} onClick={closeMenu}>
                  {name}
                </a>
              ))}

              <hr className="border-zinc-100" />

              <Link href="/sign-in" onClick={closeMenu}>Sign in</Link>
              <Link
                href="/sign-up"
                onClick={closeMenu}
                className="rounded-xl bg-zinc-950 p-3 text-center text-white"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="mx-auto max-w-[1120px] px-3 pt-5 sm:px-5">
        <div className="grid min-h-[620px] items-center gap-12 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-10 md:grid-cols-2 lg:p-12">

          <div className="relative z-10 py-5">
            <div className="hero-animate">
              <Badge>Cal.com launches v4.6 <span>›</span></Badge>
            </div>

            <h1 className="hero-animate mt-5 max-w-[540px] text-[46px] font-bold leading-[1.06] tracking-[-2.8px] sm:text-[58px] lg:text-[64px]">
              The better way to schedule your meetings
            </h1>

            <p className="hero-delay mt-5 max-w-[470px] text-base leading-7 text-zinc-500 sm:text-lg">
              A fully customizable scheduling experience for individuals,
              businesses taking calls and developers building scheduling
              platforms where users meet users.
            </p>

            <div className="hero-delay mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/sign-up"
                className="primary-button flex h-12 items-center justify-center gap-2 rounded-xl bg-zinc-950 px-6 text-sm font-semibold text-white"
              >
                <span className="text-lg text-blue-400">G</span>
                Sign up with Google
              </Link>

              <Link
                href="/sign-up"
                className="flex h-12 items-center justify-center rounded-xl border border-zinc-300 bg-zinc-100 px-7 text-sm font-semibold transition hover:bg-zinc-200"
              >
                Sign up with email
              </Link>
            </div>

            <p className="hero-delay mt-4 text-center text-xs text-zinc-400 sm:max-w-[380px]">
              No credit card required
            </p>
          </div>

          <div className="hero-delay flex w-full items-center justify-center md:translate-x-8">
            <div className="w-full max-w-[570px] floating">
              <BookingPreview />
            </div>
          </div>
        </div>
      </section>

      {/* TRUSTED COMPANIES */}
      <section className="mx-auto flex max-w-[1120px] flex-col items-center gap-8 border-b border-zinc-200 px-6 py-10 sm:flex-row sm:justify-between">
        <p className="max-w-[190px] text-sm leading-6 text-zinc-500">
          Trusted by fast-growing companies around the world
        </p>

        <div className="flex flex-wrap items-center justify-center gap-x-9 gap-y-5 text-xl font-bold tracking-tight text-zinc-700">
          <span>deel.</span>
          <span>▲ Vercel</span>
          <span>◉ okteto</span>
          <span>◎ MERCURY</span>
          <span>⬢ SevenSevenSix</span>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="solutions" className="mx-auto max-w-[1120px] px-5 py-24">
        <div className="text-center">
          <Badge>✦ How it works</Badge>

          <h2 className="mt-5 text-4xl font-bold tracking-[-1.8px] sm:text-5xl">
            With us, scheduling is easy
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-zinc-500">
            Effortless scheduling for individuals, powerful solutions for
            fast-growing modern companies.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {features.map((feature, index) => (
            <article
              key={feature.number}
              style={{ animationDelay: `${index * 150}ms` }}
              className="reveal-card hover-card overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <span className="inline-flex rounded-md bg-zinc-100 px-2 py-1 text-xs font-bold text-zinc-500">
                {feature.number}
              </span>

              <h3 className="mt-4 text-lg font-bold">
                {feature.title}
              </h3>

              <p className="mt-2 min-h-[65px] text-sm leading-6 text-zinc-500">
                {feature.description}
              </p>

              {feature.type === "calendar" && <CalendarIllustration />}
              {feature.type === "availability" && <AvailabilityIllustration />}
              {feature.type === "meeting" && <MeetingIllustration />}
            </article>
          ))}
        </div>
      </section>

      {/* BENEFITS */}
      <section id="enterprise" className="border-y border-zinc-200 bg-[#f5f5f5]">
        <div className="mx-auto max-w-[1120px] px-5 py-24">
          <div className="text-center">
            <Badge>▣ Benefits</Badge>

            <h2 className="mt-5 text-4xl font-bold tracking-[-2px] sm:text-5xl">
              Your all-purpose scheduling app
            </h2>

            <p className="mt-4 text-zinc-500">
              Discover a variety of our advanced features. Unlimited and free
              for individuals.
            </p>

            <Link
              href="/sign-up"
              className="primary-button mt-6 inline-flex items-center gap-3 rounded-xl bg-zinc-950 px-6 py-3 text-sm font-semibold text-white"
            >
              Sign up <span>›</span>
            </Link>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {benefits.map((benefit, index) => (
              <article
                key={benefit.type}
                style={{ animationDelay: `${index * 120}ms` }}
                className="reveal-card hover-card overflow-hidden rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-8"
              >
                <h3 className="text-lg font-bold">
                  {benefit.title}
                </h3>

                <p className="mt-2 max-w-lg text-base leading-6 text-zinc-500">
                  {benefit.description}
                </p>

                <BenefitIllustration type={benefit.type} />
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section id="resources" className="mx-auto max-w-[1120px] px-5 py-24">
        <div className="text-center">
          <Badge>Testimonials</Badge>

          <h2 className="mt-5 text-4xl font-bold tracking-[-2px] sm:text-5xl">
            Don’t take our word for it
          </h2>

          <p className="mx-auto mt-4 max-w-xl leading-7 text-zinc-500">
            Our users are our best ambassadors. Discover why we&apos;re the top
            choice for scheduling meetings.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {testimonials.map((item, index) => (
            <article
              key={item.name}
              style={{ animationDelay: `${index * 150}ms` }}
              className="reveal-card hover-card flex min-h-[230px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm"
            >
              <h3 className="text-lg font-semibold leading-7">
                &quot;{item.quote}&quot;
              </h3>

              <div className="mt-10 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white">
                  {item.initials}
                </div>

                <div>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-zinc-500">{item.role}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* INTEGRATIONS */}
      <section id="developer" className="mx-auto max-w-[1120px] px-3 pb-20 sm:px-5">
        <div className="grid items-center gap-12 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm md:grid-cols-2 md:p-12">
          <div>
            <Badge>App store</Badge>

            <h2 className="mt-5 text-4xl font-bold tracking-[-2px] sm:text-5xl">
              Connect your favorite apps
            </h2>

            <p className="mt-4 leading-7 text-zinc-500">
              Cal.com has built-in integrations for all the apps you already
              know and love.
            </p>

            <a
              href="#integrations"
              className="mt-7 inline-flex items-center gap-3 rounded-full border border-zinc-200 bg-zinc-50 px-5 py-3 text-sm font-medium transition hover:bg-zinc-100"
            >
              Explore our apps <span>›</span>
            </a>
          </div>

          <div id="integrations" className="grid grid-cols-4">
            {integrations.map((app, index) => (
              <div
                key={app.name}
                className={`integration-item flex aspect-square flex-col items-center justify-center gap-2 border-zinc-100 ${
                  index % 4 !== 3 ? "border-r" : ""
                } ${index < 4 ? "border-b" : ""}`}
              >
                <span
                  className="text-4xl font-black"
                  style={{ color: app.color }}
                >
                  {app.icon}
                </span>

                <span className="text-center text-[10px] text-zinc-500">
                  {app.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer id="pricing" className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-[1120px] flex-col justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center">
          <a href="#" className="text-2xl font-black tracking-tight">
            Cal.com
          </a>

          <p className="text-sm text-zinc-500">
            © 2026 Cal.com. All rights reserved.
          </p>

          <div className="flex flex-wrap gap-6 text-sm text-zinc-500">
            <a href="#solutions" className="hover:text-black">Solutions</a>
            <a href="#pricing" className="hover:text-black">Pricing</a>
            <a href="#resources" className="hover:text-black">Resources</a>
          </div>
        </div>
      </footer>

      {/* FLOATING SUPPORT BUTTON */}
      <button
        aria-label="Contact support"
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-zinc-950 text-2xl text-white shadow-xl transition hover:scale-110 active:scale-95"
      >
        ▱
      </button>
    </main>
  );
}
