import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { timeOffRequestSchema } from "@/lib/validation/schemas";
import { istDateTimeToUtcIso } from "@/lib/time/ist";

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "artist" || !ctx.artistId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = timeOffRequestSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid time-off request" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const startsAt = istDateTimeToUtcIso(input.startDate, input.startTime);
  const endsAt = istDateTimeToUtcIso(input.endDate, input.endTime);

  if (endsAt <= startsAt) {
    return NextResponse.json(
      { error: "End time must be after start time." },
      { status: 400 }
    );
  }

  const ssr = await createSupabaseServerClient();
  const { data, error } = await ssr
    .from("time_off")
    .insert({
      artist_id: ctx.artistId,
      studio_id: input.studioId ?? null,
      starts_at: startsAt,
      ends_at: endsAt,
      reason: input.reason,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, timeOff: data }, { status: 201 });
}

const deleteSchema = z.object({ id: z.string().uuid() });

export async function DELETE(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "artist" || !ctx.artistId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const ssr = await createSupabaseServerClient();
  const { error } = await ssr
    .from("time_off")
    .delete()
    .eq("id", parsed.data.id)
    .eq("artist_id", ctx.artistId)
    .eq("status", "pending");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
