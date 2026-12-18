import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { completeWorkRecordSchema } from "@/lib/validation/schemas";
import {
  MAX_WORK_IMAGE_BYTES,
  validateUploadedImage,
} from "@/lib/security/upload-validation";

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "artist" || !ctx.artistId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const rawPayload = formData.get("payload");
  if (typeof rawPayload !== "string") {
    return NextResponse.json({ error: "Missing payload" }, { status: 400 });
  }

  let jsonPayload: unknown;
  try {
    jsonPayload = JSON.parse(rawPayload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = completeWorkRecordSchema.safeParse(jsonPayload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid work record details" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length > 6) {
    return NextResponse.json(
      { error: "Maximum 6 work photos per record." },
      { status: 400 }
    );
  }

  const validatedPhotos: Array<{
    mime: string;
    extension: string;
    buffer: Buffer;
  }> = [];

  for (const file of files) {
    const check = await validateUploadedImage(file, MAX_WORK_IMAGE_BYTES);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    validatedPhotos.push({
      mime: check.mime,
      extension: check.extension,
      buffer: check.buffer,
    });
  }

  const admin = getSupabaseAdmin();
  const ssr = await createSupabaseServerClient();

  const { data: appt } = await admin
    .from("appointments")
    .select("id, artist_id, customer_id, studio_id, service_id, status")
    .eq("id", input.appointmentId)
    .maybeSingle();

  if (!appt || appt.artist_id !== ctx.artistId) {
    return NextResponse.json(
      { error: "Appointment not found for this artist." },
      { status: 404 }
    );
  }

  if (appt.status === "cancelled" || appt.status === "no_show") {
    return NextResponse.json(
      { error: `Cannot log work for an appointment with status "${appt.status}".` },
      { status: 400 }
    );
  }

  const { data: existingWork } = await admin
    .from("work_records")
    .select("id")
    .eq("appointment_id", appt.id)
    .maybeSingle();

  let workRecord: { id: string } & Record<string, unknown>;
  if (existingWork?.id) {
    const { data: updatedWr, error: wrUpdateErr } = await admin
      .from("work_records")
      .update({
        actual_duration_minutes: input.actualDurationMinutes,
        amount_inr: input.amountInr,
        artist_notes: input.artistNotes ?? null,
        customer_public_consent: input.customerPublicConsent,
      })
      .eq("id", existingWork.id)
      .eq("artist_id", ctx.artistId)
      .select("*")
      .single();

    if (wrUpdateErr || !updatedWr) {
      return NextResponse.json(
        { error: wrUpdateErr?.message || "Could not update work record." },
        { status: 400 }
      );
    }
    workRecord = updatedWr;
  } else {
    const { data: insertedWr, error: wrErr } = await ssr
      .from("work_records")
      .insert({
        appointment_id: appt.id,
        artist_id: ctx.artistId,
        customer_id: appt.customer_id,
        studio_id: appt.studio_id,
        service_id: appt.service_id,
        actual_duration_minutes: input.actualDurationMinutes,
        amount_inr: input.amountInr,
        artist_notes: input.artistNotes ?? null,
        customer_public_consent: input.customerPublicConsent,
      })
      .select("*")
      .single();

    if (wrErr || !insertedWr) {
      return NextResponse.json(
        { error: wrErr?.message || "Could not record completed work." },
        { status: 400 }
      );
    }
    workRecord = insertedWr;
  }

  if (appt.status === "accepted") {
    await ssr
      .from("appointments")
      .update({ status: "completed" })
      .eq("id", appt.id)
      .eq("artist_id", ctx.artistId);
  }

  let publishedToGalleryCount = 0;

  for (const photo of validatedPhotos) {
    const storagePath = `work/${workRecord.id}/${crypto.randomUUID()}.${photo.extension}`;
    const { error: uploadErr } = await admin.storage
      .from("private-work-photos")
      .upload(storagePath, photo.buffer, {
        contentType: photo.mime,
        upsert: false,
      });

    if (!uploadErr) {
      await admin.from("media").insert({
        kind: "work_photo",
        bucket: "private-work-photos",
        storage_path: storagePath,
        mime_type: photo.mime,
        size_bytes: photo.buffer.byteLength,
        appointment_id: appt.id,
        work_record_id: workRecord.id,
        artist_id: ctx.artistId,
        service_id: appt.service_id,
        is_public: false,
        customer_consent_granted: input.customerPublicConsent,
        uploaded_by: ctx.userId,
      });
    }

    if (input.customerPublicConsent && input.publishToPublicGallery) {
      const publicPath = `gallery/artists/${ctx.artistId}/${crypto.randomUUID()}.${photo.extension}`;
      const { error: pubUploadErr } = await admin.storage
        .from("public-gallery")
        .upload(publicPath, photo.buffer, {
          contentType: photo.mime,
          upsert: false,
        });

      if (!pubUploadErr) {
        const caption =
          input.galleryCaption ||
          (input.artistNotes ? input.artistNotes.slice(0, 140) : null);
        const { error: pubMediaErr } = await admin.from("media").insert({
          kind: "gallery_tattoo",
          bucket: "public-gallery",
          storage_path: publicPath,
          mime_type: photo.mime,
          size_bytes: photo.buffer.byteLength,
          appointment_id: appt.id,
          work_record_id: workRecord.id,
          artist_id: ctx.artistId,
          service_id: appt.service_id,
          caption,
          is_public: true,
          customer_consent_granted: true,
          uploaded_by: ctx.userId,
        });
        if (!pubMediaErr) {
          publishedToGalleryCount += 1;
        }
      }
    }
  }

  if (publishedToGalleryCount > 0) {
    revalidateTag("public-catalog");
    revalidatePath("/");
    revalidatePath("/artists", "layout");
  }

  return NextResponse.json(
    { ok: true, workRecord, publishedToGalleryCount },
    { status: existingWork?.id ? 200 : 201 }
  );
}
