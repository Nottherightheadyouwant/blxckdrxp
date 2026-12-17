import React from "react";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { CrmShell } from "@/components/crm/CrmShell";
import { CustomerDashboard } from "@/components/crm/CustomerDashboard";

export const metadata: Metadata = {
  title: "Customer Portal",
  description: "Manage your Black Drop Tattoo Art appointments, pre-visit consent, history, and aftercare.",
};

export const dynamic = "force-dynamic";

export default async function CustomerPage() {
  const ctx = await requireRole(["customer"]);
  const admin = getSupabaseAdmin();

  const [{ data: appointments }, { data: workRecords }, { data: mediaRows }] =
    await Promise.all([
      admin
        .from("appointments")
        .select(
          `
          id, status, starts_at, ends_at, duration_minutes, idea_description, placement, approximate_size,
          proposed_starts_at, proposed_ends_at, cancellation_reason,
          consent_signed_at, consent_signature_name,
          artists!appointments_artist_id_fkey!inner(display_name, artist_code),
          studios!appointments_studio_id_fkey!inner(name, city, address),
          services!inner(name)
        `
        )
        .eq("customer_id", ctx.customerId!)
        .order("starts_at", { ascending: false }),
      admin
        .from("work_records")
        .select(
          `
          id, actual_duration_minutes, amount_inr, artist_notes, customer_public_consent, completed_at,
          artists!inner(display_name),
          studios!inner(name),
          services!inner(name)
        `
        )
        .eq("customer_id", ctx.customerId!)
        .order("completed_at", { ascending: false }),
      admin
        .from("media")
        .select("id, kind, appointment_id, work_record_id, caption")
        .eq("uploaded_by", ctx.userId)
        .order("created_at", { ascending: false }),
    ]);

  // Also fetch any work photos tied to customer's work_records
  const workRecordIds = (workRecords ?? []).map((w) => w.id);
  const { data: workPhotos } =
    workRecordIds.length > 0
      ? await admin
          .from("media")
          .select("id, kind, work_record_id, caption")
          .in("work_record_id", workRecordIds)
      : { data: [] };

  return (
    <CrmShell
      role="customer"
      displayName={ctx.profile.full_name}
      accountCode={ctx.customerCode}
    >
      <CustomerDashboard
        profile={ctx.profile}
        customerCode={ctx.customerCode ?? ""}
        appointments={(appointments ?? []) as unknown as Parameters<typeof CustomerDashboard>[0]["appointments"]}
        workRecords={(workRecords ?? []) as unknown as Parameters<typeof CustomerDashboard>[0]["workRecords"]}
        referenceMedia={mediaRows ?? []}
        workMedia={workPhotos ?? []}
      />
    </CrmShell>
  );
}
