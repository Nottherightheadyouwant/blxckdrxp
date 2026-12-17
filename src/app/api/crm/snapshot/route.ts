import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import {
  fetchAdminSnapshot,
  fetchArtistSnapshot,
  fetchCustomerSnapshot,
} from "@/lib/data/crm-snapshots";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.must_change_password) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let snapshot: unknown;
  if (ctx.profile.role === "admin") {
    snapshot = await fetchAdminSnapshot();
  } else if (ctx.profile.role === "artist" && ctx.artistId) {
    snapshot = await fetchArtistSnapshot(ctx);
  } else if (ctx.profile.role === "customer" && ctx.customerId) {
    snapshot = await fetchCustomerSnapshot(ctx);
  } else {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(
    {
      role: ctx.profile.role,
      snapshot,
      syncedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
