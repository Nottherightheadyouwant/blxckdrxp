import React from "react";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { CrmShell } from "@/components/crm/CrmShell";
import { ArtistDashboard } from "@/components/crm/ArtistDashboard";

export const metadata: Metadata = {
  title: "Artist Portal",
  description: "Black Drop Tattoo Art artist schedule, work log, and time-off portal.",
};

export const dynamic = "force-dynamic";

export default async function ArtistPage() {
  const ctx = await requireRole(["artist"]);
  const ssr = await createSupabaseServerClient();
  const admin = getSupabaseAdmin();

  // Query via SSR user client so RLS strictly scopes rows to this artist
  const [
    { data: appointments },
    { data: workRecords },
    { data: timeOffs },
    { data: studios },
  ] = await Promise.all([
    ssr
      .from("appointments")
      .select(
        `
        id, customer_id, status, starts_at, ends_at, duration_minutes,
        idea_description, placement, approximate_size,
        consent_signed_at, consent_health_declarations,
        studios!appointments_studio_id_fkey!inner(name, city),
        services!inner(name)
      `
      )
      .eq("artist_id", ctx.artistId!)
      .order("starts_at", { ascending: true }),
    ssr
      .from("work_records")
      .select(
        `
        id, appointment_id, customer_id, actual_duration_minutes, amount_inr,
        artist_notes, customer_public_consent, completed_at,
        studios!inner(name),
        services!inner(name)
      `
      )
      .eq("artist_id", ctx.artistId!)
      .order("completed_at", { ascending: false }),
    ssr
      .from("time_off")
      .select("id, starts_at, ends_at, reason, status, studio_id")
      .eq("artist_id", ctx.artistId!)
      .order("starts_at", { ascending: false }),
    ssr.from("studios").select("id, name, city").eq("is_active", true),
  ]);

  // Fetch only appointment-needed customer card fields (no admin_notes or email)
  const customerIds = Array.from(
    new Set([
      ...(appointments ?? []).map((a) => a.customer_id),
      ...(workRecords ?? []).map((w) => w.customer_id),
    ])
  );

  const { data: customerCards } =
    customerIds.length > 0
      ? await ssr
          .from("artist_customer_cards")
          .select("customer_id, customer_code, full_name, phone")
          .in("customer_id", customerIds)
      : { data: [] };

  const appointmentIds = (appointments ?? []).map((a) => a.id);
  const { data: refMedia } =
    appointmentIds.length > 0
      ? await admin
          .from("media")
          .select("id, appointment_id, work_record_id, kind")
          .in("appointment_id", appointmentIds)
      : { data: [] };

  return (
    <CrmShell
      role="artist"
      displayName={ctx.profile.full_name}
      accountCode={ctx.artistCode}
    >
      <ArtistDashboard
        artistCode={ctx.artistCode ?? ""}
        appointments={(appointments ?? []) as unknown as Parameters<typeof ArtistDashboard>[0]["appointments"]}
        customerCards={customerCards ?? []}
        workRecords={(workRecords ?? []) as unknown as Parameters<typeof ArtistDashboard>[0]["workRecords"]}
        timeOffs={timeOffs ?? []}
        studios={studios ?? []}
        mediaItems={refMedia ?? []}
      />
    </CrmShell>
  );
}
