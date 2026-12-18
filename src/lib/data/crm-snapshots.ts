import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { syncPastAcceptedAppointments } from "@/lib/data/appointment-lifecycle";
import type { SessionContext } from "@/lib/auth/session";
import type {
  AppointmentStatus,
  AuditLogRow,
  MediaRow,
  ServiceRow,
  StudioRow,
  TimeOffStatus,
  WorkingHoursRow,
} from "@/types/database";

export interface AdminAppointment {
  id: string;
  customer_id: string;
  artist_id: string;
  studio_id: string;
  service_id: string;
  has_artist_preference: boolean;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  idea_description: string;
  placement: string;
  approximate_size: string;
  proposed_starts_at: string | null;
  proposed_ends_at: string | null;
  cancellation_reason: string | null;
  consent_signed_at: string | null;
  consent_signature_name: string | null;
  consent_version: string | null;
  consent_health_declarations: Record<string, unknown> | null;
  customers: {
    customer_code: string;
    profiles: { full_name: string; phone: string | null; email: string };
  };
  artists: { display_name: string; artist_code: string };
  studios: { name: string; city: string };
  services: { name: string };
}

export interface AdminCustomer {
  id: string;
  customer_code: string;
  is_18_plus_confirmed: boolean;
  is_walk_in: boolean;
  admin_notes: string | null;
  created_at: string;
  profiles: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    is_active: boolean;
    deletion_status: string;
  };
}

export interface AdminArtist {
  id: string;
  artist_code: string;
  slug: string;
  display_name: string;
  role_title: string;
  specialties: string[];
  is_public: boolean;
  is_active: boolean;
  profiles: { email: string; phone: string | null };
}

export interface AdminTimeOff {
  id: string;
  artist_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  status: TimeOffStatus;
  artists: { display_name: string; artist_code: string };
}

export interface AdminWorkRecordSummary {
  id: string;
  appointment_id: string;
  artist_id: string;
  customer_id: string;
  actual_duration_minutes: number;
  amount_inr: number;
  completed_at: string;
}

export interface AdminSnapshot {
  appointments: AdminAppointment[];
  customers: AdminCustomer[];
  artists: AdminArtist[];
  studios: StudioRow[];
  services: ServiceRow[];
  workingHours: WorkingHoursRow[];
  timeOffs: AdminTimeOff[];
  workRecords: AdminWorkRecordSummary[];
  mediaRows: MediaRow[];
  auditLogs: AuditLogRow[];
}

export interface ArtistAppointmentItem {
  id: string;
  customer_id: string;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  idea_description: string;
  placement: string;
  approximate_size: string;
  consent_signed_at: string | null;
  consent_health_declarations: Record<string, unknown> | null;
  studios: { name: string; city: string };
  services: { name: string };
}

export interface ArtistCustomerCard {
  customer_id: string;
  customer_code: string;
  full_name: string;
  phone: string | null;
}

export interface ArtistWorkRecordItem {
  id: string;
  appointment_id: string;
  customer_id: string;
  actual_duration_minutes: number;
  amount_inr: number;
  artist_notes: string | null;
  customer_public_consent: boolean;
  completed_at: string;
  studios: { name: string };
  services: { name: string };
}

export interface ArtistTimeOffItem {
  id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  status: TimeOffStatus;
  studio_id: string | null;
}

export interface ArtistStudioOption {
  id: string;
  name: string;
  city: string;
}

export interface ArtistMediaItem {
  id: string;
  appointment_id: string | null;
  work_record_id: string | null;
  kind: string;
}

export interface ArtistSnapshot {
  appointments: ArtistAppointmentItem[];
  customerCards: ArtistCustomerCard[];
  workRecords: ArtistWorkRecordItem[];
  timeOffs: ArtistTimeOffItem[];
  studios: ArtistStudioOption[];
  mediaItems: ArtistMediaItem[];
}

export interface CustomerAppointmentItem {
  id: string;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  idea_description: string;
  placement: string;
  approximate_size: string;
  proposed_starts_at: string | null;
  proposed_ends_at: string | null;
  cancellation_reason: string | null;
  consent_signed_at: string | null;
  consent_signature_name: string | null;
  artists: { display_name: string; artist_code: string };
  studios: { name: string; city: string; address: string };
  services: { name: string };
}

export interface CustomerWorkRecordItem {
  id: string;
  actual_duration_minutes: number;
  amount_inr: number;
  artist_notes: string | null;
  customer_public_consent: boolean;
  completed_at: string;
  artists: { display_name: string };
  studios: { name: string };
  services: { name: string };
}

export interface CustomerMediaItem {
  id: string;
  kind: string;
  appointment_id?: string | null;
  work_record_id?: string | null;
  caption: string | null;
}

export interface CustomerSnapshot {
  appointments: CustomerAppointmentItem[];
  workRecords: CustomerWorkRecordItem[];
  referenceMedia: CustomerMediaItem[];
  workMedia: CustomerMediaItem[];
}

export async function fetchAdminSnapshot(): Promise<AdminSnapshot> {
  await syncPastAcceptedAppointments();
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
        consent_signed_at, consent_signature_name, consent_version, consent_health_declarations,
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
      .select(
        "id, appointment_id, artist_id, customer_id, actual_duration_minutes, amount_inr, completed_at"
      ),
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

  return {
    appointments: (appointments ?? []) as unknown as AdminAppointment[],
    customers: (customers ?? []) as unknown as AdminCustomer[],
    artists: (artists ?? []) as unknown as AdminArtist[],
    studios: (studios ?? []) as StudioRow[],
    services: (services ?? []) as ServiceRow[],
    workingHours: (workingHours ?? []) as WorkingHoursRow[],
    timeOffs: (timeOffs ?? []) as unknown as AdminTimeOff[],
    workRecords: (workRecords ?? []) as AdminWorkRecordSummary[],
    mediaRows: (mediaRows ?? []) as MediaRow[],
    auditLogs: (auditLogs ?? []) as AuditLogRow[],
  };
}

export async function fetchArtistSnapshot(
  ctx: SessionContext
): Promise<ArtistSnapshot> {
  await syncPastAcceptedAppointments();
  const ssr = await createSupabaseServerClient();
  const admin = getSupabaseAdmin();

  const [
    { data: appointments },
    { data: workRecords },
    { data: timeOffs },
    { data: studios },
  ] = await Promise.all([
    ssr
      .from("appointments")
      .select(
        `
        id, customer_id, status, starts_at, ends_at, duration_minutes,
        idea_description, placement, approximate_size,
        consent_signed_at, consent_health_declarations,
        studios!appointments_studio_id_fkey!inner(name, city),
        services!inner(name)
      `
      )
      .eq("artist_id", ctx.artistId!)
      .order("starts_at", { ascending: true }),
    ssr
      .from("work_records")
      .select(
        `
        id, appointment_id, customer_id, actual_duration_minutes, amount_inr,
        artist_notes, customer_public_consent, completed_at,
        studios!inner(name),
        services!inner(name)
      `
      )
      .eq("artist_id", ctx.artistId!)
      .order("completed_at", { ascending: false }),
    ssr
      .from("time_off")
      .select("id, starts_at, ends_at, reason, status, studio_id")
      .eq("artist_id", ctx.artistId!)
      .order("starts_at", { ascending: false }),
    ssr.from("studios").select("id, name, city").eq("is_active", true),
  ]);

  const customerIds = Array.from(
    new Set([
      ...(appointments ?? []).map((a) => a.customer_id),
      ...(workRecords ?? []).map((w) => w.customer_id),
    ])
  );
  const appointmentIds = (appointments ?? []).map((a) => a.id);

  const [{ data: customerCards }, { data: refMedia }] = await Promise.all([
    customerIds.length > 0
      ? ssr
          .from("artist_customer_cards")
          .select("customer_id, customer_code, full_name, phone")
          .in("customer_id", customerIds)
      : Promise.resolve({ data: [] as ArtistCustomerCard[] }),
    appointmentIds.length > 0
      ? admin
          .from("media")
          .select("id, appointment_id, work_record_id, kind")
          .in("appointment_id", appointmentIds)
      : Promise.resolve({ data: [] as ArtistMediaItem[] }),
  ]);

  return {
    appointments: (appointments ?? []) as unknown as ArtistAppointmentItem[],
    customerCards: (customerCards ?? []) as ArtistCustomerCard[],
    workRecords: (workRecords ?? []) as unknown as ArtistWorkRecordItem[],
    timeOffs: (timeOffs ?? []) as ArtistTimeOffItem[],
    studios: (studios ?? []) as ArtistStudioOption[],
    mediaItems: (refMedia ?? []) as ArtistMediaItem[],
  };
}

export async function fetchCustomerSnapshot(
  ctx: SessionContext
): Promise<CustomerSnapshot> {
  await syncPastAcceptedAppointments();
  const admin = getSupabaseAdmin();

  const [{ data: appointments }, { data: workRecords }, { data: mediaRows }] =
    await Promise.all([
      admin
        .from("appointments")
        .select(
          `
          id, status, starts_at, ends_at, duration_minutes, idea_description, placement, approximate_size,
          proposed_starts_at, proposed_ends_at, cancellation_reason,
          consent_signed_at, consent_signature_name,
          artists!appointments_artist_id_fkey!inner(display_name, artist_code),
          studios!appointments_studio_id_fkey!inner(name, city, address),
          services!inner(name)
        `
        )
        .eq("customer_id", ctx.customerId!)
        .order("starts_at", { ascending: false }),
      admin
        .from("work_records")
        .select(
          `
          id, actual_duration_minutes, amount_inr, artist_notes, customer_public_consent, completed_at,
          artists!inner(display_name),
          studios!inner(name),
          services!inner(name)
        `
        )
        .eq("customer_id", ctx.customerId!)
        .order("completed_at", { ascending: false }),
      admin
        .from("media")
        .select("id, kind, appointment_id, work_record_id, caption")
        .eq("uploaded_by", ctx.userId)
        .order("created_at", { ascending: false }),
    ]);

  const workRecordIds = (workRecords ?? []).map((w) => w.id);
  const { data: workPhotos } =
    workRecordIds.length > 0
      ? await admin
          .from("media")
          .select("id, kind, work_record_id, caption")
          .in("work_record_id", workRecordIds)
      : { data: [] };

  return {
    appointments: (appointments ?? []) as unknown as CustomerAppointmentItem[],
    workRecords: (workRecords ?? []) as unknown as CustomerWorkRecordItem[],
    referenceMedia: (mediaRows ?? []) as CustomerMediaItem[],
    workMedia: (workPhotos ?? []) as CustomerMediaItem[],
  };
}
