import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { validateUploadedImage, MAX_WORK_IMAGE_BYTES } from "@/lib/security/upload-validation";

const studioPatchSchema = z.object({
  kind: z.literal("studio"),
  studioId: z.string().uuid(),
  phone: z.string().max(40).nullable().optional(),
  hours: z.record(
    z.object({
      open: z.string().regex(/^\d{2}:\d{2}$/),
      close: z.string().regex(/^\d{2}:\d{2}$/),
      closed: z.boolean(),
    })
  ),
});

const servicePatchSchema = z.object({
  kind: z.literal("service"),
  serviceId: z.string().uuid(),
  defaultDurationMinutes: z.number().int().min(15).max(480),
  description: z.string().max(400).nullable().optional(),
  isActive: z.boolean(),
});

const mediaToggleSchema = z.object({
  kind: z.literal("media_toggle"),
  mediaId: z.string().uuid(),
  isPublic: z.boolean(),
});

const settingsPatchSchema = z.discriminatedUnion("kind", [
  studioPatchSchema,
  servicePatchSchema,
  mediaToggleSchema,
]);

export async function PATCH(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = settingsPatchSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings update" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const data = parsed.data;

  if (data.kind === "studio") {
    const { error } = await admin
      .from("studios")
      .update({ hours: data.hours, phone: data.phone ?? null })
      .eq("id", data.studioId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateTag("public-catalog");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  if (data.kind === "service") {
    const { error } = await admin
      .from("services")
      .update({
        default_duration_minutes: data.defaultDurationMinutes,
        description: data.description ?? null,
        is_active: data.isActive,
      })
      .eq("id", data.serviceId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateTag("public-catalog");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  const { data: mediaRow } = await admin
    .from("media")
    .select("id, customer_consent_granted, kind")
    .eq("id", data.mediaId)
    .maybeSingle();

  if (!mediaRow) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  if (
    data.isPublic &&
    mediaRow.kind === "work_photo" &&
    !mediaRow.customer_consent_granted
  ) {
    return NextResponse.json(
      { error: "Customer did not grant public display consent for this photo." },
      { status: 400 }
    );
  }

  const { error } = await admin
    .from("media")
    .update({ is_public: data.isPublic })
    .eq("id", data.mediaId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateTag("public-catalog");
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("photo");
  const stencilFile = formData.get("stencil");
  const artistId = String(formData.get("artistId") || "");
  const serviceId = String(formData.get("serviceId") || "");
  const caption = String(formData.get("caption") || "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing gallery photo" }, { status: 400 });
  }

  const validatedPhoto = await validateUploadedImage(file, MAX_WORK_IMAGE_BYTES);
  if (!validatedPhoto.ok) {
    return NextResponse.json({ error: validatedPhoto.error }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  let stencilMediaId: string | null = null;

  if (stencilFile instanceof File && stencilFile.size > 0) {
    const validatedStencil = await validateUploadedImage(
      stencilFile,
      MAX_WORK_IMAGE_BYTES
    );
    if (!validatedStencil.ok) {
      return NextResponse.json({ error: validatedStencil.error }, { status: 400 });
    }
    const stencilPath = `stencils/${crypto.randomUUID()}.${validatedStencil.extension}`;
    const { error: stErr } = await admin.storage
      .from("public-gallery")
      .upload(stencilPath, validatedStencil.buffer, {
        contentType: validatedStencil.mime,
      });

    if (!stErr) {
      const { data: stMedia } = await admin
        .from("media")
        .insert({
          kind: "stencil",
          bucket: "public-gallery",
          storage_path: stencilPath,
          mime_type: validatedStencil.mime,
          size_bytes: validatedStencil.buffer.byteLength,
          artist_id: artistId || null,
          service_id: serviceId || null,
          is_public: true,
          customer_consent_granted: true,
          uploaded_by: ctx.userId,
        })
        .select("id")
        .single();
      stencilMediaId = stMedia?.id ?? null;
    }
  }

  const photoPath = `gallery/${crypto.randomUUID()}.${validatedPhoto.extension}`;
  const { error: uploadErr } = await admin.storage
    .from("public-gallery")
    .upload(photoPath, validatedPhoto.buffer, {
      contentType: validatedPhoto.mime,
    });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const { data: created, error: dbErr } = await admin
    .from("media")
    .insert({
      kind: "gallery_tattoo",
      bucket: "public-gallery",
      storage_path: photoPath,
      mime_type: validatedPhoto.mime,
      size_bytes: validatedPhoto.buffer.byteLength,
      artist_id: artistId || null,
      service_id: serviceId || null,
      stencil_media_id: stencilMediaId,
      caption: caption || null,
      is_public: true,
      customer_consent_granted: true,
      uploaded_by: ctx.userId,
    })
    .select("*")
    .single();

  if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 });
  revalidateTag("public-catalog");
  revalidatePath("/");
  return NextResponse.json({ ok: true, media: created }, { status: 201 });
}
