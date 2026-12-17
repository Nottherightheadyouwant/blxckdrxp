import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET() {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = getSupabaseAdmin();
  const [{ data: appointments }, { data: workRecords }, { data: artists }] =
    await Promise.all([
      admin.from("appointments").select("id, status, artist_id, studio_id"),
      admin
        .from("work_records")
        .select("id, artist_id, amount_inr, actual_duration_minutes, completed_at"),
      admin.from("artists").select("id, display_name, artist_code"),
    ]);

  const statusCounts: Record<string, number> = {};
  for (const a of appointments ?? []) {
    statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
  }

  let totalRevenueInr = 0;
  let totalCompletedMinutes = 0;
  const perArtist = new Map<
    string,
    {
      artistId: string;
      artistCode: string;
      displayName: string;
      bookings: number;
      completedCount: number;
      revenueInr: number;
      minutesWorked: number;
    }
  >();

  for (const ar of artists ?? []) {
    perArtist.set(ar.id, {
      artistId: ar.id,
      artistCode: ar.artist_code,
      displayName: ar.display_name,
      bookings: 0,
      completedCount: 0,
      revenueInr: 0,
      minutesWorked: 0,
    });
  }

  for (const a of appointments ?? []) {
    const entry = perArtist.get(a.artist_id);
    if (entry) entry.bookings += 1;
  }

  for (const w of workRecords ?? []) {
    const amount = Number(w.amount_inr || 0);
    totalRevenueInr += amount;
    totalCompletedMinutes += w.actual_duration_minutes || 0;
    const entry = perArtist.get(w.artist_id);
    if (entry) {
      entry.completedCount += 1;
      entry.revenueInr += amount;
      entry.minutesWorked += w.actual_duration_minutes || 0;
    }
  }

  return NextResponse.json({
    totalBookings: appointments?.length ?? 0,
    statusCounts,
    completedCount: workRecords?.length ?? 0,
    totalRevenueInr,
    totalCompletedMinutes,
    perArtist: Array.from(perArtist.values()),
  });
}
