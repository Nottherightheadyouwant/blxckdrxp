import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { appointmentConsentSchema } from "@/lib/validation/schemas";
import type { SessionContext } from "@/lib/auth/session";

export const CONSENT_FORM_VERSION = "v1-2026-12";

export interface ConsentRecordDetail {
  appointmentId: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  customerPhone: string | null;
  customerEmail: string;
  serviceName: string;
  artistName: string;
  studioName: string;
  startsAtIso: string;
  status: string;
  consentSignedAt: string | null;
  consentSignatureName: string | null;
  consentSignatureData: string | null;
  consentVersion: string | null;
  consentIp: string | null;
  consentDeclarations: Record<string, unknown> | null;
}

export async function getAuthorizedConsentDetail(
  ctx: SessionContext,
  appointmentId: string
): Promise<ConsentRecordDetail | null> {
  if (ctx.profile.role !== "admin" && ctx.profile.role !== "customer") {
    return null;
  }

  const admin = getSupabaseAdmin();
  let query = admin
    .from("appointments")
    .select(
      `
      id, customer_id, starts_at, status,
      consent_signed_at, consent_signature_name, consent_signature_data,
      consent_version, consent_ip, consent_health_declarations,
      customers!inner(customer_code, profiles!inner(full_name, phone, email)),
      artists!appointments_artist_id_fkey!inner(display_name),
      studios!appointments_studio_id_fkey!inner(name),
      services!inner(name)
    `
    )
    .eq("id", appointmentId);

  if (ctx.profile.role === "customer") {
    if (!ctx.customerId) return null;
    query = query.eq("customer_id", ctx.customerId);
  }

  const { data: appt } = await query.maybeSingle();
  if (!appt) return null;

  const customer = appt.customers as unknown as {
    customer_code: string;
    profiles: { full_name: string; phone: string | null; email: string };
  };
  const artist = appt.artists as unknown as { display_name: string };
  const studio = appt.studios as unknown as { name: string };
  const service = appt.services as unknown as { name: string };

  return {
    appointmentId: appt.id,
    customerId: appt.customer_id,
    customerName: customer.profiles.full_name,
    customerCode: customer.customer_code,
    customerPhone: customer.profiles.phone,
    customerEmail: customer.profiles.email,
    serviceName: service.name,
    artistName: artist.display_name,
    studioName: studio.name,
    startsAtIso: appt.starts_at,
    status: appt.status,
    consentSignedAt: appt.consent_signed_at,
    consentSignatureName: appt.consent_signature_name,
    consentSignatureData: appt.consent_signature_data,
    consentVersion: appt.consent_version,
    consentIp: ctx.profile.role === "admin" ? appt.consent_ip : null,
    consentDeclarations:
      (appt.consent_health_declarations as Record<string, unknown> | null) ?? null,
  };
}

export async function submitAppointmentConsent(params: {
  ctx: SessionContext;
  rawBody: unknown;
  headers: Headers;
  appointmentIdOverride?: string;
}): Promise<{ ok: true; status: 200; appointment: unknown } | { ok: false; status: number; error: string }> {
  const { ctx, rawBody, headers, appointmentIdOverride } = params;

  if (
    (ctx.profile.role !== "customer" || !ctx.customerId) &&
    ctx.profile.role !== "admin"
  ) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const limit = await consumeRateLimit(`consent:user:${ctx.userId}`, 600, 15);
  if (!limit.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.`,
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === "object"
      ? {
          ...(rawBody as Record<string, unknown>),
          ...(appointmentIdOverride ? { appointmentId: appointmentIdOverride } : {}),
        }
      : rawBody;

  const parsed = appointmentConsentSchema.safeParse(bodyObj);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid consent submission",
    };
  }

  const input = parsed.data;
  const admin = getSupabaseAdmin();
  const ssr = await createSupabaseServerClient();

  let lookup = admin
    .from("appointments")
    .select("id, customer_id, status, consent_signed_at")
    .eq("id", input.appointmentId);

  if (ctx.profile.role === "customer") {
    lookup = lookup.eq("customer_id", ctx.customerId!);
  }

  const { data: appt } = await lookup.maybeSingle();
  if (!appt) {
    return { ok: false, status: 404, error: "Appointment not found" };
  }

  if (["cancelled", "no_show", "completed"].includes(appt.status)) {
    return {
      ok: false,
      status: 400,
      error: "Consent can only be signed for an upcoming appointment.",
    };
  }

  if (appt.consent_signed_at) {
    return {
      ok: false,
      status: 409,
      error: "Pre-visit consent is already signed for this appointment.",
    };
  }

  const ip = getClientIpFromHeaders(headers);
  const signedAt = new Date().toISOString();

  const declarations = {
    ageAndSobrietyConfirmed: input.ageAndSobrietyConfirmed,
    permanenceAndVariationAccepted: input.permanenceAndVariationAccepted,
    medicalRisksAcknowledged: input.medicalRisksAcknowledged,
    healthConditionsDisclosed: input.healthConditionsDisclosed,
    aftercareResponsibilityAccepted: input.aftercareResponsibilityAccepted,
    medicalNotes: input.medicalNotes || null,
    collectedByRole: ctx.profile.role,
  };

  let updateQuery = ssr
    .from("appointments")
    .update({
      consent_signed_at: signedAt,
      consent_signature_name: input.signatureName,
      consent_signature_data: input.signatureDrawingDataUrl,
      consent_health_declarations: declarations,
      consent_ip: ip,
      consent_version: CONSENT_FORM_VERSION,
    })
    .eq("id", appt.id);

  if (ctx.profile.role === "customer") {
    updateQuery = updateQuery.eq("customer_id", ctx.customerId!);
  }

  const { data: updated, error } = await updateQuery
    .select(
      "id, consent_signed_at, consent_signature_name, consent_signature_data, consent_version, consent_health_declarations"
    )
    .single();

  if (error) {
    return { ok: false, status: 400, error: error.message };
  }

  await admin.from("audit_log").insert({
    table_name: "appointments",
    record_id: appt.id,
    action:
      ctx.profile.role === "admin"
        ? "PRE_VISIT_CONSENT_COLLECTED_BY_ADMIN"
        : "PRE_VISIT_CONSENT_SIGNED",
    actor_id: ctx.userId,
    actor_role: ctx.profile.role,
    new_data: {
      consent_signed_at: signedAt,
      consent_version: CONSENT_FORM_VERSION,
      signature_name: input.signatureName,
      collected_in_studio: ctx.profile.role === "admin",
    },
  });

  return { ok: true, status: 200, appointment: updated };
}
