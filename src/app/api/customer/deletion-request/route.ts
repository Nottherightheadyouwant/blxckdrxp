import { NextResponse } from "next/server";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { dpdpDeletionRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = await consumeRateLimit(`dpdp-delete:user:${ctx.userId}`, 3600, 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many deletion requests submitted. Please check your status or contact studio support." },
      { status: 429 }
    );
  }

  const parsed = dpdpDeletionRequestSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid deletion request" },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from("profiles")
    .update({
      deletion_status: "requested",
      deletion_requested_at: new Date().toISOString(),
      deletion_reason: parsed.data.reason,
    })
    .eq("id", ctx.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await admin.from("audit_log").insert({
    table_name: "profiles",
    record_id: ctx.userId,
    action: "DPDP_DELETION_REQUESTED",
    actor_id: ctx.userId,
    actor_role: ctx.profile.role,
    reason: parsed.data.reason,
  });

  return NextResponse.json({ ok: true });
}
