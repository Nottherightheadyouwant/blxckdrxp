import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateOneTimePassword,
  getCurrentSessionContext,
} from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createWalkInCustomerSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim().toLowerCase();

  const admin = getSupabaseAdmin();
  const { data: customers, error } = await admin
    .from("customers")
    .select(
      `
      id,
      customer_code,
      is_18_plus_confirmed,
      is_walk_in,
      admin_notes,
      created_at,
      profiles!inner(id, email, full_name, phone, is_active, deletion_status)
    `
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const filtered = (customers ?? []).filter((row) => {
    if (!query) return true;
    const prof = row.profiles as unknown as {
      full_name: string;
      phone: string | null;
      email: string;
    };
    return (
      row.customer_code.toLowerCase().includes(query) ||
      prof.full_name.toLowerCase().includes(query) ||
      (prof.phone ?? "").toLowerCase().includes(query) ||
      prof.email.toLowerCase().includes(query)
    );
  });

  return NextResponse.json({ customers: filtered });
}

export async function POST(request: Request) {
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

  const parsed = createWalkInCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid customer data" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = getSupabaseAdmin();
  const tempPassword = generateOneTimePassword(12);

  const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
    email: input.email,
    password: tempPassword,
    email_confirm: true,
    app_metadata: { role: "customer" },
    user_metadata: { full_name: input.fullName },
  });

  if (authErr || !createdAuth.user) {
    return NextResponse.json(
      { error: authErr?.message || "Failed to create customer user" },
      { status: 400 }
    );
  }

  const profileId = createdAuth.user.id;
  const { error: profErr } = await admin.from("profiles").insert({
    id: profileId,
    role: "customer",
    email: input.email,
    full_name: input.fullName,
    phone: input.phone,
    must_change_password: true,
    dpdp_consent_at: new Date().toISOString(),
  });

  if (profErr) {
    await admin.auth.admin.deleteUser(profileId);
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  const { data: customer, error: custErr } = await admin
    .from("customers")
    .insert({
      profile_id: profileId,
      customer_code: "",
      is_18_plus_confirmed: true,
      is_walk_in: true,
      admin_notes: input.adminNotes ?? null,
    })
    .select("id, customer_code")
    .single();

  if (custErr || !customer) {
    await admin.auth.admin.deleteUser(profileId);
    return NextResponse.json({ error: "Failed to create customer" }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      customerId: customer.id,
      customerCode: customer.customer_code,
      temporaryPassword: tempPassword,
    },
    { status: 201 }
  );
}

const patchCustomerSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_notes"),
    customerId: z.string().uuid(),
    adminNotes: z.string().max(2000),
  }),
  z.object({
    action: z.literal("reset_password"),
    customerId: z.string().uuid(),
  }),
]);

export async function PATCH(request: Request) {
  const ctx = await getCurrentSessionContext();
  if (!ctx || ctx.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = patchCustomerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (parsed.data.action === "update_notes") {
    const { error } = await admin
      .from("customers")
      .update({ admin_notes: parsed.data.adminNotes })
      .eq("id", parsed.data.customerId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const { data: customer } = await admin
    .from("customers")
    .select("profile_id")
    .eq("id", parsed.data.customerId)
    .maybeSingle();

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const tempPassword = generateOneTimePassword(12);
  const { error: resetErr } = await admin.auth.admin.updateUserById(
    customer.profile_id,
    { password: tempPassword }
  );
  if (resetErr) {
    return NextResponse.json({ error: resetErr.message }, { status: 400 });
  }

  await admin
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", customer.profile_id);

  return NextResponse.json({ ok: true, temporaryPassword: tempPassword });
}
