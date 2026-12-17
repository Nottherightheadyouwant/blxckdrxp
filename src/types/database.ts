export type UserRole = "admin" | "artist" | "customer";

export type AppointmentStatus =
  | "pending"
  | "accepted"
  | "reschedule_proposed"
  | "completed"
  | "cancelled"
  | "no_show";

export type TimeOffStatus = "pending" | "approved" | "rejected";

export type MediaKind =
  | "gallery_tattoo"
  | "stencil"
  | "reference"
  | "work_photo"
  | "artist_portrait";

export type DeletionStatus = "none" | "requested" | "completed";

export type WeekdayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

export interface StudioDayHours {
  open: string; // HH:mm in Asia/Kolkata
  close: string; // HH:mm in Asia/Kolkata
  closed: boolean;
}

export type StudioHoursMap = Record<WeekdayKey, StudioDayHours>;

export interface ProfileRow {
  id: string;
  role: UserRole;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  must_change_password: boolean;
  dpdp_consent_at: string | null;
  deletion_status: DeletionStatus;
  deletion_requested_at: string | null;
  deletion_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudioRow {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  hours: StudioHoursMap;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ArtistRow {
  id: string;
  profile_id: string;
  artist_code: string;
  slug: string;
  display_name: string;
  role_title: string;
  specialties: string[];
  portrait_path: string | null;
  is_public: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  profile_id: string;
  customer_code: string;
  is_18_plus_confirmed: boolean;
  is_walk_in: boolean;
  admin_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkingHoursRow {
  id: string;
  artist_id: string;
  studio_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_working: boolean;
}

export interface TimeOffRow {
  id: string;
  artist_id: string;
  studio_id: string | null;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  status: TimeOffStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ServiceRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  default_duration_minutes: number;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface AppointmentRow {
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
  proposed_artist_id: string | null;
  proposed_studio_id: string | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  reminder_sent_at: string | null;
  consent_signed_at: string | null;
  consent_signature_name: string | null;
  consent_signature_data: string | null;
  consent_health_declarations: Record<string, unknown> | null;
  consent_ip: string | null;
  consent_version: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkRecordRow {
  id: string;
  appointment_id: string;
  artist_id: string;
  customer_id: string;
  studio_id: string;
  service_id: string;
  actual_duration_minutes: number;
  amount_inr: number;
  artist_notes: string | null;
  customer_public_consent: boolean;
  completed_at: string;
  created_at: string;
}

export interface MediaRow {
  id: string;
  kind: MediaKind;
  bucket: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  appointment_id: string | null;
  work_record_id: string | null;
  artist_id: string | null;
  service_id: string | null;
  stencil_media_id: string | null;
  caption: string | null;
  is_public: boolean;
  customer_consent_granted: boolean;
  uploaded_by: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: number;
  table_name: string;
  record_id: string;
  action: string;
  actor_id: string | null;
  actor_role: UserRole | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}
