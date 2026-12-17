import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";
import {
  computeAvailableSlotsForDate,
  type ArtistAvailabilityInput,
} from "@/lib/booking/availability";
import {
  addDaysToIstDate,
  getIstDayBoundsUtc,
  getIstTodayString,
  getIstWeekdayNumber,
} from "@/lib/time/ist";
import { istDateSchema } from "@/lib/validation/schemas";
import type { AppointmentStatus, StudioHoursMap } from "@/types/database";

const querySchema = z.object({
  studioId: z.string().uuid(),
  artistId: z.union([z.string().uuid(), z.literal("no_preference")]),
  serviceId: z.string().uuid(),
  date: istDateSchema,
});

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment is not configured." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    studioId: searchParams.get("studioId"),
    artistId: searchParams.get("artistId") || "no_preference",
    serviceId: searchParams.get("serviceId"),
    date: searchParams.get("date"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid availability query" },
      { status: 400 }
    );
  }

  const { studioId, artistId, serviceId, date } = parsed.data;
  const todayIst = getIstTodayString();
  if (date < todayIst || date > addDaysToIstDate(todayIst, 90)) {
    return NextResponse.json({ slots: [] });
  }

  const admin = getSupabaseAdmin();

  const [{ data: studio }, { data: service }] = await Promise.all([
    admin
      .from("studios")
      .select("id, hours, is_active")
      .eq("id", studioId)
      .maybeSingle(),
    admin
      .from("services")
      .select("id, default_duration_minutes, is_active")
      .eq("id", serviceId)
      .maybeSingle(),
  ]);

  if (!studio || !studio.is_active || !service || !service.is_active) {
    return NextResponse.json({ slots: [] });
  }

  // Find eligible artists at this studio
  let artistIds: string[] = [];
  if (artistId === "no_preference") {
    const { data: links } = await admin
      .from("artist_studios")
      .select("artist_id")
      .eq("studio_id", studioId);
    artistIds = (links ?? []).map((l) => l.artist_id);
  } else {
    const { data: link } = await admin
      .from("artist_studios")
      .select("artist_id")
      .eq("studio_id", studioId)
      .eq("artist_id", artistId)
      .maybeSingle();
    if (link) {
      artistIds = [link.artist_id];
    }
  }

  if (artistIds.length === 0) {
    return NextResponse.json({ slots: [] });
  }

  const { data: activeArtists } = await admin
    .from("artists")
    .select("id, display_name")
    .in("id", artistIds)
    .eq("is_active", true);

  if (!activeArtists || activeArtists.length === 0) {
    return NextResponse.json({ slots: [] });
  }

  const activeArtistIds = activeArtists.map((a) => a.id);
  const weekday = getIstWeekdayNumber(date);
  const { startIso, endIso } = getIstDayBoundsUtc(date);

  const [{ data: workingRows }, { data: timeOffRows }, { data: apptRows }] =
    await Promise.all([
      admin
        .from("working_hours")
        .select("artist_id, start_time, end_time, is_working")
        .eq("studio_id", studioId)
        .eq("day_of_week", weekday)
        .in("artist_id", activeArtistIds),
      admin
        .from("time_off")
        .select("artist_id, starts_at, ends_at, status")
        .in("artist_id", activeArtistIds)
        .eq("status", "approved")
        .lt("starts_at", endIso)
        .gt("ends_at", startIso),
      admin
        .from("appointments")
        .select("artist_id, starts_at, ends_at, status")
        .in("artist_id", activeArtistIds)
        .in("status", ["pending", "accepted", "reschedule_proposed"])
        .lt("starts_at", endIso)
        .gt("ends_at", startIso),
    ]);

  const inputs: ArtistAvailabilityInput[] = activeArtists.map((artist) => {
    const wh = (workingRows ?? []).find((w) => w.artist_id === artist.id);
    return {
      artistId: artist.id,
      displayName: artist.display_name,
      workingStart: wh?.start_time ?? null,
      workingEnd: wh?.end_time ?? null,
      isWorking: wh?.is_working ?? false,
      timeOffs: (timeOffRows ?? []).filter((t) => t.artist_id === artist.id),
      appointments: (apptRows ?? [])
        .filter((a) => a.artist_id === artist.id)
        .map((a) => ({
          starts_at: a.starts_at,
          ends_at: a.ends_at,
          status: a.status as AppointmentStatus,
        })),
    };
  });

  const slots = computeAvailableSlotsForDate({
    date,
    studioHours: studio.hours as StudioHoursMap,
    durationMinutes: service.default_duration_minutes,
    artists: inputs,
  });

  return NextResponse.json({ slots });
}
