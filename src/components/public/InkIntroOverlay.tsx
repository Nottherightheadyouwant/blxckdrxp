"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { STUDIO_BRAND } from "@/config/studio-config";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface InkIntroOverlayProps {
  logoExists: boolean;
  forceReplayToken?: number;
  onTransitionStart?: () => void;
  onComplete: () => void;
}

const SESSION_KEY = "bd_intro_played_v8";

/**
 * Full-screen editorial Intro Page (~1.35s, skippable, once per session):
 * 1. Smooth SVG ink teardrop falls to center and reveals the aligned droplet + wordmark.
 * 2. A fresh ink teardrop gathers & drops from the droplet's tip while the yellow intro
 *    page sweeps upward with its sculpted ink-drip bottom edge.
 */
export function InkIntroOverlay({
  logoExists,
  forceReplayToken = 0,
  onTransitionStart,
  onComplete,
}: InkIntroOverlayProps) {
  const [visible, setVisible] = useState(true);
  const [activeRun, setActiveRun] = useState(0);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const dropSvgRef = useRef<SVGSVGElement | null>(null);
  const splashRingRef = useRef<HTMLDivElement | null>(null);
  const logoMaskRef = useRef<HTMLDivElement | null>(null);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const tipDropRef = useRef<SVGSVGElement | null>(null);
  const waveEdgeRef = useRef<SVGSVGElement | null>(null);

  const onCompleteRef = useRef(onComplete);
  const onTransitionStartRef = useRef(onTransitionStart);
  onCompleteRef.current = onComplete;
  onTransitionStartRef.current = onTransitionStart;

  useIsomorphicLayoutEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isReplay = forceReplayToken > 0;
    const alreadyPlayed = sessionStorage.getItem(SESSION_KEY) === "1";

    if (!logoExists || (!isReplay && (prefersReduced || alreadyPlayed))) {
      setVisible(false);
      onCompleteRef.current();
      return;
    }

    setVisible(true);
    setActiveRun((n) => n + 1);
  }, [logoExists, forceReplayToken]);

  useEffect(() => {
    if (!visible || activeRun === 0) return;

    const pageEl = pageRef.current;
    const dropEl = dropSvgRef.current;
    const splashEl = splashRingRef.current;
    const logoEl = logoMaskRef.current;
    const wordmarkEl = wordmarkRef.current;
    const tipDropEl = tipDropRef.current;
    const waveEl = waveEdgeRef.current;

    if (
      !pageEl ||
      !dropEl ||
      !splashEl ||
      !logoEl ||
      !wordmarkEl ||
      !tipDropEl ||
      !waveEl
    ) {
      return;
    }

    const finish = () => {
      sessionStorage.setItem(SESSION_KEY, "1");
      setVisible(false);
      onCompleteRef.current();
    };

    const safetyTimer = window.setTimeout(finish, 1850);

    const ctx = gsap.context(() => {
      gsap.set(pageEl, { yPercent: 0 });
      gsap.set(dropEl, { y: -220, scaleX: 1, scaleY: 1.25, opacity: 1 });
      gsap.set(splashEl, { scale: 0.2, opacity: 0 });
      gsap.set(logoEl, { clipPath: "circle(0% at 50% 50%)", scale: 0.94 });
      gsap.set(wordmarkEl, { y: 12, opacity: 0 });
      gsap.set(tipDropEl, { y: 0, scale: 0.35, opacity: 0 });
      gsap.set(waveEl, { scaleY: 0.6, transformOrigin: "top center" });

      const tl = gsap.timeline({
        onComplete: () => {
          window.clearTimeout(safetyTimer);
          finish();
        },
      });

      // 1. Snappy initial ink teardrop & logo reveal
      tl.to(dropEl, {
        y: 0,
        scaleY: 0.9,
        duration: 0.25,
        ease: "power3.in",
      })
        .to(dropEl, { scale: 0.3, opacity: 0, duration: 0.06 })
        .fromTo(
          splashEl,
          { scale: 0.2, opacity: 0.85 },
          { scale: 2.0, opacity: 0, duration: 0.32, ease: "power2.out" },
          "-=0.06"
        )
        .to(
          logoEl,
          {
            clipPath: "circle(78% at 50% 50%)",
            scale: 1,
            duration: 0.38,
            ease: "power3.out",
          },
          "-=0.28"
        )
        .to(
          wordmarkEl,
          { y: 0, opacity: 1, duration: 0.22, ease: "power2.out" },
          "-=0.2"
        )
        // 2. Teardrop drops & intro page sweeps upward cleanly
        .to(tipDropEl, {
          scale: 1,
          opacity: 1,
          duration: 0.16,
          ease: "power2.out",
        })
        .addLabel("lift", "+=0.03")
        .call(() => onTransitionStartRef.current?.(), [], "lift")
        .to(
          tipDropEl,
          {
            y: 36,
            scaleX: 0.8,
            scaleY: 1.25,
            opacity: 0,
            duration: 0.28,
            ease: "power2.in",
          },
          "lift"
        )
        .to(
          waveEl,
          { scaleY: 1.3, duration: 0.28, ease: "power2.in" },
          "lift"
        )
        .to(
          pageEl,
          {
            yPercent: -116,
            duration: 0.52,
            ease: "power4.inOut",
          },
          "lift+=0.05"
        );
    }, pageRef);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        window.clearTimeout(safetyTimer);
        ctx.revert();
        finish();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(safetyTimer);
      window.removeEventListener("keydown", onKeyDown);
      ctx.revert();
    };
  }, [visible, activeRun]);

  if (!visible) return null;

  return (
    <div
      ref={pageRef}
      role="dialog"
      aria-label="Black Drop Tattoo Art intro"
      onClick={() => {
        sessionStorage.setItem(SESSION_KEY, "1");
        setVisible(false);
        onCompleteRef.current();
      }}
      className="fixed inset-0 z-50 flex min-h-dvh cursor-pointer flex-col items-center justify-between overflow-x-clip bg-ink-yellow px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink-black will-change-transform sm:px-6"
    >
      {/* Top bar */}
      <div className="flex w-full max-w-6xl items-center justify-between font-mono text-[11px] uppercase tracking-[0.22em] text-ink-black/75">
        <span>Ahmedabad · Mehsana</span>
        <button
          type="button"
          onClick={() => {
            sessionStorage.setItem(SESSION_KEY, "1");
            setVisible(false);
            onCompleteRef.current();
          }}
          className="border border-ink-black/35 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-ink-black hover:bg-ink-black hover:text-ink-yellow transition"
        >
          Skip
        </button>
      </div>

      {/* Centered, pixel-aligned droplet + enlarged wordmark lockup */}
      <div className="relative flex flex-col items-center justify-center my-auto">
        <div className="relative flex h-44 w-44 items-center justify-center sm:h-64 sm:w-64">
          <svg
            ref={dropSvgRef}
            viewBox="0 0 24 36"
            aria-hidden="true"
            style={{ transform: "translateY(-220px)", opacity: 0 }}
            className="absolute z-20 h-9 w-6 text-ink-black"
          >
            <path
              d="M12 0C12 0 24 16 24 24C24 30.6274 18.6274 36 12 36C5.37258 36 0 30.6274 0 24C0 16 12 0 12 0Z"
              fill="currentColor"
            />
          </svg>

          <div
            ref={splashRingRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute z-10 h-32 w-32 rounded-full border-2 border-ink-black/60"
          />

          <div
            ref={logoMaskRef}
            style={{ clipPath: "circle(0% at 50% 50%)" }}
            className="relative z-10 h-full w-full bg-ink-yellow"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={STUDIO_BRAND.assets.logoDropPath}
              alt="Black Drop Tattoo Art"
              className="h-full w-full object-contain"
            />
          </div>

          {/* Teardrop releasing cleanly from the droplet's real bottom tip */}
          <svg
            ref={tipDropRef}
            viewBox="0 0 16 24"
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute left-[48.3%] top-[83%] z-20 h-4 w-2.5 -translate-x-1/2 text-ink-black"
          >
            <path
              d="M8 0C8 0 16 10.5 16 16C16 20.4183 12.4183 24 8 24C3.58172 24 0 20.4183 0 16C0 10.5 8 0 8 0Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Enlarged & horizontally centered wordmark (compensates 49.0% visual center & 34.8% top pad) */}
        <div
          ref={wordmarkRef}
          style={{ opacity: 0 }}
          className="-mt-10 w-56 translate-x-[1%] sm:-mt-16 sm:w-80"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={STUDIO_BRAND.assets.logoWordmarkPath}
            alt="Blackdrop Tattoo Art Studio"
            className="h-auto w-full object-contain"
          />
        </div>
      </div>

      {/* Minimal bottom cue */}
      <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-black/60">
        Custom Tattooing &amp; Body Piercing
      </div>

      {/* Fluid ink wave attached to the bottom of the rising yellow curtain */}
      <svg
        ref={waveEdgeRef}
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-full -mt-px h-16 w-full sm:h-24"
      >
        <path
          d="M0,0 L1440,0 L1440,28 C1360,36 1330,104 1280,104 C1230,104 1205,28 1100,26 C995,24 965,112 910,112 C855,112 830,30 720,30 C610,30 570,102 520,102 C470,102 440,24 335,28 C230,32 195,94 145,94 C95,94 65,28 0,32 Z"
          fill="#FEC049"
        />
      </svg>
    </div>
  );
}
