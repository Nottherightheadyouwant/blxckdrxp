import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getAuthorizedConsentDetail } from "@/lib/data/consent";
import { CrmShell } from "@/components/crm/CrmShell";
import { ConsentWaiverForm } from "@/components/crm/ConsentWaiverForm";

export const metadata: Metadata = {
  title: "Pre-Visit Consent & Risk Waiver",
  description:
    "Review and sign your pre-visit tattoo/piercing risk acknowledgment and health consent form.",
};

export const dynamic = "force-dynamic";

export default async function CustomerConsentPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const ctx = await requireRole(["customer"]);
  const detail = await getAuthorizedConsentDetail(ctx, appointmentId);

  if (!detail) {
    notFound();
  }

  return (
    <CrmShell
      role="customer"
      displayName={ctx.profile.full_name}
      accountCode={ctx.customerCode}
    >
      <div className="mx-auto max-w-3xl">
        <ConsentWaiverForm
          portalMode="customer"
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
          existingDeclarations={detail.consentDeclarations}
        />
      </div>
    </CrmShell>
  );
}
