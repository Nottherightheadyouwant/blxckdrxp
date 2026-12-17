import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/schemas";
import { getDashboardPathForRole } from "@/lib/auth/session";
import type { UserRole } from "@/types/database";

const GENERIC_AUTH_ERROR = "Invalid ID, email, or password.";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment is not configured." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid login input." },
      { status: 400 }
    );
  }

  const ip = getClientIpFromHeaders(request.headers);
  const rawIdentifier = parsed.data.identifier.trim();
  const normalizedId = rawIdentifier.toUpperCase();

  const ipLimit = await consumeRateLimit(`login:ip:${ip}`, 600, 15);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Try again in ${ipLimit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const idLimit = await consumeRateLimit(
    `login:id:${rawIdentifier.toLowerCase()}`,
    600,
    8
  );
  if (!idLimit.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Try again in ${idLimit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const admin = getSupabaseAdmin();
  let resolvedEmail: string | null = null;
  let profileMeta: {
    id: string;
    role: UserRole;
    is_active: boolean;
    must_change_password: boolean;
    deletion_status: string;
  } | null = null;

  if (/^BD-C-\d+$/i.test(normalizedId)) {
    const { data: customer } = await admin
      .from("customers")
      .select("profile_id")
      .eq("customer_code", normalizedId)
      .maybeSingle();

    if (customer?.profile_id) {
      const { data: prof } = await admin
        .from("profiles")
        .select("id, email, role, is_active, must_change_password, deletion_status")
        .eq("id", customer.profile_id)
        .maybeSingle();

      if (prof) {
        resolvedEmail = prof.email;
        profileMeta = prof;
      }
    }
  } else if (/^BD-A-\d+$/i.test(normalizedId)) {
    const { data: artist } = await admin
      .from("artists")
      .select("profile_id, is_active")
      .eq("artist_code", normalizedId)
      .maybeSingle();

    if (artist?.profile_id && artist.is_active) {
      const { data: prof } = await admin
        .from("profiles")
        .select("id, email, role, is_active, must_change_password, deletion_status")
        .eq("id", artist.profile_id)
        .maybeSingle();

      if (prof) {
        resolvedEmail = prof.email;
        profileMeta = prof;
      }
    }
  } else {
    const emailCandidate = rawIdentifier.toLowerCase();
    const { data: prof } = await admin
      .from("profiles")
      .select("id, email, role, is_active, must_change_password, deletion_status")
      .eq("email", emailCandidate)
      .maybeSingle();

    if (prof) {
      resolvedEmail = prof.email;
      profileMeta = prof;
    }
  }

  if (
    !resolvedEmail ||
    !profileMeta ||
    !profileMeta.is_active ||
    profileMeta.deletion_status === "completed"
  ) {
    return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: resolvedEmail,
    password: parsed.data.password,
  });

  if (signInError) {
    return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
  }

  const redirectTo = profileMeta.must_change_password
    ? "/change-password"
    : getDashboardPathForRole(profileMeta.role);

  return NextResponse.json({
    ok: true,
    role: profileMeta.role,
    mustChangePassword: profileMeta.must_change_password,
    redirectTo,
  });
}
