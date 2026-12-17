"use client";

import React, { useState } from "react";
import { STUDIO_BRAND } from "@/config/studio-config";

interface StudioLogoProps {
  logoExists?: boolean;
  size?: "sm" | "md" | "lg";
  withDrips?: boolean;
  showWordmark?: boolean;
  className?: string;
}

/**
 * Renders the studio's supplied droplet mark (/assets/logo-drop.jpg) and optional
 * enlarged wordmark (/assets/logo-wordmark.png) untouched & pixel-aligned.
 * When `withDrips` is true, animates an ink teardrop dropping from the droplet's tip.
 */
export function StudioLogo({
  logoExists = true,
  size = "md",
  withDrips = false,
  showWordmark = false,
  className = "",
}: StudioLogoProps) {
  const [dropFailed, setDropFailed] = useState(!logoExists);
  const [wordmarkFailed, setWordmarkFailed] = useState(!logoExists);

  const dims =
    size === "sm"
      ? "h-10 w-10"
      : size === "lg"
        ? "h-52 w-52 sm:h-64 sm:w-64"
        : "h-16 w-16";

  return (
    <div className={`relative inline-flex flex-col items-center ${className}`}>
      <div
        className={`relative z-10 bg-ink-yellow ${dims} flex items-center justify-center`}
      >
        {!dropFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={STUDIO_BRAND.assets.logoDropPath}
            alt="Black Drop Tattoo Art droplet logo"
            className="h-full w-full object-contain"
            onError={() => setDropFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center text-ink-black">
            <span className="font-display text-sm font-extrabold uppercase">BD</span>
          </div>
        )}

        {/* Single smooth teardrop gathering & dropping directly from the droplet's drip tip */}
        {withDrips && !dropFailed && (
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
        )}
      </div>

      {showWordmark && !wordmarkFailed && (
        <div className="relative z-10 -mt-12 w-64 translate-x-[1%] sm:-mt-14 sm:w-76">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={STUDIO_BRAND.assets.logoWordmarkPath}
            alt="Blackdrop Tattoo Art Studio"
            className="h-auto w-full object-contain"
            onError={() => setWordmarkFailed(true)}
          />
        </div>
      )}
    </div>
  );
}
