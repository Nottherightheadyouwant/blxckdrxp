import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";
import { syncPastAcceptedAppointments } from "@/lib/data/appointment-lifecycle";
import {
  addDaysToIstDate,
  getIstDayBoundsUtc,
  getIstTodayString,
} from "@/lib/time/ist";
import { notifyAppointmentEvent } from "@/lib/notifications/dispatcher";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const autoCompletedCount = await syncPastAcceptedAppointments();

  const tomorrowIst = addDaysToIstDate(getIstTodayString(), 1);
  const { startIso, endIso } = getIstDayBoundsUtc(tomorrowIst);

  const admin = getSupabaseAdmin();
  const { data: appointments, error } = await admin
    .from("appointments")
    .select(
      `
      id,
      starts_at,
      customers!inner(customer_code, profiles!inner(email, full_name)),
      artists!appointments_artist_id_fkey!inner(display_name),
      studios!appointments_studio_id_fkey!inner(name),
      services!inner(name)
    `
    )
    .eq("status", "accepted")
    .is("reminder_sent_at", null)
    .gte("starts_at", startIso)
    .lt("starts_at", endIso);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let sentCount = 0;

  for (const row of appointments ?? []) {
    const customer = row.customers as unknown as {
      customer_code: string;
      profiles: { email: string; full_name: string };
    };
    const artist = row.artists as unknown as { display_name: string };
    const studio = row.studios as unknown as { name: string };
    const service = row.services as unknown as { name: string };

    await notifyAppointmentEvent({
      event: "reminder_24h",
      customerEmail: customer.profiles.email,
      customerName: customer.profiles.full_name,
      customerCode: customer.customer_code,
      studioName: studio.name,
      artistName: artist.display_name,
      serviceName: service.name,
      startsAtIso: row.starts_at,
    });

    await admin
      .from("appointments")
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq("id", row.id);

    sentCount += 1;
  }

  return NextResponse.json({
    ok: true,
    dateIst: tomorrowIst,
    sentCount,
    autoCompletedCount,
  });
}
