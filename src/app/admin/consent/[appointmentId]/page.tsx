import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getAuthorizedConsentDetail } from "@/lib/data/consent";
import { CrmShell } from "@/components/crm/CrmShell";
import { ConsentWaiverForm } from "@/components/crm/ConsentWaiverForm";

export const metadata: Metadata = {
  title: "Admin Consent & Waiver Record",
  description:
    "View, print, or collect pre-visit tattoo/piercing risk acknowledgment and health consent.",
};

export const dynamic = "force-dynamic";

export default async function AdminConsentPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const ctx = await requireRole(["admin"]);
  const detail = await getAuthorizedConsentDetail(ctx, appointmentId);

  if (!detail) {
    notFound();
  }

  return (
    <CrmShell role="admin" displayName={ctx.profile.full_name} accountCode="ADMIN">
      <div className="mx-auto max-w-3xl">
        <ConsentWaiverForm
          portalMode="admin"
          appointmentId={detail.appointmentId}
          customerName={detail.customerName}
          customerCode={detail.customerCode}
          serviceName={detail.serviceName}
          artistName={detail.artistName}
          studioName={detail.studioName}
          startsAtIso={detail.startsAtIso}
          existingSignedAt={detail.consentSignedAt}
          existingSignatureName={detail.consentSignatureName}
          existingSignatureData={detail.consentSignatureData}
          existingVersion={detail.consentVersion}
          existingIp={detail.consentIp}
          existingDeclarations={detail.consentDeclarations}
        />
      </div>
    </CrmShell>
  );
}
