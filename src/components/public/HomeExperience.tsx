"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  ArrowRight,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Star,
} from "lucide-react";
import {
  GOOGLE_REVIEW_EXCERPTS,
  STUDIO_BRAND,
  STUDIO_CLAIMS_TO_CONFIRM,
} from "@/config/studio-config";
import type {
  PublicArtist,
  PublicGalleryItem,
  PublicService,
  PublicStudio,
} from "@/lib/data/public-catalog";
import { StudioLogo } from "@/components/brand/StudioLogo";
import { AssetPlaceholder } from "@/components/brand/AssetPlaceholder";
import { PublicNavbar } from "./PublicNavbar";
import { InkIntroOverlay } from "./InkIntroOverlay";
import { InkBleedDivider } from "./InkBleedDivider";

gsap.registerPlugin(ScrollTrigger);

interface HomeExperienceProps {
  studios: PublicStudio[];
  artists: PublicArtist[];
  services: PublicService[];
  gallery: PublicGalleryItem[];
  logoExists: boolean;
}

const PROCESS_STEPS = [
  {
    num: "01",
    title: "Consultation & Slot",
    text: "Choose your studio in Ahmedabad or Mehsana, select an artist or let us assign one, and share your idea, placement, and reference images.",
  },
  {
    num: "02",
    title: "Stencil & Placement",
    text: "Your design is fitted to anatomy on stencil paper and verified for scale, flow, and alignment before ink touches skin.",
  },
  {
    num: "03",
    title: "The Ink Session",
    text: "Unhurried execution in a calm, needle-precise studio setting with clear step-by-step communication.",
  },
  {
    num: "04",
    title: "Healing & Aftercare",
    text: "Detailed post-session care instructions accessible anytime inside your Customer ID portal.",
  },
];

export function HomeExperience({
  studios,
  artists,
  services,
  gallery,
  logoExists,
}: HomeExperienceProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroStageRef = useRef<HTMLElement | null>(null);
  const heroLogoRef = useRef<HTMLDivElement | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const [replayToken, setReplayToken] = useState(0);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  // Gallery filters
  const [artistFilter, setArtistFilter] = useState<string>("all");
  const [styleFilter, setStyleFilter] = useState<string>("all");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Pointer & touch tilt + ink ripple on hero card
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      setIntroDone(true);
      return;
    }

    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      if (heroLogoRef.current) {
        gsap.to(heroLogoRef.current, {
          scale: 0.72,
          y: -28,
          opacity: 0.85,
          ease: "none",
          scrollTrigger: {
            trigger: "#hero-stage",
            start: "top top",
            end: "bottom top",
            scrub: true,
            onUpdate: (self) => setScrolledPastHero(self.progress > 0.45),
          },
        });
      }

      gsap.utils.toArray<HTMLElement>(".ink-bleed-svg").forEach((el) => {
        gsap.fromTo(
          el,
          { scaleY: 0.65, transformOrigin: "bottom center" },
          {
            scaleY: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 95%",
              end: "top 40%",
              scrub: true,
            },
          }
        );
      });

      gsap.utils.toArray<HTMLElement>(".gallery-piece-card").forEach((card) => {
        ScrollTrigger.create({
          trigger: card,
          start: "top 75%",
          once: true,
          onEnter: () => {
            const id = card.dataset.pieceId;
            if (id) {
              setRevealedIds((prev) => ({ ...prev, [id]: true }));
            }
          },
        });
      });
    }, rootRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 8).toFixed(2)),
      ry: Number((nx * 8).toFixed(2)),
    });
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const id = Date.now();
    setRipples((prev) => [
      ...prev.slice(-3),
      { id, x: e.clientX - rect.left, y: e.clientY - rect.top },
    ]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 700);
  }

  const filteredGallery = useMemo(() => {
    return gallery.filter((item) => {
      if (artistFilter !== "all" && item.artistSlug !== artistFilter) return false;
      if (styleFilter !== "all" && item.serviceSlug !== styleFilter) return false;
      return true;
    });
  }, [gallery, artistFilter, styleFilter]);

  function handleIntroLiftStart() {
    if (!heroStageRef.current) return;
    gsap.fromTo(
      heroStageRef.current,
      { y: 56, opacity: 0.75 },
      { y: 0, opacity: 1, duration: 0.85, ease: "power3.out" }
    );
  }

  return (
    <div ref={rootRef} className="min-h-screen bg-ink-black text-ink-bone">
      <InkIntroOverlay
        logoExists={logoExists}
        forceReplayToken={replayToken}
        onTransitionStart={handleIntroLiftStart}
        onComplete={() => setIntroDone(true)}
      />

      <PublicNavbar logoExists={logoExists} scrolledPastHero={scrolledPastHero} />

      {/* 1. HERO (INK BLACK) */}
      <section
        id="hero-stage"
        ref={heroStageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
        onPointerDown={handlePointerDown}
        className="relative overflow-hidden bg-ink-black px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20"
      >
        {/* Ink ripples */}
        {ripples.map((r) => (
          <span
            key={r.id}
            aria-hidden="true"
            style={{ left: r.x, top: r.y }}
            className="pointer-events-none absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink-yellow/60 animate-ping"
          />
        ))}

        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 border border-ink-yellow/40 bg-ink-surface px-3 py-1.5 font-mono text-xs text-ink-yellow">
              <Star className="h-3.5 w-3.5 fill-ink-yellow text-ink-yellow" />
              <span>
                {STUDIO_BRAND.googleRating.score} Google Rating ({STUDIO_BRAND.googleRating.reviewCount}{" "}
                ratings · {STUDIO_BRAND.googleRating.listing}, {STUDIO_BRAND.googleRating.asOfDate})
              </span>
            </div>

            <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-tight text-ink-bone sm:text-7xl lg:text-8xl">
              Black Drop
              <span className="block text-ink-yellow">Tattoo Art</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-bone/80 sm:text-lg">
              Custom tattooing and body piercing across our{" "}
              <strong className="text-ink-bone">Ahmedabad</strong> and{" "}
              <strong className="text-ink-bone">Mehsana</strong> studios. Hand-built
              stencils, measured needlework, and private digital booking.
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <Link
                href="/book"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-ink-yellow px-7 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-ink-black transition hover:bg-ink-yellow-deep sm:w-auto"
              >
                Book Appointment
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="#gallery"
                className="inline-flex min-h-[48px] w-full items-center justify-center border border-ink-bone/25 px-6 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-ink-bone transition hover:border-ink-yellow hover:text-ink-yellow sm:w-auto"
              >
                Explore Work
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div
              ref={heroLogoRef}
              style={{
                transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: "transform 180ms ease-out",
              }}
              className={`relative flex flex-col items-center border border-ink-yellow/40 bg-ink-yellow px-8 pb-7 pt-6 text-ink-black shadow-[0_24px_80px_rgba(254,192,73,0.16)] sm:px-10 sm:pb-8 sm:pt-8 transition-opacity duration-500 ${
                introDone ? "opacity-100" : "opacity-90"
              }`}
            >
              <a
                href="#artists"
                aria-label="Black Drop Tattoo Art — Meet the artists"
                className="block focus:outline-none focus:ring-2 focus:ring-ink-black"
              >
                <StudioLogo
                  logoExists={logoExists}
                  size="lg"
                  withDrips
                  showWordmark
                />
              </a>
              <div className="mt-5 flex w-full items-center justify-between gap-2 border-t border-ink-black/20 pt-3.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-black/75">
                <span>Ahmedabad · Mehsana</span>
                <button
                  type="button"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: "instant" });
                    setReplayToken((n) => n + 1);
                  }}
                  className="underline underline-offset-4 hover:text-ink-black"
                >
                  Replay Drop
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <InkBleedDivider from="black" to="yellow" />

      {/* 2. ARTISTS (BRAND AMBER YELLOW) */}
      <section
        id="artists"
        className="bg-ink-yellow px-4 py-16 text-ink-black sm:px-6 sm:py-24"
      >
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink-black/20 pb-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-ink-black/75">
                Studio Roster
              </p>
              <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
                The Artists
              </h2>
            </div>
            <p className="max-w-md text-sm font-medium text-ink-black/80">
              Select either artist directly when booking, or choose &ldquo;No
              preference&rdquo; to see combined studio availability.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            {artists.map((artist) => (
              <article
                key={artist.id}
                className="group border border-ink-black/25 bg-ink-bone text-ink-black"
              >
                <div className="grid sm:grid-cols-5">
                  <div className="sm:col-span-2 relative aspect-[4/5] overflow-hidden bg-ink-black">
                    {artist.portraitPath ? (
                      <Image
                        src={artist.portraitPath}
                        alt={artist.displayName}
                        fill
                        sizes="(max-width: 640px) 95vw, 280px"
                        quality={80}
                        loading="lazy"
                        className={`object-cover transition duration-500 group-hover:scale-[1.03] ${
                          artist.slug === "mehul-chauhan"
                            ? "object-[36%_18%]"
                            : "object-[50%_18%]"
                        }`}
                      />
                    ) : (
                      <AssetPlaceholder
                        label={artist.displayName}
                        sublabel={`Portrait pending in /public/assets/ (${artist.artistCode})`}
                        variant="stencil"
                      />
                    )}
                  </div>
                  <div className="flex flex-col justify-between p-6 sm:col-span-3">
                    <div>
                      <span className="font-mono text-xs uppercase tracking-widest text-ink-black/65">
                        {artist.artistCode} · {artist.roleTitle}
                      </span>
                      <h3 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-tight">
                        {artist.displayName}
                      </h3>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {artist.specialties.map((spec) => (
                          <span
                            key={spec}
                            className="border border-ink-black/25 bg-ink-yellow/40 px-2.5 py-0.5 font-mono text-[11px] uppercase"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3 border-t border-ink-black/15 pt-4">
                      <Link
                        href={`/artists/${artist.slug}`}
                        className="font-mono text-xs font-bold uppercase tracking-wider underline underline-offset-4 hover:text-ink-black/70"
                      >
                        Artist Page
                      </Link>
                      <Link
                        href={`/book?artist=${artist.slug}`}
                        className="ml-auto bg-ink-black px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-ink-yellow hover:bg-ink-surface"
                      >
                        Book {artist.displayName.split(" ")[0]}
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <InkBleedDivider from="yellow" to="black" />

      {/* 3. SERVICES (INK BLACK) */}
      <section id="services" className="bg-ink-black px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="border-b border-ink-bone/15 pb-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
              Disciplines
            </p>
            <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
              Services
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((service, index) => (
              <div
                key={service.id}
                className="flex flex-col justify-between border border-ink-bone/15 bg-ink-surface p-5 transition hover:border-ink-yellow"
              >
                <div>
                  <span className="font-mono text-xs text-ink-yellow">
                    0{index + 1}
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-bold uppercase tracking-tight">
                    {service.name}
                  </h3>
                  <p className="mt-2 font-mono text-xs text-ink-muted">
                    Consultation slot base: {service.defaultDurationMinutes} min
                  </p>
                </div>
                <Link
                  href={`/book?service=${service.slug}`}
                  className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ink-yellow hover:underline"
                >
                  Request slot <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. STENCIL-TO-PHOTO GALLERY (INK BLACK / STENCIL ACCENT) */}
      <section
        id="gallery"
        className="border-t border-ink-bone/15 bg-ink-surface px-4 py-16 sm:px-6 sm:py-24"
      >
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
                Studio Approved Portfolio
              </p>
              <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
                Stencil to Skin
              </h2>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
              <select
                id="gallery-artist-filter"
                name="artistFilter"
                aria-label="Filter gallery by artist"
                value={artistFilter}
                onChange={(e) => setArtistFilter(e.target.value)}
                className="min-h-[44px] w-full border border-ink-bone/20 bg-ink-black px-3 py-2 font-mono text-base text-ink-bone sm:w-auto sm:text-xs"
              >
                <option value="all">All Artists</option>
                {artists.map((a) => (
                  <option key={a.id} value={a.slug}>
                    {a.displayName}
                  </option>
                ))}
              </select>

              <select
                id="gallery-style-filter"
                name="styleFilter"
                aria-label="Filter gallery by style"
                value={styleFilter}
                onChange={(e) => setStyleFilter(e.target.value)}
                className="min-h-[44px] w-full border border-ink-bone/20 bg-ink-black px-3 py-2 font-mono text-base text-ink-bone sm:w-auto sm:text-xs"
              >
                <option value="all">All Styles</option>
                {services.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredGallery.length === 0 ? (
            <div className="border border-ink-bone/15 bg-ink-black p-8 text-center space-y-4">
              <p className="font-mono text-sm text-ink-muted">
                No pieces match this filter yet. View all studio work or try another
                filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setArtistFilter("all");
                  setStyleFilter("all");
                }}
                className="bg-ink-yellow px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-ink-black hover:bg-ink-yellow-deep"
              >
                Show All Studio Work
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGallery.map((piece) => {
              const isRevealed = Boolean(revealedIds[piece.id]);
              return (
                <article
                  key={piece.id}
                  data-piece-id={piece.id}
                  className="gallery-piece-card group border border-ink-bone/15 bg-ink-black"
                >
                  <div className="relative aspect-[4/5] overflow-hidden stencil-paper-grid">
                    {piece.imageUrl ? (
                      <>
                        {piece.stencilUrl && (
                          <Image
                            src={piece.stencilUrl}
                            alt={`Stencil for ${piece.caption ?? "tattoo piece"}`}
                            fill
                            sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 31vw"
                            quality={72}
                            loading="lazy"
                            className="object-cover opacity-90"
                          />
                        )}
                        <Image
                          src={piece.imageUrl}
                          alt={piece.caption ?? "Studio tattoo work"}
                          fill
                          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 31vw"
                          quality={78}
                          loading="lazy"
                          style={{
                            clipPath:
                              isRevealed || !piece.stencilUrl
                                ? "inset(0 0 0% 0)"
                                : "inset(0 0 100% 0)",
                          }}
                          className="gallery-photo-reveal relative z-10 object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      </>
                    ) : (
                      <div
                        style={{
                          clipPath: isRevealed
                            ? "inset(0 0 0% 0)"
                            : "inset(0 0 12% 0)",
                        }}
                        className="gallery-photo-reveal h-full w-full"
                      >
                        <AssetPlaceholder
                          label={piece.serviceName ?? "Approved Tattoo"}
                          sublabel={
                            piece.placeholderLabel ??
                            "Upload approved studio photos via /admin or /public/assets/"
                          }
                        />
                      </div>
                    )}

                    {piece.stencilUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((p) => ({ ...p, [piece.id]: !isRevealed }))
                        }
                        className="absolute bottom-2 right-2 z-20 border border-ink-bone/30 bg-ink-black/85 px-2.5 py-1 font-mono text-[10px] uppercase text-ink-yellow"
                      >
                        {isRevealed ? "Show Stencil" : "Reveal Ink"}
                      </button>
                    )}
                  </div>

                  <div className="p-4 space-y-1">
                    <p className="font-mono text-[11px] uppercase text-ink-yellow">
                      {piece.serviceName ?? "Custom"} ·{" "}
                      {piece.artistName ?? "Black Drop"}
                    </p>
                    {piece.caption && (
                      <p className="text-xs text-ink-bone/80 line-clamp-2">
                        {piece.caption}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </div>
      </section>
      <section className="border-t border-ink-bone/15 bg-ink-black px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
              Studio Workflow
            </p>
            <h2 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
              Process
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {PROCESS_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="border border-ink-bone/15 bg-ink-surface p-5 space-y-2"
                >
                  <span className="font-mono text-xs text-ink-yellow">
                    {step.num}
                  </span>
                  <h3 className="font-display text-xl font-bold uppercase">
                    {step.title}
                  </h3>
                  <p className="text-sm text-ink-bone/80">{step.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 border border-ink-bone/15 bg-ink-surface p-6 space-y-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
              Hygiene &amp; Aftercare
            </p>
            <h2 className="font-display text-3xl font-extrabold uppercase">
              Aftercare Essentials
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-ink-bone/85">
              <li>Follow the specific wrap timing given by your artist at checkout.</li>
              <li>Wash gently with lukewarm water and mild fragrance-free soap.</li>
              <li>Keep healing skin clean, lightly moisturized, and out of direct sun or pools.</li>
              <li>Full post-session notes stay saved in your Customer ID portal.</li>
            </ul>

            <div className="border-t border-ink-bone/15 pt-4 space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Studio Hygiene &amp; Standards
              </p>
              <div className="flex flex-wrap gap-2">
                {STUDIO_CLAIMS_TO_CONFIRM.claims.map((claim) => (
                  <span
                    key={claim.id}
                    className="border border-ink-yellow/35 bg-ink-black px-2.5 py-1 font-mono text-[11px] text-ink-bone"
                  >
                    {claim.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <InkBleedDivider from="black" to="yellow" />

      {/* 6. GOOGLE REVIEW EXCERPTS (YELLOW) */}
      <section className="bg-ink-yellow px-4 py-16 text-ink-black sm:px-6 sm:py-20">
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink-black/20 pb-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-ink-black/75">
                From Google reviews
              </p>
              <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
                {STUDIO_BRAND.googleRating.score} ★ · {STUDIO_BRAND.googleRating.reviewCount} Ratings
              </h2>
            </div>
            <p className="font-mono text-xs text-ink-black/75">
              {STUDIO_BRAND.googleRating.listing} · {STUDIO_BRAND.googleRating.asOfDate}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {GOOGLE_REVIEW_EXCERPTS.map((quote) => (
              <blockquote
                key={quote}
                className="flex flex-col justify-between border border-ink-black/25 bg-ink-bone p-6"
              >
                <p className="font-display text-2xl font-bold leading-snug text-ink-black">
                  &ldquo;{quote}&rdquo;
                </p>
                <footer className="mt-4 font-mono text-[11px] uppercase tracking-wider text-ink-black/65">
                  From Google reviews
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      <InkBleedDivider from="yellow" to="black" />

      {/* 7. BOTH STUDIOS WITH MAPS */}
      <section id="studios" className="bg-ink-black px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="border-b border-ink-bone/15 pb-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
              Two Locations in Gujarat
            </p>
            <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
              Studios &amp; Maps
            </h2>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            {studios.map((studio) => {
              const mapEmbedSrc =
                studio.latitude && studio.longitude
                  ? `https://maps.google.com/maps?q=${studio.latitude},${studio.longitude}&z=15&output=embed`
                  : `https://maps.google.com/maps?q=${encodeURIComponent(
                      studio.address
                    )}&z=15&output=embed`;

              const directionsHref =
                studio.latitude && studio.longitude
                  ? `https://www.google.com/maps/search/?api=1&query=${studio.latitude},${studio.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      studio.address
                    )}`;

              return (
                <article
                  key={studio.id}
                  className="border border-ink-bone/15 bg-ink-surface overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-6 space-y-3">
                    <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
                      <MapPin className="h-4 w-4" />
                      {studio.city}
                    </div>
                    <h3 className="font-display text-3xl font-bold uppercase">
                      {studio.name}
                    </h3>
                    <p className="text-sm text-ink-bone/85">{studio.address}</p>
                    {studio.latitude && studio.longitude && (
                      <p className="font-mono text-xs text-ink-muted">
                        Coordinates: {studio.latitude}, {studio.longitude}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 font-mono text-xs text-ink-bone/85">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-ink-yellow" />
                        <a
                          href="tel:+919313022010"
                          className="hover:text-ink-yellow underline underline-offset-2"
                        >
                          93130 22010
                        </a>
                        <span className="text-ink-muted">/</span>
                        <a
                          href="tel:+918866274149"
                          className="hover:text-ink-yellow underline underline-offset-2"
                        >
                          88662 74149
                        </a>
                      </span>
                      <a
                        href={`mailto:${STUDIO_BRAND.email}`}
                        className="inline-flex items-center gap-1.5 hover:text-ink-yellow underline underline-offset-2"
                      >
                        <Mail className="h-3.5 w-3.5 text-ink-yellow" />
                        {STUDIO_BRAND.email}
                      </a>
                    </div>
                  </div>

                  <div className="border-t border-ink-bone/15">
                    <LazyStudioMap
                      title={`${studio.name} Map`}
                      src={mapEmbedSrc}
                      studioCity={studio.city}
                    />
                    <div className="flex items-center justify-between bg-ink-black px-5 py-3">
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase text-ink-yellow hover:underline"
                      >
                        Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <Link
                        href={`/book?studio=${studio.slug}`}
                        className="font-mono text-xs uppercase text-ink-bone hover:text-ink-yellow"
                      >
                        Book {studio.city} →
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-ink-bone/15 bg-ink-black px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div className="space-y-3">
              <a href="#hero-stage" className="inline-flex items-center gap-3 group">
                <div className="bg-ink-yellow p-1">
                  <StudioLogo logoExists={logoExists} size="sm" />
                </div>
                <span className="font-display text-xl font-extrabold uppercase text-ink-yellow group-hover:underline">
                  {STUDIO_BRAND.name}
                </span>
              </a>
              <div className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs text-ink-muted">
                <a
                  href={`mailto:${STUDIO_BRAND.email}`}
                  className="inline-flex items-center gap-1.5 hover:text-ink-yellow"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {STUDIO_BRAND.email}
                </a>
                <a
                  href="tel:+919313022010"
                  className="inline-flex items-center gap-1.5 hover:text-ink-yellow"
                >
                  <Phone className="h-3.5 w-3.5" />
                  93130 22010
                </a>
                <a
                  href="tel:+918866274149"
                  className="inline-flex items-center gap-1.5 hover:text-ink-yellow"
                >
                  <Phone className="h-3.5 w-3.5" />
                  88662 74149
                </a>
                <a
                  href={STUDIO_BRAND.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-ink-yellow"
                >
                  <Instagram className="h-3.5 w-3.5" />
                  {STUDIO_BRAND.instagramHandle}
                </a>
              </div>
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs uppercase tracking-wider text-ink-muted"
            >
              <Link href="/#artists" className="hover:text-ink-yellow">
                Artists
              </Link>
              <Link href="/#services" className="hover:text-ink-yellow">
                Services
              </Link>
              <Link href="/#gallery" className="hover:text-ink-yellow">
                Gallery
              </Link>
              <Link href="/#studios" className="hover:text-ink-yellow">
                Studios
              </Link>
              <Link href="/book" className="hover:text-ink-yellow">
                Book
              </Link>
              <Link href="/login" className="hover:text-ink-yellow">
                Portal Login
              </Link>
              <Link href="/privacy" className="hover:text-ink-yellow">
                Privacy &amp; DPDP
              </Link>
            </nav>
          </div>

          <div className="flex flex-col justify-between gap-2 border-t border-ink-bone/10 pt-5 font-mono text-[11px] text-ink-muted sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} {STUDIO_BRAND.name}. All rights reserved.</p>
            <p>18+ studio policy · Valid government photo ID required at appointment</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LazyStudioMap({
  title,
  src,
  studioCity,
}: {
  title: string;
  src: string;
  studioCity: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || shouldLoad) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "450px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <div
      ref={hostRef}
      className="h-56 w-full bg-ink-black/70 flex items-center justify-center"
    >
      {shouldLoad ? (
        <iframe
          title={title}
          src={src}
          loading="lazy"
          className="h-56 w-full border-0 grayscale contrast-125"
        />
      ) : (
        <button
          type="button"
          onClick={() => setShouldLoad(true)}
          className="border border-ink-bone/20 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-muted hover:border-ink-yellow hover:text-ink-yellow"
        >
          Load {studioCity} Map
        </button>
      )}
    </div>
  );
}
