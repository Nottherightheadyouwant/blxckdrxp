import React from "react";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { fetchAdminSnapshot } from "@/lib/data/crm-snapshots";
import { CrmShell } from "@/components/crm/CrmShell";
import { AdminDashboard } from "@/components/crm/AdminDashboard";

export const metadata: Metadata = {
  title: "Admin CRM",
  description: "Black Drop Tattoo Art studio administration and scheduling CRM.",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const ctx = await requireRole(["admin"]);
  const snapshot = await fetchAdminSnapshot();

  return (
    <CrmShell role="admin" displayName={ctx.profile.full_name} accountCode="ADMIN">
      <AdminDashboard
        appointments={snapshot.appointments}
        customers={snapshot.customers}
        artists={snapshot.artists}
        studios={snapshot.studios}
        services={snapshot.services}
        workingHours={snapshot.workingHours}
        timeOffs={snapshot.timeOffs}
        workRecords={snapshot.workRecords}
        mediaRows={snapshot.mediaRows}
        auditLogs={snapshot.auditLogs}
      />
    </CrmShell>
  );
}
