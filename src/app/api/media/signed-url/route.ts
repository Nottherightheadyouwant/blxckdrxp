import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";

const querySchema = z.object({
  mediaId: z.string().uuid(),
});

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const ctx = await getCurrentSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({ mediaId: searchParams.get("mediaId") });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid media ID" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const { data: media } = await admin
    .from("media")
    .select(
      "id, bucket, storage_path, is_public, appointment_id, work_record_id, uploaded_by"
    )
    .eq("id", parsed.data.mediaId)
    .maybeSingle();

  if (!media) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  let authorized = ctx.profile.role === "admin" || media.is_public;

  if (!authorized && media.appointment_id) {
    const { data: appt } = await admin
      .from("appointments")
      .select("customer_id, artist_id")
      .eq("id", media.appointment_id)
      .maybeSingle();
    if (
      appt &&
      ((ctx.customerId && appt.customer_id === ctx.customerId) ||
        (ctx.artistId && appt.artist_id === ctx.artistId))
    ) {
      authorized = true;
    }
  }

  if (!authorized && media.work_record_id) {
    const { data: wr } = await admin
      .from("work_records")
      .select("customer_id, artist_id")
      .eq("id", media.work_record_id)
      .maybeSingle();
    if (
      wr &&
      ((ctx.customerId && wr.customer_id === ctx.customerId) ||
        (ctx.artistId && wr.artist_id === ctx.artistId))
    ) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (media.is_public && media.bucket === "public-gallery") {
    const { data } = admin.storage
      .from(media.bucket)
      .getPublicUrl(media.storage_path);
    return NextResponse.json({ url: data.publicUrl });
  }

  const { data: signed, error } = await admin.storage
    .from(media.bucket)
    .createSignedUrl(media.storage_path, 120);

  if (error || !signed) {
    return NextResponse.json(
      { error: "Failed to generate signed URL" },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: signed.signedUrl });
}
