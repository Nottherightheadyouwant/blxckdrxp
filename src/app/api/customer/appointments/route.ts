import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { customerAppointmentActionSchema } from "@/lib/validation/schemas";
import { addMinutesToIso, istDateTimeToUtcIso } from "@/lib/time/ist";
import { notifyAppointmentEvent } from "@/lib/notifications/dispatcher";

export async function PATCH(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "customer" || !ctx.customerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = customerAppointmentActionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid action" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = getSupabaseAdmin();
  const ssr = await createSupabaseServerClient();

  const { data: appt } = await admin
    .from("appointments")
    .select(
      `
      *,
      artists!appointments_artist_id_fkey!inner(display_name),
      studios!appointments_studio_id_fkey!inner(name),
      services!inner(name)
    `
    )
    .eq("id", input.appointmentId)
    .eq("customer_id", ctx.customerId)
    .maybeSingle();

  if (!appt) {
    return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  }

  const artist = appt.artists as unknown as { display_name: string };
  const studio = appt.studios as unknown as { name: string };
  const service = appt.services as unknown as { name: string };
  const hasAppointmentStarted =
    new Date(appt.starts_at).getTime() <= Date.now();

  if (input.action === "accept_reschedule") {
    if (hasAppointmentStarted) {
      return NextResponse.json(
        {
          error:
            "This appointment time has already passed. Please contact the studio directly.",
        },
        { status: 400 }
      );
    }
    if (
      appt.status !== "reschedule_proposed" ||
      !appt.proposed_starts_at ||
      !appt.proposed_ends_at
    ) {
      return NextResponse.json(
        { error: "No proposed reschedule to accept." },
        { status: 400 }
      );
    }

    const { data: updated, error } = await ssr
      .from("appointments")
      .update({
        status: "accepted",
        starts_at: appt.proposed_starts_at,
        ends_at: appt.proposed_ends_at,
        artist_id: appt.proposed_artist_id ?? appt.artist_id,
        studio_id: appt.proposed_studio_id ?? appt.studio_id,
        proposed_starts_at: null,
        proposed_ends_at: null,
        proposed_artist_id: null,
        proposed_studio_id: null,
      })
      .eq("id", appt.id)
      .eq("customer_id", ctx.customerId)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23P01") {
        return NextResponse.json(
          { error: "The proposed slot is no longer available. Studio will contact you." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await notifyAppointmentEvent({
      event: "accepted",
      customerEmail: ctx.profile.email,
      customerName: ctx.profile.full_name,
      customerCode: ctx.customerCode ?? "",
      studioName: studio.name,
      artistName: artist.display_name,
      serviceName: service.name,
      startsAtIso: updated.starts_at,
    });

    return NextResponse.json({ ok: true, appointment: updated });
  }

  if (input.action === "decline_reschedule") {
    if (hasAppointmentStarted) {
      return NextResponse.json(
        {
          error:
            "Appointments cannot be modified after their scheduled start time.",
        },
        { status: 400 }
      );
    }
    if (appt.status !== "reschedule_proposed") {
      return NextResponse.json(
        { error: "No proposed reschedule to decline." },
        { status: 400 }
      );
    }

    const { data: updated, error } = await ssr
      .from("appointments")
      .update({
        status: "pending",
        proposed_starts_at: null,
        proposed_ends_at: null,
        proposed_artist_id: null,
        proposed_studio_id: null,
      })
      .eq("id", appt.id)
      .eq("customer_id", ctx.customerId)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (input.reason) {
      await admin.from("audit_log").insert({
        table_name: "appointments",
        record_id: appt.id,
        action: "CUSTOMER_DECLINED_RESCHEDULE",
        actor_id: ctx.userId,
        actor_role: "customer",
        reason: input.reason,
      });
    }

    return NextResponse.json({ ok: true, appointment: updated });
  }

  if (input.action === "request_reschedule") {
    if (hasAppointmentStarted) {
      return NextResponse.json(
        {
          error:
            "Appointments cannot be rescheduled after the scheduled start time.",
        },
        { status: 400 }
      );
    }
    if (!["pending", "accepted"].includes(appt.status)) {
      return NextResponse.json(
        { error: "Only pending or accepted appointments can request a reschedule." },
        { status: 400 }
      );
    }

    const proposedStarts = istDateTimeToUtcIso(input.date, input.slotTime);
    const proposedEnds = addMinutesToIso(proposedStarts, appt.duration_minutes);

    const { data: updated, error } = await ssr
      .from("appointments")
      .update({
        status: "pending",
        proposed_starts_at: proposedStarts,
        proposed_ends_at: proposedEnds,
      })
      .eq("id", appt.id)
      .eq("customer_id", ctx.customerId)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from("audit_log").insert({
      table_name: "appointments",
      record_id: appt.id,
      action: "CUSTOMER_REQUESTED_RESCHEDULE",
      actor_id: ctx.userId,
      actor_role: "customer",
      new_data: { proposed_starts_at: proposedStarts },
      reason: input.reason ?? "Customer requested new slot",
    });

    return NextResponse.json({ ok: true, appointment: updated });
  }

  // Cancel
  if (["completed", "cancelled", "no_show"].includes(appt.status)) {
    return NextResponse.json(
      { error: "This appointment can no longer be cancelled." },
      { status: 400 }
    );
  }
  if (hasAppointmentStarted) {
    return NextResponse.json(
      {
        error:
          "Appointments cannot be cancelled once the scheduled appointment time has arrived.",
      },
      { status: 400 }
    );
  }

  const { data: updated, error } = await ssr
    .from("appointments")
    .update({
      status: "cancelled",
      cancellation_reason: input.reason,
      cancelled_by: ctx.userId,
    })
    .eq("id", appt.id)
    .eq("customer_id", ctx.customerId)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await notifyAppointmentEvent({
    event: "cancelled",
    customerEmail: ctx.profile.email,
    customerName: ctx.profile.full_name,
    customerCode: ctx.customerCode ?? "",
    studioName: studio.name,
    artistName: artist.display_name,
    serviceName: service.name,
    startsAtIso: appt.starts_at,
    reason: input.reason,
  });

  return NextResponse.json({ ok: true, appointment: updated });
}
