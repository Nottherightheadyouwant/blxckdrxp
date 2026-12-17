import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { CrmShell } from "@/components/crm/CrmShell";
import { ConsentWaiverForm } from "@/components/crm/ConsentWaiverForm";

export const metadata: Metadata = {
  title: "Pre-Visit Consent & Risk Waiver",
  description: "Review and sign your pre-visit tattoo/piercing risk acknowledgment and health consent form.",
};

export const dynamic = "force-dynamic";

export default async function CustomerConsentPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const ctx = await requireRole(["customer"]);
  const admin = getSupabaseAdmin();

  const { data: appt } = await admin
    .from("appointments")
    .select(
      `
      id, customer_id, starts_at, status,
      consent_signed_at, consent_signature_name, consent_signature_data,
      consent_version, consent_health_declarations,
      artists!appointments_artist_id_fkey!inner(display_name),
      studios!appointments_studio_id_fkey!inner(name),
      services!inner(name)
    `
    )
    .eq("id", appointmentId)
    .eq("customer_id", ctx.customerId!)
    .maybeSingle();

  if (!appt) {
    notFound();
  }

  const artist = appt.artists as unknown as { display_name: string };
  const studio = appt.studios as unknown as { name: string };
  const service = appt.services as unknown as { name: string };

  return (
    <CrmShell
      role="customer"
      displayName={ctx.profile.full_name}
      accountCode={ctx.customerCode}
    >
      <div className="mx-auto max-w-3xl">
        <ConsentWaiverForm
          appointmentId={appt.id}
          customerName={ctx.profile.full_name}
          customerCode={ctx.customerCode ?? ""}
          serviceName={service.name}
          artistName={artist.display_name}
          studioName={studio.name}
          startsAtIso={appt.starts_at}
          existingSignedAt={appt.consent_signed_at}
          existingSignatureName={appt.consent_signature_name}
          existingSignatureData={appt.consent_signature_data}
          existingVersion={appt.consent_version}
          existingDeclarations={
            appt.consent_health_declarations as Record<string, unknown> | null
          }
        />
      </div>
    </CrmShell>
  );
}
