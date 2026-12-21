"use client";

import React from "react";
import { STUDIO_BRAND } from "@/config/studio-config";

interface InkLoadingScreenProps {
  label?: string;
}

/**
 * Full-screen brand yellow (#FEC049) loading page with pixel-aligned droplet
 * and enlarged wordmark, dropping ink cleanly from the droplet's tip.
 */
export function InkLoadingScreen({
  label = "Loading Studio...",
}: InkLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="fixed inset-0 z-50 flex min-h-dvh flex-col items-center justify-between overflow-y-auto bg-ink-yellow px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink-black sm:px-6"
    >
      <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-black/75">
        Ahmedabad · Mehsana
      </div>

      <div className="flex flex-col items-center justify-center my-auto py-4">
        <div className="relative h-44 w-44 bg-ink-yellow sm:h-64 sm:w-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={STUDIO_BRAND.assets.logoDropPath}
            alt="Black Drop Tattoo Art"
            className="h-full w-full object-contain"
          />

          <svg
            viewBox="0 0 16 24"
            aria-hidden="true"
            className="ink-drip-overlay ink-teardrop-drop pointer-events-none absolute left-[48.3%] top-[83%] z-20 h-4 w-2.5 text-ink-black"
          >
            <path
              d="M8 0C8 0 16 10.5 16 16C16 20.4183 12.4183 24 8 24C3.58172 24 0 20.4183 0 16C0 10.5 8 0 8 0Z"
              fill="currentColor"
            />
          </svg>
        </div>

        <div className="-mt-10 w-56 translate-x-[1%] sm:-mt-16 sm:w-80">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={STUDIO_BRAND.assets.logoWordmarkPath}
            alt="Blackdrop Tattoo Art Studio"
            className="h-auto w-full object-contain"
          />
        </div>

        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.25em] text-ink-black/75">
          {label}
        </p>
      </div>

      <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-black/60">
        Custom Tattooing &amp; Body Piercing
      </div>
    </div>
  );
}
