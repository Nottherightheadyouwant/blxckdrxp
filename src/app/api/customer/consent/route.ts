import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { submitAppointmentConsent } from "@/lib/data/consent";

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const result = await submitAppointmentConsent({
    ctx,
    rawBody: body,
    headers: request.headers,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({ ok: true, appointment: result.appointment });
}
