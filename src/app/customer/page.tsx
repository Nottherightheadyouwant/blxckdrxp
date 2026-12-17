import React from "react";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { fetchCustomerSnapshot } from "@/lib/data/crm-snapshots";
import { CrmShell } from "@/components/crm/CrmShell";
import { CustomerDashboard } from "@/components/crm/CustomerDashboard";

export const metadata: Metadata = {
  title: "Customer Portal",
  description: "Manage your Black Drop Tattoo Art appointments, pre-visit consent, history, and aftercare.",
};

export const dynamic = "force-dynamic";

export default async function CustomerPage() {
  const ctx = await requireRole(["customer"]);
  const snapshot = await fetchCustomerSnapshot(ctx);

  return (
    <CrmShell
      role="customer"
      displayName={ctx.profile.full_name}
      accountCode={ctx.customerCode}
    >
      <CustomerDashboard
        profile={ctx.profile}
        customerCode={ctx.customerCode ?? ""}
        appointments={snapshot.appointments}
        workRecords={snapshot.workRecords}
        referenceMedia={snapshot.referenceMedia}
        workMedia={snapshot.workMedia}
      />
    </CrmShell>
  );
}
