import React from "react";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { CrmShell } from "@/components/crm/CrmShell";
import { AdminDashboard } from "@/components/crm/AdminDashboard";

export const metadata: Metadata = {
  title: "Admin CRM",
  description: "Black Drop Tattoo Art studio administration and scheduling CRM.",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const ctx = await requireRole(["admin"]);
  const admin = getSupabaseAdmin();

  const [
    { data: appointments },
    { data: customers },
    { data: artists },
    { data: studios },
    { data: services },
    { data: workingHours },
    { data: timeOffs },
    { data: workRecords },
    { data: mediaRows },
    { data: auditLogs },
  ] = await Promise.all([
    admin
      .from("appointments")
      .select(
        `
        id, customer_id, artist_id, studio_id, service_id, has_artist_preference,
        status, starts_at, ends_at, duration_minutes, idea_description, placement, approximate_size,
        proposed_starts_at, proposed_ends_at, cancellation_reason, created_at,
        consent_signed_at, consent_signature_name, consent_health_declarations,
        customers!inner(customer_code, profiles!inner(full_name, phone, email)),
        artists!appointments_artist_id_fkey!inner(display_name, artist_code),
        studios!appointments_studio_id_fkey!inner(name, city),
        services!inner(name)
      `
      )
      .order("starts_at", { ascending: true }),
    admin
      .from("customers")
      .select(
        `
        id, customer_code, is_18_plus_confirmed, is_walk_in, admin_notes, created_at,
        profiles!inner(id, full_name, email, phone, is_active, deletion_status)
      `
      )
      .order("created_at", { ascending: false }),
    admin
      .from("artists")
      .select(
        `
        id, artist_code, slug, display_name, role_title, specialties, is_public, is_active,
        profiles!inner(email, phone)
      `
      )
      .order("artist_code", { ascending: true }),
    admin.from("studios").select("*").order("city", { ascending: true }),
    admin.from("services").select("*").order("sort_order", { ascending: true }),
    admin.from("working_hours").select("*").order("day_of_week", { ascending: true }),
    admin
      .from("time_off")
      .select("*, artists!inner(display_name, artist_code)")
      .order("created_at", { ascending: false }),
    admin
      .from("work_records")
      .select("id, appointment_id, artist_id, customer_id, actual_duration_minutes, amount_inr, completed_at"),
    admin
      .from("media")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <CrmShell role="admin" displayName={ctx.profile.full_name} accountCode="ADMIN">
      <AdminDashboard
        appointments={(appointments ?? []) as unknown as Parameters<typeof AdminDashboard>[0]["appointments"]}
        customers={(customers ?? []) as unknown as Parameters<typeof AdminDashboard>[0]["customers"]}
        artists={(artists ?? []) as unknown as Parameters<typeof AdminDashboard>[0]["artists"]}
        studios={(studios ?? []) as unknown as Parameters<typeof AdminDashboard>[0]["studios"]}
        services={services ?? []}
        workingHours={workingHours ?? []}
        timeOffs={(timeOffs ?? []) as unknown as Parameters<typeof AdminDashboard>[0]["timeOffs"]}
        workRecords={workRecords ?? []}
        mediaRows={mediaRows ?? []}
        auditLogs={auditLogs ?? []}
      />
    </CrmShell>
  );
}
