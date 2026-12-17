import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const reviewSchema = z.object({
  timeOffId: z.string().uuid(),
  status: z.enum(["approved", "rejected"]),
});

export async function PATCH(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from("time_off")
    .update({
      status: parsed.data.status,
      reviewed_by: ctx.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.timeOffId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
