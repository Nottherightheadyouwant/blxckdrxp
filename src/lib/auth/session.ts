import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";
import type { ProfileRow, UserRole } from "@/types/database";

export interface SessionContext {
  userId: string;
  profile: ProfileRow;
  artistId: string | null;
  artistCode: string | null;
  customerId: string | null;
  customerCode: string | null;
}

export async function getCurrentSessionContext(): Promise<SessionContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const admin = getSupabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<ProfileRow>();

  if (!profile || !profile.is_active || profile.deletion_status === "completed") {
    return null;
  }

  let artistId: string | null = null;
  let artistCode: string | null = null;
  let customerId: string | null = null;
  let customerCode: string | null = null;

  if (profile.role === "artist") {
    const { data: artist } = await admin
      .from("artists")
      .select("id, artist_code, is_active")
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (!artist || !artist.is_active) {
      return null;
    }
    artistId = artist.id;
    artistCode = artist.artist_code;
  }

  if (profile.role === "customer") {
    const { data: customer } = await admin
      .from("customers")
      .select("id, customer_code")
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (customer) {
      customerId = customer.id;
      customerCode = customer.customer_code;
    }
  }

  return {
    userId: user.id,
    profile,
    artistId,
    artistCode,
    customerId,
    customerCode,
  };
}

export async function requireRole(allowedRoles: UserRole[]): Promise<SessionContext> {
  const ctx = await getCurrentSessionContext();
  if (!ctx) {
    redirect("/login");
  }

  if (ctx.profile.must_change_password) {
    redirect("/change-password");
  }

  if (!allowedRoles.includes(ctx.profile.role)) {
    redirect(getDashboardPathForRole(ctx.profile.role));
  }

  return ctx;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "artist":
      return "/artist";
    case "customer":
      return "/customer";
  }
}

export function generateOneTimePassword(length = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}
