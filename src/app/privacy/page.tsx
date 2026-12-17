import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { STUDIO_BRAND, STUDIOS_CONFIG } from "@/config/studio-config";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { DeletionRequestForm } from "@/components/privacy/DeletionRequestForm";

export const metadata: Metadata = {
  title: "Privacy Policy & DPDP Rights",
  description:
    "How Black Drop Tattoo Art collects, protects, and deletes personal booking, health-consent, and studio photo data under India's DPDP Act, 2023.",
};

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const session = await getCurrentSessionContext();

  return (
    <div className="min-h-screen bg-ink-black text-ink-bone px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between border-b border-ink-bone/15 pb-4">
          <Link
            href="/"
            className="font-mono text-xs uppercase tracking-widest text-ink-yellow hover:underline"
          >
            ← Black Drop Tattoo Art
          </Link>
          <Link
            href="/login"
            className="font-mono text-xs uppercase tracking-widest text-ink-muted hover:text-ink-bone"
          >
            Account Login
          </Link>
        </div>

        <header>
          <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
            Digital Personal Data Protection (DPDP Act, 2023 · India)
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
            Privacy, Consent &amp; Data Deletion
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Data Fiduciary:{" "}
            <strong className="text-ink-bone">{STUDIO_BRAND.name}</strong> ·{" "}
            {STUDIOS_CONFIG[0].address} · Email:{" "}
            <a
              href={`mailto:${STUDIO_BRAND.email}`}
              className="text-ink-yellow underline underline-offset-2"
            >
              {STUDIO_BRAND.email}
            </a>{" "}
            · Phone:{" "}
            <a
              href={`tel:+91${STUDIO_BRAND.phones[0].replace(/\s/g, "")}`}
              className="text-ink-bone underline underline-offset-2"
            >
              {STUDIO_BRAND.phones[0]}
            </a>
          </p>
        </header>

        <section className="space-y-4 border border-ink-bone/15 bg-ink-surface p-6 text-sm leading-relaxed text-ink-bone/90">
          <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
            1. What Personal Data We Collect &amp; Why
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-ink-bone/85">
            <li>
              <strong>Identity &amp; Contact:</strong> Full name, email address, and
              phone number to manage appointments, send booking updates/24-hour
              reminders, and issue your permanent Customer ID (e.g.{" "}
              <code>BD-C-00001</code>).
            </li>
            <li>
              <strong>Age Eligibility (18+):</strong> Confirmation during booking and
              in-studio valid government photo ID check. We do not knowingly process
              bookings for minors.
            </li>
            <li>
              <strong>Pre-Visit Risk &amp; Health Disclosures:</strong> Electronic
              consent signatures, timestamps, IP audit logs, and any optional allergy or
              health notes you disclose so your artist can run a safe session.
            </li>
            <li>
              <strong>Reference &amp; Session Media:</strong> Design references and
              completed tattoo photographs are stored in private buckets and accessed
              only via short-lived signed URLs by you, studio admins, and your
              assigned artist. Completed photos are{" "}
              <strong>never published to the public gallery</strong> without your
              explicit consent.
            </li>
          </ul>
        </section>

        <section className="space-y-4 border border-ink-bone/15 bg-ink-surface p-6 text-sm leading-relaxed text-ink-bone/90">
          <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
            2. Studio Terms, Bookings &amp; Third-Party Processors
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-ink-bone/85">
            <li>
              <strong>Slot Holds &amp; No Online Payment:</strong> Submitting a booking
              creates a pending request that holds the slot until confirmed by studio
              staff. No online payments are collected on this website; final quotes and
              payments are handled directly at the studio.
            </li>
            <li>
              <strong>Security &amp; Access Controls:</strong> Passwords are managed
              solely by Supabase Auth and cannot be viewed by studio staff. Every
              database table enforces Row Level Security (RLS) so customers see only
              their own data and artists see only appointments assigned to them.
            </li>
            <li>
              <strong>Infrastructure Sub-Processors:</strong> Encrypted data,
              authentication, and private files are hosted on{" "}
              <strong>Supabase</strong>; the web application is served via{" "}
              <strong>Vercel</strong>; and optional transactional booking emails are
              delivered via <strong>Resend</strong>. We never sell or rent personal
              data.
            </li>
          </ul>
        </section>

        <section className="space-y-4 border border-ink-bone/15 bg-ink-surface p-6 text-sm leading-relaxed text-ink-bone/90">
          <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
            3. Retention, Your Rights &amp; Grievance Redressal
          </h2>
          <p className="text-ink-bone/85">
            We retain appointment and signed consent records only as long as necessary
            for studio safety, aftercare support, and applicable legal obligations.
            Under the DPDP Act, 2023, you have the right to access your personal data,
            request corrections, withdraw consent, or request erasure. For any privacy
            grievance, contact{" "}
            <a
              href={`mailto:${STUDIO_BRAND.email}`}
              className="text-ink-yellow underline"
            >
              {STUDIO_BRAND.email}
            </a>{" "}
            or call{" "}
            <a
              href={`tel:+91${STUDIO_BRAND.phones[0].replace(/\s/g, "")}`}
              className="text-ink-bone underline"
            >
              {STUDIO_BRAND.phones[0]}
            </a>{" "}
            (we acknowledge requests within 7 business days).
          </p>
        </section>

        <section className="space-y-4 border border-ink-bone/15 bg-ink-surface p-6">
          <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
            4. Request Account Deletion
          </h2>
          <p className="text-sm text-ink-bone/85">
            Submit an authenticated DPDP deletion request below (or from your Customer
            Portal). Pending requests are logged and processed by the studio
            administrator.
          </p>

          {session ? (
            <DeletionRequestForm
              currentStatus={session.profile.deletion_status}
              requestedAt={session.profile.deletion_requested_at}
            />
          ) : (
            <div className="border border-ink-bone/15 bg-ink-black p-4 text-sm text-ink-muted">
              To submit an authenticated deletion request,{" "}
              <Link href="/login" className="text-ink-yellow underline">
                sign in with your Customer ID or email
              </Link>{" "}
              and return here or use your Customer Dashboard, or email{" "}
              <a href={`mailto:${STUDIO_BRAND.email}`} className="text-ink-bone underline">
                {STUDIO_BRAND.email}
              </a>
              .
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
