"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { STUDIO_BRAND } from "@/config/studio-config";
import { StudioLogo } from "@/components/brand/StudioLogo";

interface PublicNavbarProps {
  logoExists: boolean;
  scrolledPastHero?: boolean;
}

export function PublicNavbar({
  logoExists,
  scrolledPastHero = false,
}: PublicNavbarProps) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-bone/15 bg-ink-black/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div
            className={`flex items-center gap-2 bg-ink-yellow px-2 py-1 transition-all duration-500 ${
              scrolledPastHero
                ? "scale-100 opacity-100 shadow-[0_0_20px_rgba(254,192,73,0.18)]"
                : "scale-95 opacity-95"
            }`}
          >
            <StudioLogo logoExists={logoExists} size="sm" />
            {logoExists ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={STUDIO_BRAND.assets.logoWordmarkPath}
                alt="Blackdrop Tattoo Art Studio"
                className="h-7 w-auto object-contain sm:h-8"
              />
            ) : (
              <span className="font-display text-base font-extrabold uppercase tracking-wider text-ink-black">
                Black Drop
              </span>
            )}
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav
          className="hidden items-center gap-3.5 md:flex lg:gap-6"
          aria-label="Primary"
        >
          <Link
            href="/#artists"
            className="whitespace-nowrap font-mono text-[11px] uppercase tracking-widest text-ink-bone/85 hover:text-ink-yellow lg:text-xs"
          >
            Artists
          </Link>
          <Link
            href="/#services"
            className="whitespace-nowrap font-mono text-[11px] uppercase tracking-widest text-ink-bone/85 hover:text-ink-yellow lg:text-xs"
          >
            Services
          </Link>
          <Link
            href="/#gallery"
            className="whitespace-nowrap font-mono text-[11px] uppercase tracking-widest text-ink-bone/85 hover:text-ink-yellow lg:text-xs"
          >
            Gallery
          </Link>
          <Link
            href="/#studios"
            className="whitespace-nowrap font-mono text-[11px] uppercase tracking-widest text-ink-bone/85 hover:text-ink-yellow lg:text-xs"
          >
            Studios
          </Link>
          <Link
            href="/login"
            className="whitespace-nowrap font-mono text-[11px] uppercase tracking-widest text-ink-muted hover:text-ink-bone lg:text-xs"
          >
            Login
          </Link>
          <Link
            href="/book"
            className="shrink-0 whitespace-nowrap bg-ink-yellow px-3.5 py-2 font-display text-sm font-bold uppercase tracking-wider text-ink-black transition hover:bg-ink-yellow-deep lg:px-4"
          >
            Book Session
          </Link>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          className="inline-flex items-center justify-center border border-ink-bone/20 p-2 text-ink-bone md:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <nav
          aria-label="Mobile"
          className="border-t border-ink-bone/15 bg-ink-black px-4 py-4 space-y-3 md:hidden"
        >
          <Link
            href="/#artists"
            onClick={() => setOpen(false)}
            className="block font-mono text-xs uppercase tracking-widest text-ink-bone"
          >
            Artists
          </Link>
          <Link
            href="/#services"
            onClick={() => setOpen(false)}
            className="block font-mono text-xs uppercase tracking-widest text-ink-bone"
          >
            Services
          </Link>
          <Link
            href="/#gallery"
            onClick={() => setOpen(false)}
            className="block font-mono text-xs uppercase tracking-widest text-ink-bone"
          >
            Gallery
          </Link>
          <Link
            href="/#studios"
            onClick={() => setOpen(false)}
            className="block font-mono text-xs uppercase tracking-widest text-ink-bone"
          >
            Studios
          </Link>
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="block font-mono text-xs uppercase tracking-widest text-ink-muted"
          >
            Portal Login
          </Link>
          <Link
            href="/book"
            onClick={() => setOpen(false)}
            className="block bg-ink-yellow py-2.5 text-center font-display text-base font-bold uppercase tracking-wider text-ink-black"
          >
            Book Session
          </Link>
        </nav>
      )}
    </header>
  );
}
