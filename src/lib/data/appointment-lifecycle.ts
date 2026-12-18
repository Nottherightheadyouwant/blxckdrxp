import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Transitions any `accepted` appointments whose scheduled end time (`ends_at`)
 * has already passed to `completed`, logging each transition in `audit_log`.
 * If the client did not attend, Admin can still switch `completed` -> `no_show`.
 */
export async function syncPastAcceptedAppointments(): Promise<number> {
  const admin = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  const { data: overdueAccepted } = await admin
    .from("appointments")
    .select("id, starts_at, ends_at")
    .eq("status", "accepted")
    .lte("ends_at", nowIso);

  if (!overdueAccepted || overdueAccepted.length === 0) {
    return 0;
  }

  const targetIds = overdueAccepted.map((row) => row.id);
  const { data: updated, error } = await admin
    .from("appointments")
    .update({ status: "completed" })
    .in("id", targetIds)
    .eq("status", "accepted")
    .select("id");

  if (error || !updated || updated.length === 0) {
    return 0;
  }

  await admin.from("audit_log").insert(
    updated.map((row) => ({
      table_name: "appointments",
      record_id: row.id,
      action: "AUTO_COMPLETED_AFTER_SLOT",
      actor_id: null,
      actor_role: null,
      old_data: { status: "accepted" },
      new_data: { status: "completed", completed_at_auto: nowIso },
      reason: "Scheduled appointment slot end time passed",
    }))
  );

  return updated.length;
}
