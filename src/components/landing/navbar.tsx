
"use client";

import { useState } from "react";
import Link from "next/link";

const navLinks = [
  { name: "Home", href: "/", home: true },
  { name: "Solutions", href: "/solutions", dropdown: true },
  { name: "About", href: "/about" },
  { name: "Careers", href: "/careers" },
  { name: "Support", href: "/support" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative z-50 w-full">
      <nav className="relative h-[100px] w-full overflow-visible border-b border-white/[0.05] bg-[radial-gradient(ellipse_at_50%_110%,rgba(91,60,120,0.25),transparent_55%),linear-gradient(105deg,#08070c_0%,#100d19_48%,#09080f_100%)]">

        {/* Background Glow */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(130,95,160,0.12),transparent_45%)]" />

        <div className="relative mx-auto flex h-full w-[87%] max-w-[1345px] items-center justify-between">

          {/* LEFT NAVIGATION */}
          <div
            className={`${
              menuOpen
                ? "visible translate-y-0 opacity-100"
                : "invisible -translate-y-2 opacity-0 md:visible md:translate-y-0 md:opacity-100"
            } absolute left-0 right-0 top-full z-50 flex flex-col gap-0 border-y border-white/[0.07] bg-[#100d18] px-6 py-4 transition-all duration-300 md:static md:flex md:flex-row md:items-center md:gap-[23px] md:border-0 md:bg-transparent md:p-0`}
          >
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`group flex items-center gap-2 py-3 text-[13px] font-normal tracking-[-0.2px] transition-colors duration-300 md:py-0 ${
                  link.home
                    ? "text-white"
                    : "text-white/55 hover:text-white"
                }`}
              >
                {link.home && (
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2.8 2.5 10.5V21h7v-6h5v6h7V10.5L12 2.8Z" />
                  </svg>
                )}

                <span>{link.name}</span>

                {link.dropdown && (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="transition-transform duration-300 group-hover:translate-y-[2px]"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                )}
              </Link>
            ))}
          </div>

          {/* CENTER LOGO */}
          <Link
            href="/"
            className="absolute left-1/2 top-0 z-20 flex h-[43px] w-[260px] -translate-x-1/2 items-start justify-center rounded-b-[24px] bg-[#09070e] pt-0 text-[29px] font-semibold leading-[36px] tracking-[-2px] text-white transition-colors duration-300 hover:text-purple-200 max-md:static max-md:h-auto max-md:w-auto max-md:translate-x-0 max-md:bg-transparent max-md:text-[24px] max-md:leading-normal"
          >
            Quantum

            {/* Logo Cutout Edges */}
            <span className="absolute -left-[17px] top-0 -z-10 h-[43px] w-[25px] skew-x-[25deg] rounded-br-[18px] bg-[#09070e] max-md:hidden" />

            <span className="absolute -right-[17px] top-0 -z-10 h-[43px] w-[25px] -skew-x-[25deg] rounded-bl-[18px] bg-[#09070e] max-md:hidden" />
          </Link>

          {/* RIGHT NAVIGATION */}
          <div className="ml-auto flex items-center gap-3 md:gap-[23px]">

            {/* TIMEZONE */}
            <span className="hidden whitespace-nowrap text-[12px] font-normal text-white/55 sm:block">
              Dubai GMT +4
            </span>

            {/* CTA */}
            <Link
              href="/solutions"
              className="group flex h-[53px] items-center gap-[13px] rounded-[17px] border border-white/[0.06] bg-white/[0.075] py-[5px] pl-5 pr-[5px] text-[13px] font-medium text-white transition-all duration-300 hover:bg-white/[0.13] max-md:h-[42px] max-md:gap-2 max-md:rounded-xl max-md:py-1 max-md:pl-3"
            >
              <span className="whitespace-nowrap">
                See Solutions
              </span>

              <span className="flex h-[42px] w-[42px] items-center justify-center rounded-[13px] bg-white text-[#09070e] transition-transform duration-500 group-hover:rotate-45 max-md:h-[32px] max-md:w-[32px] max-md:rounded-[9px]">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 17 17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </span>
            </Link>
          </div>

          {/* MOBILE MENU BUTTON */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            className="ml-3 flex h-10 w-10 shrink-0 flex-col items-center justify-center gap-[5px] rounded-[10px] border border-white/15 bg-transparent md:hidden"
          >
            <span
              className={`h-[2px] w-[17px] rounded-full bg-white transition-all duration-300 ${
                menuOpen ? "translate-y-[7px] rotate-45" : ""
              }`}
            />
            <span
              className={`h-[2px] w-[17px] rounded-full bg-white transition-all duration-300 ${
                menuOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`h-[2px] w-[17px] rounded-full bg-white transition-all duration-300 ${
                menuOpen ? "-translate-y-[7px] -rotate-45" : ""
              }`}
            />
          </button>

        </div>
      </nav>
    </header>
  );
}
