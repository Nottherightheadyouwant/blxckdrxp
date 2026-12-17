import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  generateOneTimePassword,
  getCurrentSessionContext,
} from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createArtistSchema } from "@/lib/validation/schemas";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = createArtistSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid artist data" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = getSupabaseAdmin();
  const tempPassword = generateOneTimePassword(12);

  const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
    email: input.email,
    password: tempPassword,
    email_confirm: true,
    app_metadata: { role: "artist" },
    user_metadata: { full_name: input.displayName },
  });

  if (authErr || !createdAuth.user) {
    return NextResponse.json(
      { error: authErr?.message || "Could not create artist login" },
      { status: 400 }
    );
  }

  const profileId = createdAuth.user.id;
  const { error: profErr } = await admin.from("profiles").insert({
    id: profileId,
    role: "artist",
    email: input.email,
    full_name: input.displayName,
    phone: input.phone ?? null,
    must_change_password: true,
  });

  if (profErr) {
    await admin.auth.admin.deleteUser(profileId);
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  const slug = `${toSlug(input.displayName)}-${Date.now().toString(36).slice(-4)}`;
  const { data: artist, error: artistErr } = await admin
    .from("artists")
    .insert({
      profile_id: profileId,
      artist_code: "", // assigned by DB sequence trigger
      slug,
      display_name: input.displayName,
      role_title: input.roleTitle,
      specialties: input.specialties,
      is_public: input.isPublic,
    })
    .select("id, artist_code")
    .single();

  if (artistErr || !artist) {
    await admin.auth.admin.deleteUser(profileId);
    return NextResponse.json({ error: "Failed to create artist" }, { status: 500 });
  }

  for (let i = 0; i < input.studioIds.length; i++) {
    const studioId = input.studioIds[i];
    await admin.from("artist_studios").insert({
      artist_id: artist.id,
      studio_id: studioId,
      is_primary: i === 0,
    });
    // Default weekday working hours (editable by admin)
    const rows = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      artist_id: artist.id,
      studio_id: studioId,
      day_of_week: day,
      start_time: "11:00",
      end_time: "20:00",
      is_working: day !== 0, // default Sunday off until configured
    }));
    await admin.from("working_hours").insert(rows);
  }

  revalidateTag("public-catalog");
  revalidatePath("/");

  return NextResponse.json(
    {
      ok: true,
      artistId: artist.id,
      artistCode: artist.artist_code,
      temporaryPassword: tempPassword,
    },
    { status: 201 }
  );
}

const patchArtistSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_active"),
    artistId: z.string().uuid(),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal("reset_password"),
    artistId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("update_working_hours"),
    artistId: z.string().uuid(),
    studioId: z.string().uuid(),
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    isWorking: z.boolean(),
  }),
]);

export async function PATCH(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = patchArtistSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();

  if (parsed.data.action === "toggle_active") {
    const { data: artist } = await admin
      .from("artists")
      .update({ is_active: parsed.data.isActive })
      .eq("id", parsed.data.artistId)
      .select("profile_id")
      .single();

    if (artist) {
      await admin
        .from("profiles")
        .update({ is_active: parsed.data.isActive })
        .eq("id", artist.profile_id);
    }
    revalidateTag("public-catalog");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "reset_password") {
    const { data: artist } = await admin
      .from("artists")
      .select("profile_id")
      .eq("id", parsed.data.artistId)
      .maybeSingle();

    if (!artist) {
      return NextResponse.json({ error: "Artist not found" }, { status: 404 });
    }

    const tempPassword = generateOneTimePassword(12);
    const { error } = await admin.auth.admin.updateUserById(artist.profile_id, {
      password: tempPassword,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin
      .from("profiles")
      .update({ must_change_password: true })
      .eq("id", artist.profile_id);

    return NextResponse.json({ ok: true, temporaryPassword: tempPassword });
  }

  const { artistId, studioId, dayOfWeek, startTime, endTime, isWorking } =
    parsed.data;

  await admin.from("artist_studios").upsert(
    { artist_id: artistId, studio_id: studioId },
    { onConflict: "artist_id,studio_id" }
  );

  const { error } = await admin.from("working_hours").upsert(
    {
      artist_id: artistId,
      studio_id: studioId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      is_working: isWorking,
    },
    { onConflict: "artist_id,studio_id,day_of_week" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
