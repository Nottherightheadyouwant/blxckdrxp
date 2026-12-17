import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Calendar, Mail, Phone } from "lucide-react";
import { STUDIO_BRAND } from "@/config/studio-config";
import { StudioLogo } from "@/components/brand/StudioLogo";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The requested page on Black Drop Tattoo Art could not be found.",
};

export default function NotFound() {
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-ink-black text-ink-bone flex flex-col justify-between px-4 py-10 sm:px-6">
      <div className="mx-auto w-full min-w-0 max-w-xl">
        <Link href="/" className="inline-flex items-center gap-3 group">
          <div className="bg-ink-yellow p-1">
            <StudioLogo logoExists size="sm" />
          </div>
          <span className="font-display text-lg font-extrabold uppercase tracking-wider text-ink-bone group-hover:text-ink-yellow">
            Black Drop Tattoo Art
          </span>
        </Link>

        <div className="mt-10 border border-ink-bone/15 bg-ink-surface p-6 sm:p-10 space-y-5">
          <span className="inline-block bg-ink-yellow px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-ink-black">
            404 · Stencil Not Found
          </span>
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
            Page Not Found
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            The page or link you opened does not exist or may have moved. You can
            return to the studio homepage, book a consultation, or sign in to your
            portal.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-ink-yellow px-5 py-2.5 font-display text-base font-bold uppercase tracking-wider text-ink-black hover:bg-ink-yellow-deep"
            >
              <ArrowLeft className="h-4 w-4" />
              Back Home
            </Link>
            <Link
              href="/book"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-ink-bone/25 px-5 py-2.5 font-display text-base font-bold uppercase tracking-wider text-ink-bone hover:border-ink-yellow hover:text-ink-yellow"
            >
              <Calendar className="h-4 w-4" />
              Book Session
            </Link>
          </div>
        </div>
      </div>

      <footer className="mx-auto mt-10 flex w-full max-w-xl flex-wrap items-center justify-between gap-3 border-t border-ink-bone/15 pt-5 font-mono text-xs text-ink-muted">
        <a
          href={`tel:+91${STUDIO_BRAND.phones[0].replace(/\s/g, "")}`}
          className="inline-flex items-center gap-1.5 hover:text-ink-yellow"
        >
          <Phone className="h-3.5 w-3.5" />
          {STUDIO_BRAND.phones[0]}
        </a>
        <a
          href={`mailto:${STUDIO_BRAND.email}`}
          className="inline-flex items-center gap-1.5 hover:text-ink-yellow"
        >
          <Mail className="h-3.5 w-3.5" />
          {STUDIO_BRAND.email}
        </a>
      </footer>
    </div>
  );
}
