import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { appointmentConsentSchema } from "@/lib/validation/schemas";

const CONSENT_FORM_VERSION = "v1-2026-12";

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "customer" || !ctx.customerId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = await consumeRateLimit(`consent:user:${ctx.userId}`, 600, 10);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const parsed = appointmentConsentSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid consent submission" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = getSupabaseAdmin();
  const ssr = await createSupabaseServerClient();

  const { data: appt } = await admin
    .from("appointments")
    .select("id, customer_id, status, consent_signed_at")
    .eq("id", input.appointmentId)
    .eq("customer_id", ctx.customerId)
    .maybeSingle();

  if (!appt) {
    return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  }

  if (["cancelled", "no_show", "completed"].includes(appt.status)) {
    return NextResponse.json(
      { error: "Consent can only be signed for an upcoming appointment." },
      { status: 400 }
    );
  }

  if (appt.consent_signed_at) {
    return NextResponse.json(
      { error: "Pre-visit consent is already signed for this appointment." },
      { status: 409 }
    );
  }

  const ip = getClientIpFromHeaders(request.headers);
  const signedAt = new Date().toISOString();

  const declarations = {
    ageAndSobrietyConfirmed: input.ageAndSobrietyConfirmed,
    permanenceAndVariationAccepted: input.permanenceAndVariationAccepted,
    medicalRisksAcknowledged: input.medicalRisksAcknowledged,
    healthConditionsDisclosed: input.healthConditionsDisclosed,
    aftercareResponsibilityAccepted: input.aftercareResponsibilityAccepted,
    medicalNotes: input.medicalNotes || null,
  };

  // Update via authenticated SSR client so auth.uid() is captured in audit_log
  const { data: updated, error } = await ssr
    .from("appointments")
    .update({
      consent_signed_at: signedAt,
      consent_signature_name: input.signatureName,
      consent_signature_data: input.signatureDrawingDataUrl,
      consent_health_declarations: declarations,
      consent_ip: ip,
      consent_version: CONSENT_FORM_VERSION,
    })
    .eq("id", appt.id)
    .eq("customer_id", ctx.customerId)
    .select("id, consent_signed_at, consent_signature_name, consent_version")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await admin.from("audit_log").insert({
    table_name: "appointments",
    record_id: appt.id,
    action: "PRE_VISIT_CONSENT_SIGNED",
    actor_id: ctx.userId,
    actor_role: "customer",
    new_data: {
      consent_signed_at: signedAt,
      consent_signature_name: input.signatureName,
      consent_version: CONSENT_FORM_VERSION,
    },
  });

  return NextResponse.json({ ok: true, appointment: updated });
}
