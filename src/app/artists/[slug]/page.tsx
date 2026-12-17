import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getPublicCatalog } from "@/lib/data/public-catalog";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { AssetPlaceholder } from "@/components/brand/AssetPlaceholder";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await getPublicCatalog();
  const artist = catalog.artists.find((a) => a.slug === slug);
  if (!artist) {
    return { title: "Artist Not Found" };
  }
  return {
    title: `${artist.displayName} — ${artist.roleTitle}`,
    description: `${artist.displayName} (${artist.roleTitle}) at Black Drop Tattoo Art. Specialties: ${artist.specialties.join(", ")}.`,
  };
}

export default async function ArtistDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const catalog = await getPublicCatalog();
  const artist = catalog.artists.find((a) => a.slug === slug);

  if (!artist) {
    notFound();
  }

  const artistWork = catalog.gallery.filter((g) => g.artistId === artist.id);
  const artistStudios = catalog.studios.filter(
    (s) => artist.studioIds.length === 0 || artist.studioIds.includes(s.id)
  );

  return (
    <div className="min-h-screen bg-ink-black text-ink-bone">
      <PublicNavbar logoExists={catalog.logoExists} scrolledPastHero />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 space-y-12">
        <Link
          href="/#artists"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink-muted hover:text-ink-yellow"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Artists
        </Link>

        <section className="grid gap-8 border border-ink-bone/15 bg-ink-surface p-6 sm:grid-cols-12 sm:p-10">
          <div className="sm:col-span-5">
            {artist.portraitPath ? (
              <div className="relative aspect-[4/5] w-full overflow-hidden border border-ink-bone/15 bg-ink-black">
                <Image
                  src={artist.portraitPath}
                  alt={artist.displayName}
                  fill
                  sizes="(max-width: 640px) 95vw, 420px"
                  quality={82}
                  priority
                  className={`object-cover ${
                    artist.slug === "mehul-chauhan"
                      ? "object-[36%_18%]"
                      : "object-[50%_18%]"
                  }`}
                />
              </div>
            ) : (
              <AssetPlaceholder
                label={artist.displayName}
                sublabel={`Portrait pending in /public/assets/ (${artist.artistCode})`}
              />
            )}
          </div>

          <div className="sm:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
                {artist.artistCode} · {artist.roleTitle}
              </p>
              <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl lg:text-6xl">
                {artist.displayName}
              </h1>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted mb-2">
                  Specialties
                </p>
                <div className="flex flex-wrap gap-2">
                  {artist.specialties.map((spec) => (
                    <span
                      key={spec}
                      className="border border-ink-yellow/40 bg-ink-black px-3 py-1 font-mono text-xs uppercase text-ink-yellow"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted mb-2">
                  Studio Locations
                </p>
                <ul className="space-y-1 text-sm text-ink-bone/85">
                  {artistStudios.map((st) => (
                    <li key={st.id}>{st.name}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-ink-bone/15">
              <Link
                href={`/book?artist=${artist.slug}`}
                className="inline-flex items-center gap-2 bg-ink-yellow px-6 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-ink-black hover:bg-ink-yellow-deep"
              >
                Book with {artist.displayName}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="font-display text-3xl font-extrabold uppercase">
            Approved Work ({artistWork.length})
          </h2>

          {artistWork.length === 0 ? (
            <div className="border border-ink-bone/15 bg-ink-surface p-6 text-sm text-ink-muted">
              Studio-approved work for {artist.displayName} will appear here once uploaded.
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {artistWork.map((item) => (
                <div
                  key={item.id}
                  className="border border-ink-bone/15 bg-ink-surface overflow-hidden"
                >
                  {item.imageUrl ? (
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-ink-black">
                      <Image
                        src={item.imageUrl}
                        alt={item.caption ?? artist.displayName}
                        fill
                        sizes="(max-width: 640px) 95vw, (max-width: 1024px) 48vw, 31vw"
                        quality={78}
                        loading="lazy"
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <AssetPlaceholder
                      label={item.serviceName ?? artist.displayName}
                      sublabel={item.placeholderLabel}
                    />
                  )}
                  <div className="p-4">
                    <p className="font-mono text-xs uppercase text-ink-yellow">
                      {item.serviceName ?? "Tattoo"}
                    </p>
                    {item.caption && (
                      <p className="mt-1 text-xs text-ink-bone/80">{item.caption}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
