import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import {
  MAX_REFERENCE_IMAGES_PER_BOOKING,
  MAX_REFERENCE_IMAGE_BYTES,
  validateUploadedImage,
} from "@/lib/security/upload-validation";
import { bookingSubmissionSchema } from "@/lib/validation/schemas";
import {
  computeAvailableSlotsForDate,
  type ArtistAvailabilityInput,
} from "@/lib/booking/availability";
import { getIstDayBoundsUtc, getIstWeekdayNumber } from "@/lib/time/ist";
import { notifyAppointmentEvent } from "@/lib/notifications/dispatcher";
import type { AppointmentStatus, StudioHoursMap } from "@/types/database";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment is not configured." },
      { status: 503 }
    );
  }

  const ip = getClientIpFromHeaders(request.headers);
  const ipLimit = await consumeRateLimit(`booking:ip:${ip}`, 600, 6);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many booking requests. Try again in ${ipLimit.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Booking must be submitted as multipart form data." },
      { status: 400 }
    );
  }

  const rawPayload = formData.get("payload");
  if (typeof rawPayload !== "string") {
    return NextResponse.json(
      { error: "Missing booking payload." },
      { status: 400 }
    );
  }

  let jsonPayload: unknown;
  try {
    jsonPayload = JSON.parse(rawPayload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = bookingSubmissionSchema.safeParse(jsonPayload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid booking details." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const emailLimit = await consumeRateLimit(`booking:email:${input.email}`, 600, 4);
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: "Too many booking attempts for this email." },
      { status: 429 }
    );
  }

  // Validate reference images (type, magic bytes, count, size)
  const files = formData
    .getAll("references")
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (files.length > MAX_REFERENCE_IMAGES_PER_BOOKING) {
    return NextResponse.json(
      {
        error: `Maximum ${MAX_REFERENCE_IMAGES_PER_BOOKING} reference images allowed.`,
      },
      { status: 400 }
    );
  }

  const validatedImages: Array<{
    mime: string;
    extension: string;
    buffer: Buffer;
  }> = [];

  for (const file of files) {
    const check = await validateUploadedImage(file, MAX_REFERENCE_IMAGE_BYTES);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    validatedImages.push({
      mime: check.mime,
      extension: check.extension,
      buffer: check.buffer,
    });
  }

  const admin = getSupabaseAdmin();
  const ssr = await createSupabaseServerClient();
  const {
    data: { user: currentUser },
  } = await ssr.auth.getUser();

  // Verify studio & service
  const [{ data: studio }, { data: service }] = await Promise.all([
    admin
      .from("studios")
      .select("id, name, hours, is_active")
      .eq("id", input.studioId)
      .maybeSingle(),
    admin
      .from("services")
      .select("id, name, default_duration_minutes, is_active")
      .eq("id", input.serviceId)
      .maybeSingle(),
  ]);

  if (!studio || !studio.is_active) {
    return NextResponse.json({ error: "Selected studio is unavailable." }, { status: 400 });
  }
  if (!service || !service.is_active) {
    return NextResponse.json({ error: "Selected service is unavailable." }, { status: 400 });
  }

  // Compute server-verified availability for requested slot
  let candidateArtistIds: string[] = [];
  if (input.artistId === "no_preference") {
    const { data: links } = await admin
      .from("artist_studios")
      .select("artist_id")
      .eq("studio_id", studio.id);
    candidateArtistIds = (links ?? []).map((l) => l.artist_id);
  } else {
    const { data: link } = await admin
      .from("artist_studios")
      .select("artist_id")
      .eq("studio_id", studio.id)
      .eq("artist_id", input.artistId)
      .maybeSingle();
    if (link) candidateArtistIds = [link.artist_id];
  }

  if (candidateArtistIds.length === 0) {
    return NextResponse.json(
      { error: "No eligible artist found at this studio." },
      { status: 400 }
    );
  }

  const { data: activeArtists } = await admin
    .from("artists")
    .select("id, display_name")
    .in("id", candidateArtistIds)
    .eq("is_active", true);

  if (!activeArtists || activeArtists.length === 0) {
    return NextResponse.json(
      { error: "Selected artist is currently unavailable." },
      { status: 400 }
    );
  }

  const activeIds = activeArtists.map((a) => a.id);
  const weekday = getIstWeekdayNumber(input.date);
  const { startIso, endIso } = getIstDayBoundsUtc(input.date);

  const [{ data: workingRows }, { data: timeOffRows }, { data: apptRows }] =
    await Promise.all([
      admin
        .from("working_hours")
        .select("artist_id, start_time, end_time, is_working")
        .eq("studio_id", studio.id)
        .eq("day_of_week", weekday)
        .in("artist_id", activeIds),
      admin
        .from("time_off")
        .select("artist_id, starts_at, ends_at, status")
        .in("artist_id", activeIds)
        .eq("status", "approved")
        .lt("starts_at", endIso)
        .gt("ends_at", startIso),
      admin
        .from("appointments")
        .select("artist_id, starts_at, ends_at, status")
        .in("artist_id", activeIds)
        .in("status", ["pending", "accepted", "reschedule_proposed"])
        .lt("starts_at", endIso)
        .gt("ends_at", startIso),
    ]);

  const availInputs: ArtistAvailabilityInput[] = activeArtists.map((a) => {
    const wh = (workingRows ?? []).find((w) => w.artist_id === a.id);
    return {
      artistId: a.id,
      displayName: a.display_name,
      workingStart: wh?.start_time ?? null,
      workingEnd: wh?.end_time ?? null,
      isWorking: wh?.is_working ?? false,
      timeOffs: (timeOffRows ?? []).filter((t) => t.artist_id === a.id),
      appointments: (apptRows ?? [])
        .filter((ap) => ap.artist_id === a.id)
        .map((ap) => ({
          starts_at: ap.starts_at,
          ends_at: ap.ends_at,
          status: ap.status as AppointmentStatus,
        })),
    };
  });

  const availableSlots = computeAvailableSlotsForDate({
    date: input.date,
    studioHours: studio.hours as StudioHoursMap,
    durationMinutes: service.default_duration_minutes,
    artists: availInputs,
  });

  const matchedSlot = availableSlots.find((s) => s.time === input.slotTime);
  if (!matchedSlot || matchedSlot.availableArtistIds.length === 0) {
    return NextResponse.json(
      { error: "This time slot is no longer available. Please select another slot." },
      { status: 409 }
    );
  }

  // Resolve or create customer account
  let customerId: string;
  let customerCode: string;
  let customerProfileId: string;
  let customerEmail = input.email;
  let customerName = input.fullName;

  if (currentUser) {
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id, role, email, full_name, is_active")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (!existingProfile || !existingProfile.is_active) {
      return NextResponse.json(
        { error: "Your account is inactive." },
        { status: 403 }
      );
    }

    if (existingProfile.role !== "customer") {
      return NextResponse.json(
        { error: "Please log out of your staff account to book as a customer." },
        { status: 403 }
      );
    }

    const { data: existingCustomer } = await admin
      .from("customers")
      .select("id, customer_code")
      .eq("profile_id", existingProfile.id)
      .maybeSingle();

    if (!existingCustomer) {
      return NextResponse.json(
        { error: "Customer record not found." },
        { status: 404 }
      );
    }

    customerId = existingCustomer.id;
    customerCode = existingCustomer.customer_code;
    customerProfileId = existingProfile.id;
    customerEmail = existingProfile.email;
    customerName = existingProfile.full_name;
  } else {
    const { data: existingEmailProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", input.email)
      .maybeSingle();

    if (existingEmailProfile) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Please log in first so your booking attaches to your Customer ID.",
        },
        { status: 409 }
      );
    }

    if (!input.password) {
      return NextResponse.json(
        { error: "Create a password (at least 8 characters) to complete your first booking." },
        { status: 400 }
      );
    }

    const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      app_metadata: { role: "customer" },
      user_metadata: { full_name: input.fullName },
    });

    if (authErr || !createdAuth.user) {
      return NextResponse.json(
        { error: authErr?.message || "Failed to create customer account." },
        { status: 400 }
      );
    }

    customerProfileId = createdAuth.user.id;

    const { error: profErr } = await admin.from("profiles").insert({
      id: customerProfileId,
      role: "customer",
      email: input.email,
      full_name: input.fullName,
      phone: input.phone,
      dpdp_consent_at: new Date().toISOString(),
    });

    if (profErr) {
      await admin.auth.admin.deleteUser(customerProfileId);
      return NextResponse.json(
        { error: "Failed to initialize customer profile." },
        { status: 500 }
      );
    }

    const { data: createdCustomer, error: custErr } = await admin
      .from("customers")
      .insert({
        profile_id: customerProfileId,
        customer_code: "", // assigned by DB sequence trigger
        is_18_plus_confirmed: true,
        is_walk_in: false,
      })
      .select("id, customer_code")
      .single();

    if (custErr || !createdCustomer) {
      await admin.auth.admin.deleteUser(customerProfileId);
      return NextResponse.json(
        { error: "Failed to generate customer ID." },
        { status: 500 }
      );
    }

    customerId = createdCustomer.id;
    customerCode = createdCustomer.customer_code;

    // Sign the new customer into their session immediately
    await ssr.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
  }

  // Attempt atomic insert across eligible artists (DB exclusion constraint guards overlaps)
  let insertedAppointment: {
    id: string;
    artist_id: string;
    starts_at: string;
    status: AppointmentStatus;
  } | null = null;
  let lastErrorCode: string | undefined;

  for (const candidateArtistId of matchedSlot.availableArtistIds) {
    const { data: appt, error: insertErr } = await admin
      .from("appointments")
      .insert({
        customer_id: customerId,
        artist_id: candidateArtistId,
        studio_id: studio.id,
        service_id: service.id,
        has_artist_preference: input.artistId !== "no_preference",
        status: "pending",
        starts_at: matchedSlot.startsAtIso,
        ends_at: matchedSlot.endsAtIso,
        idea_description: input.ideaDescription,
        placement: input.placement,
        approximate_size: input.approximateSize,
      })
      .select("id, artist_id, starts_at, status")
      .single();

    if (!insertErr && appt) {
      insertedAppointment = appt;
      break;
    }

    lastErrorCode = insertErr?.code;
    // 23P01 = exclusion_violation: try next eligible artist if no_preference
    if (insertErr?.code !== "23P01") {
      return NextResponse.json(
        { error: "Could not save appointment request." },
        { status: 500 }
      );
    }
  }

  if (!insertedAppointment) {
    return NextResponse.json(
      {
        error:
          lastErrorCode === "23P01"
            ? "This slot was just reserved by another booking. Please pick a different time."
            : "Unable to complete booking.",
      },
      { status: 409 }
    );
  }

  // Upload validated reference images to private bucket
  for (const img of validatedImages) {
    const filePath = `appointments/${insertedAppointment.id}/${crypto.randomUUID()}.${img.extension}`;
    const { error: uploadErr } = await admin.storage
      .from("private-references")
      .upload(filePath, img.buffer, {
        contentType: img.mime,
        upsert: false,
      });

    if (!uploadErr) {
      await admin.from("media").insert({
        kind: "reference",
        bucket: "private-references",
        storage_path: filePath,
        mime_type: img.mime,
        size_bytes: img.buffer.byteLength,
        appointment_id: insertedAppointment.id,
        artist_id: insertedAppointment.artist_id,
        service_id: service.id,
        is_public: false,
        customer_consent_granted: false,
        uploaded_by: customerProfileId,
      });
    }
  }

  const assignedArtist = activeArtists.find(
    (a) => a.id === insertedAppointment.artist_id
  );

  await notifyAppointmentEvent({
    event: "requested",
    customerEmail,
    customerName,
    customerCode,
    studioName: studio.name,
    artistName: assignedArtist?.display_name ?? "Studio Artist",
    serviceName: service.name,
    startsAtIso: insertedAppointment.starts_at,
  });

  return NextResponse.json(
    {
      ok: true,
      appointmentId: insertedAppointment.id,
      customerCode,
      status: insertedAppointment.status,
      startsAtIso: insertedAppointment.starts_at,
      studioName: studio.name,
      artistName: assignedArtist?.display_name ?? "Studio Artist",
    },
    { status: 201 }
  );
}
