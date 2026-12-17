import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getPublicCatalog } from "@/lib/data/public-catalog";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { BookingWizard } from "@/components/public/BookingWizard";

export const metadata: Metadata = {
  title: "Book Appointment",
  description:
    "Request a tattoo or body piercing consultation slot at Black Drop Tattoo Art in Ahmedabad or Mehsana (Asia/Kolkata IST).",
};

export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{
    studio?: string;
    artist?: string;
    service?: string;
  }>;
}) {
  const query = await searchParams;
  const [catalog, session] = await Promise.all([
    getPublicCatalog(),
    getCurrentSessionContext(),
  ]);

  const loggedInCustomer =
    session && session.profile.role === "customer"
      ? {
          fullName: session.profile.full_name,
          email: session.profile.email,
          phone: session.profile.phone,
          customerCode: session.customerCode,
        }
      : null;

  return (
    <div className="min-h-screen bg-ink-black text-ink-bone">
      <PublicNavbar logoExists={catalog.logoExists} scrolledPastHero />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16 space-y-8">
        <header className="space-y-3 border-b border-ink-bone/15 pb-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
            Asia/Kolkata (IST) Live Availability
          </p>
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">
            Book Your Session
          </h1>
          <p className="text-sm text-ink-muted">
            Select your studio, artist, style, and slot. Submitting holds the slot
            pending confirmation from our studio team. Already have a Customer ID?{" "}
            <Link href="/login" className="text-ink-yellow underline underline-offset-4">
              Log in first
            </Link>
            .
          </p>
        </header>

        <BookingWizard
          studios={catalog.studios}
          artists={catalog.artists}
          services={catalog.services}
          initialStudioSlug={query.studio}
          initialArtistSlug={query.artist}
          initialServiceSlug={query.service}
          isLiveDb={catalog.isLiveDb}
          loggedInCustomer={loggedInCustomer}
        />
      </main>
    </div>
  );
}
