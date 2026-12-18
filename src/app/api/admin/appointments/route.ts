import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { adminAppointmentActionSchema } from "@/lib/validation/schemas";
import { addMinutesToIso, istDateTimeToUtcIso } from "@/lib/time/ist";
import { notifyAppointmentEvent } from "@/lib/notifications/dispatcher";

export async function PATCH(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = adminAppointmentActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid appointment action" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const ssr = await createSupabaseServerClient();
  const admin = getSupabaseAdmin();

  const { data: existing } = await admin
    .from("appointments")
    .select(
      `
      *,
      customers!inner(customer_code, profiles!inner(email, full_name)),
      artists!appointments_artist_id_fkey!inner(display_name),
      studios!appointments_studio_id_fkey!inner(name),
      services!inner(name)
    `
    )
    .eq("id", input.appointmentId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  }

  const customer = existing.customers as unknown as {
    customer_code: string;
    profiles: { email: string; full_name: string };
  };
  const currentArtist = existing.artists as unknown as { display_name: string };
  const currentStudio = existing.studios as unknown as { name: string };
  const service = existing.services as unknown as { name: string };

  let updatePayload: Record<string, unknown> = {};
  let notifyEvent:
    | "accepted"
    | "reschedule_proposed"
    | "modified"
    | "cancelled"
    | null = null;
  let auditReason: string | undefined;

  if (input.action === "accept") {
    updatePayload = {
      status: "accepted",
      proposed_starts_at: null,
      proposed_ends_at: null,
      proposed_artist_id: null,
      proposed_studio_id: null,
    };
    notifyEvent = "accepted";
  } else if (input.action === "propose_reschedule") {
    const proposedStarts = istDateTimeToUtcIso(input.date, input.slotTime);
    const proposedEnds = addMinutesToIso(proposedStarts, input.durationMinutes);
    updatePayload = {
      status: "reschedule_proposed",
      proposed_starts_at: proposedStarts,
      proposed_ends_at: proposedEnds,
      proposed_artist_id: input.artistId,
      proposed_studio_id: input.studioId,
    };
    notifyEvent = "reschedule_proposed";
    auditReason = input.reason;
  } else if (input.action === "modify_direct") {
    const startsAt = istDateTimeToUtcIso(input.date, input.slotTime);
    const endsAt = addMinutesToIso(startsAt, input.durationMinutes);
    updatePayload = {
      starts_at: startsAt,
      ends_at: endsAt,
      artist_id: input.artistId,
      studio_id: input.studioId,
      proposed_starts_at: null,
      proposed_ends_at: null,
      proposed_artist_id: null,
      proposed_studio_id: null,
    };
    notifyEvent = "modified";
    auditReason = input.reason;
  } else if (input.action === "cancel") {
    const hasStarted = new Date(existing.starts_at).getTime() <= Date.now();
    if (
      existing.status === "completed" ||
      (existing.status === "accepted" && hasStarted)
    ) {
      return NextResponse.json(
        {
          error:
            "Accepted or completed appointments cannot be cancelled after the appointment time has arrived. Use Mark No-Show if the client did not attend.",
        },
        { status: 400 }
      );
    }
    updatePayload = {
      status: "cancelled",
      cancellation_reason: input.reason,
      cancelled_by: ctx.userId,
    };
    notifyEvent = "cancelled";
    auditReason = input.reason;
  } else if (input.action === "no_show") {
    if (!["accepted", "completed", "pending", "reschedule_proposed"].includes(existing.status)) {
      return NextResponse.json(
        { error: `Cannot mark appointment with status "${existing.status}" as no-show.` },
        { status: 400 }
      );
    }
    updatePayload = {
      status: "no_show",
      cancellation_reason: input.reason ?? "Marked as no-show by studio",
    };
    auditReason = input.reason ?? "Marked as no-show by studio";
  }

  // Update through authenticated SSR client so auth.uid() is recorded by DB audit trigger
  const { data: updated, error: updateErr } = await ssr
    .from("appointments")
    .update(updatePayload)
    .eq("id", input.appointmentId)
    .select("*")
    .single();

  if (updateErr) {
    if (updateErr.code === "23P01") {
      return NextResponse.json(
        {
          error:
            "This artist already has an overlapping active appointment in that time slot.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  if (auditReason && input.action !== "cancel") {
    await admin.from("audit_log").insert({
      table_name: "appointments",
      record_id: input.appointmentId,
      action: `ADMIN_${input.action.toUpperCase()}`,
      actor_id: ctx.userId,
      actor_role: "admin",
      old_data: {
        starts_at: existing.starts_at,
        ends_at: existing.ends_at,
        status: existing.status,
      },
      new_data: updatePayload,
      reason: auditReason,
    });
  }

  if (notifyEvent) {
    const targetArtistId = updated.proposed_artist_id ?? updated.artist_id;
    const targetStudioId = updated.proposed_studio_id ?? updated.studio_id;

    let artistName = currentArtist.display_name;
    let studioName = currentStudio.name;

    if (targetArtistId !== existing.artist_id) {
      const { data: a } = await admin
        .from("artists")
        .select("display_name")
        .eq("id", targetArtistId)
        .maybeSingle();
      if (a) artistName = a.display_name;
    }

    if (targetStudioId !== existing.studio_id) {
      const { data: st } = await admin
        .from("studios")
        .select("name")
        .eq("id", targetStudioId)
        .maybeSingle();
      if (st) studioName = st.name;
    }

    await notifyAppointmentEvent({
      event: notifyEvent,
      customerEmail: customer.profiles.email,
      customerName: customer.profiles.full_name,
      customerCode: customer.customer_code,
      studioName,
      artistName,
      serviceName: service.name,
      startsAtIso: updated.starts_at,
      proposedStartsAtIso: updated.proposed_starts_at,
      reason: auditReason,
    });
  }

  return NextResponse.json({ ok: true, appointment: updated });
}
