import React from "react";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { fetchArtistSnapshot } from "@/lib/data/crm-snapshots";
import { CrmShell } from "@/components/crm/CrmShell";
import { ArtistDashboard } from "@/components/crm/ArtistDashboard";

export const metadata: Metadata = {
  title: "Artist Portal",
  description: "Black Drop Tattoo Art artist schedule, work log, and time-off portal.",
};

export const dynamic = "force-dynamic";

export default async function ArtistPage() {
  const ctx = await requireRole(["artist"]);
  const snapshot = await fetchArtistSnapshot(ctx);

  return (
    <CrmShell
      role="artist"
      displayName={ctx.profile.full_name}
      accountCode={ctx.artistCode}
    >
      <ArtistDashboard
        artistCode={ctx.artistCode ?? ""}
        appointments={snapshot.appointments}
        customerCards={snapshot.customerCards}
        workRecords={snapshot.workRecords}
        timeOffs={snapshot.timeOffs}
        studios={snapshot.studios}
        mediaItems={snapshot.mediaItems}
      />
    </CrmShell>
  );
}
