import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import {
  getAuthorizedConsentDetail,
  submitAppointmentConsent,
} from "@/lib/data/consent";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ appointmentId: string }> }
) {
  const ctx = await getCurrentSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { appointmentId } = await context.params;
  const detail = await getAuthorizedConsentDetail(ctx, appointmentId);
  if (!detail) {
    return NextResponse.json(
      { error: "Consent record not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { consent: detail },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ appointmentId: string }> }
) {
  const ctx = await getCurrentSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { appointmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const result = await submitAppointmentConsent({
    ctx,
    rawBody: body,
    headers: request.headers,
    appointmentIdOverride: appointmentId,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({ ok: true, appointment: result.appointment });
}
