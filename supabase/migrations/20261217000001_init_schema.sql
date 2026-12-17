-- Black Drop Tattoo Art — Initial Schema, Triggers, RLS Policies & Storage
-- Timezone convention: all timestamps stored as timestamptz (UTC), business logic in Asia/Kolkata (+05:30).

-- ---------------------------------------------------------------------------
-- 1. Extensions & Private Schema
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Enums & Sequences
-- ---------------------------------------------------------------------------
CREATE TYPE public.user_role AS ENUM ('admin', 'artist', 'customer');

CREATE TYPE public.appointment_status AS ENUM (
  'pending',
  'accepted',
  'reschedule_proposed',
  'completed',
  'cancelled',
  'no_show'
);

CREATE TYPE public.time_off_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TYPE public.media_kind AS ENUM (
  'gallery_tattoo',
  'stencil',
  'reference',
  'work_photo',
  'artist_portrait'
);

CREATE TYPE public.deletion_status AS ENUM ('none', 'requested', 'completed');

-- Never-reused ID sequences
CREATE SEQUENCE public.customer_code_seq START WITH 1 INCREMENT BY 1 NO CYCLE;
CREATE SEQUENCE public.artist_code_seq START WITH 1 INCREMENT BY 1 NO CYCLE;

-- ---------------------------------------------------------------------------
-- 3. Core Tables (12 public tables)
-- ---------------------------------------------------------------------------

-- 3.1 profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT false,
  dpdp_consent_at timestamptz,
  deletion_status public.deletion_status NOT NULL DEFAULT 'none',
  deletion_requested_at timestamptz,
  deletion_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 studios
CREATE TABLE public.studios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  address text NOT NULL,
  city text NOT NULL,
  latitude numeric(9, 7),
  longitude numeric(10, 7),
  phone text,
  -- Expected keys: mon, tue, wed, thu, fri, sat, sun -> {"open":"11:00","close":"20:00","closed":false} in Asia/Kolkata
  hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.3 artists
CREATE TABLE public.artists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  artist_code text NOT NULL UNIQUE, -- BD-A-01
  slug text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role_title text NOT NULL,
  specialties text[] NOT NULL DEFAULT '{}',
  portrait_path text,
  is_public boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.4 customers
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_code text NOT NULL UNIQUE, -- BD-C-00001
  is_18_plus_confirmed boolean NOT NULL DEFAULT false,
  is_walk_in boolean NOT NULL DEFAULT false,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 artist_studios
CREATE TABLE public.artist_studios (
  artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
  studio_id uuid NOT NULL REFERENCES public.studios(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  PRIMARY KEY (artist_id, studio_id)
);

-- 3.6 working_hours (per artist, studio, weekday in Asia/Kolkata)
CREATE TABLE public.working_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
  studio_id uuid NOT NULL REFERENCES public.studios(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Sunday .. 6 = Saturday
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_working boolean NOT NULL DEFAULT true,
  CONSTRAINT working_hours_valid_range CHECK (end_time > start_time),
  UNIQUE (artist_id, studio_id, day_of_week)
);

-- 3.7 time_off (artist holidays / blocked time)
CREATE TABLE public.time_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
  studio_id uuid REFERENCES public.studios(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text,
  status public.time_off_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT time_off_valid_range CHECK (ends_at > starts_at)
);

-- 3.8 services
CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  default_duration_minutes integer NOT NULL CHECK (default_duration_minutes > 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3.9 appointments
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT,
  studio_id uuid NOT NULL REFERENCES public.studios(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  has_artist_preference boolean NOT NULL DEFAULT true,
  status public.appointment_status NOT NULL DEFAULT 'pending',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  duration_minutes integer GENERATED ALWAYS AS (
    (EXTRACT(EPOCH FROM (ends_at - starts_at))::integer) / 60
  ) STORED,
  idea_description text NOT NULL,
  placement text NOT NULL,
  approximate_size text NOT NULL,
  proposed_starts_at timestamptz,
  proposed_ends_at timestamptz,
  proposed_artist_id uuid REFERENCES public.artists(id) ON DELETE SET NULL,
  proposed_studio_id uuid REFERENCES public.studios(id) ON DELETE SET NULL,
  cancellation_reason text,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reminder_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appointments_valid_range CHECK (ends_at > starts_at),
  CONSTRAINT appointments_valid_proposed_range CHECK (
    proposed_starts_at IS NULL OR (proposed_ends_at IS NOT NULL AND proposed_ends_at > proposed_starts_at)
  ),
  -- Prevent overlapping active slots for the same artist at DB level
  CONSTRAINT appointments_no_artist_overlap EXCLUDE USING gist (
    artist_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('pending', 'accepted', 'reschedule_proposed'))
);

CREATE INDEX idx_appointments_studio_starts ON public.appointments (studio_id, starts_at);
CREATE INDEX idx_appointments_artist_starts ON public.appointments (artist_id, starts_at);
CREATE INDEX idx_appointments_customer_starts ON public.appointments (customer_id, starts_at);
CREATE INDEX idx_appointments_status ON public.appointments (status);

-- 3.10 work_records
CREATE TABLE public.work_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL UNIQUE REFERENCES public.appointments(id) ON DELETE RESTRICT,
  artist_id uuid NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  studio_id uuid NOT NULL REFERENCES public.studios(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  actual_duration_minutes integer NOT NULL CHECK (actual_duration_minutes > 0),
  amount_inr numeric(10, 2) NOT NULL CHECK (amount_inr >= 0),
  artist_notes text,
  customer_public_consent boolean NOT NULL DEFAULT false,
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3.11 media
CREATE TABLE public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind public.media_kind NOT NULL,
  bucket text NOT NULL,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE CASCADE,
  work_record_id uuid REFERENCES public.work_records(id) ON DELETE CASCADE,
  artist_id uuid REFERENCES public.artists(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  stencil_media_id uuid REFERENCES public.media(id) ON DELETE SET NULL,
  caption text,
  is_public boolean NOT NULL DEFAULT false,
  customer_consent_granted boolean NOT NULL DEFAULT false,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_public_kind_check CHECK (
    NOT is_public OR kind IN ('gallery_tattoo', 'stencil', 'artist_portrait')
  )
);

-- 3.12 audit_log
CREATE TABLE public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role public.user_role,
  old_data jsonb,
  new_data jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_record ON public.audit_log (table_name, record_id, created_at DESC);

-- Private rate-limiting store
CREATE TABLE private.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 1
);

-- ---------------------------------------------------------------------------
-- 4. Functions & Triggers
-- ---------------------------------------------------------------------------

-- Updated_at helper
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_studios_updated_at BEFORE UPDATE ON public.studios
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_artists_updated_at BEFORE UPDATE ON public.artists
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_appointments_updated_at BEFORE UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Immutable Customer & Artist ID generators
CREATE OR REPLACE FUNCTION private.assign_customer_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.customer_code IS NULL OR NEW.customer_code = '' THEN
    NEW.customer_code := 'BD-C-' || lpad(nextval('public.customer_code_seq')::text, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.protect_customer_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.customer_code IS DISTINCT FROM OLD.customer_code THEN
    RAISE EXCEPTION 'customer_code is immutable and cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_customers_assign_code BEFORE INSERT ON public.customers
FOR EACH ROW EXECUTE FUNCTION private.assign_customer_code();

CREATE TRIGGER trg_customers_protect_code BEFORE UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION private.protect_customer_code();

CREATE OR REPLACE FUNCTION private.assign_artist_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.artist_code IS NULL OR NEW.artist_code = '' THEN
    NEW.artist_code := 'BD-A-' || lpad(nextval('public.artist_code_seq')::text, 2, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.protect_artist_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.artist_code IS DISTINCT FROM OLD.artist_code THEN
    RAISE EXCEPTION 'artist_code is immutable and cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_artists_assign_code BEFORE INSERT ON public.artists
FOR EACH ROW EXECUTE FUNCTION private.assign_artist_code();

CREATE TRIGGER trg_artists_protect_code BEFORE UPDATE ON public.artists
FOR EACH ROW EXECUTE FUNCTION private.protect_artist_code();

-- Protect privileged profile fields when updated directly by non-admin authenticated user
CREATE OR REPLACE FUNCTION private.protect_profile_privileged_cols()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_role text;
BEGIN
  -- Allow service_role or postgres internal updates
  IF current_setting('role', true) = 'service_role' OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.role::text INTO caller_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF caller_role IS DISTINCT FROM 'admin' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.must_change_password IS DISTINCT FROM OLD.must_change_password THEN
      RAISE EXCEPTION 'Cannot modify privileged profile fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_protect_privileged BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION private.protect_profile_privileged_cols();

-- Audit log trigger for every appointment insert/update
CREATE OR REPLACE FUNCTION private.log_appointment_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role public.user_role;
  v_action text;
  v_reason text;
BEGIN
  v_actor_id := COALESCE(
    auth.uid(),
    NULLIF(current_setting('app.actor_id', true), '')::uuid
  );

  IF v_actor_id IS NOT NULL THEN
    SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_action := 'CREATED';
    INSERT INTO public.audit_log (table_name, record_id, action, actor_id, actor_role, old_data, new_data, reason)
    VALUES ('appointments', NEW.id, v_action, v_actor_id, v_actor_role, NULL, to_jsonb(NEW), NULL);
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    v_action := 'STATUS_' || upper(NEW.status::text);
  ELSIF NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.artist_id IS DISTINCT FROM OLD.artist_id
     OR NEW.studio_id IS DISTINCT FROM OLD.studio_id THEN
    v_action := 'MODIFIED';
  ELSE
    v_action := 'UPDATED';
  END IF;

  v_reason := COALESCE(
    NULLIF(current_setting('app.audit_reason', true), ''),
    NEW.cancellation_reason
  );

  INSERT INTO public.audit_log (table_name, record_id, action, actor_id, actor_role, old_data, new_data, reason)
  VALUES ('appointments', NEW.id, v_action, v_actor_id, v_actor_role, to_jsonb(OLD), to_jsonb(NEW), v_reason);

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_appointments_audit
AFTER INSERT OR UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION private.log_appointment_audit();

-- Rate limiter RPC (callable ONLY by service_role)
CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_key text,
  p_window_seconds integer,
  p_max_hits integer
)
RETURNS TABLE(allowed boolean, remaining integer, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := now();
  v_row private.rate_limits%ROWTYPE;
  v_elapsed integer;
BEGIN
  SELECT * INTO v_row FROM private.rate_limits WHERE key = p_key FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO private.rate_limits (key, window_start, hits)
    VALUES (p_key, v_now, 1);
    RETURN QUERY SELECT true, GREATEST(p_max_hits - 1, 0), 0;
    RETURN;
  END IF;

  v_elapsed := EXTRACT(EPOCH FROM (v_now - v_row.window_start))::integer;

  IF v_elapsed >= p_window_seconds THEN
    UPDATE private.rate_limits
    SET window_start = v_now, hits = 1
    WHERE key = p_key;
    RETURN QUERY SELECT true, GREATEST(p_max_hits - 1, 0), 0;
    RETURN;
  END IF;

  IF v_row.hits >= p_max_hits THEN
    RETURN QUERY SELECT false, 0, GREATEST(p_window_seconds - v_elapsed, 1);
    RETURN;
  END IF;

  UPDATE private.rate_limits
  SET hits = v_row.hits + 1
  WHERE key = p_key;

  RETURN QUERY SELECT true, GREATEST(p_max_hits - (v_row.hits + 1), 0), 0;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(text, integer, integer) TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Private RLS Helper Functions (never trust user_metadata)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.current_role()
RETURNS public.user_role
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.user_role;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT p.role INTO v_role
  FROM public.profiles p
  WHERE p.id = v_uid
    AND p.is_active = true
    AND p.deletion_status <> 'completed';

  RETURN v_role;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(private.current_role() = 'admin'::public.user_role, false);
$$;

CREATE OR REPLACE FUNCTION private.current_artist_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_artist_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT a.id INTO v_artist_id
  FROM public.artists a
  JOIN public.profiles p ON p.id = a.profile_id
  WHERE a.profile_id = v_uid
    AND a.is_active = true
    AND p.is_active = true
    AND p.role = 'artist'::public.user_role;

  RETURN v_artist_id;
END;
$$;

CREATE OR REPLACE FUNCTION private.current_customer_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_customer_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT c.id INTO v_customer_id
  FROM public.customers c
  JOIN public.profiles p ON p.id = c.profile_id
  WHERE c.profile_id = v_uid
    AND p.is_active = true
    AND p.deletion_status <> 'completed'
    AND p.role = 'customer'::public.user_role;

  RETURN v_customer_id;
END;
$$;

REVOKE ALL ON FUNCTION private.current_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.current_artist_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.current_customer_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.current_artist_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.current_customer_id() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Enable RLS on all 12 tables & Column Protections
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artist_studios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.working_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_off ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rate_limits ENABLE ROW LEVEL SECURITY;

-- Protect admin_notes from direct client SELECT (accessed by admin via service_role route)
REVOKE SELECT (admin_notes) ON public.customers FROM anon, authenticated;

-- Safe view for artists viewing appointment-necessary customer details
CREATE VIEW public.artist_customer_cards
WITH (security_invoker = true) AS
SELECT
  c.id AS customer_id,
  c.customer_code,
  p.full_name,
  p.phone
FROM public.customers c
JOIN public.profiles p ON p.id = c.profile_id;

GRANT SELECT ON public.artist_customer_cards TO authenticated;

-- Explicit Postgres role grants for Supabase Data API (RLS strictly scopes every table)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

GRANT SELECT ON
  public.studios,
  public.artists,
  public.artist_studios,
  public.working_hours,
  public.services,
  public.media
TO anon;

GRANT SELECT, INSERT, UPDATE ON
  public.profiles,
  public.artists,
  public.studios,
  public.appointments,
  public.work_records
TO authenticated;

GRANT SELECT (
  id,
  profile_id,
  customer_code,
  is_18_plus_confirmed,
  is_walk_in,
  created_at,
  updated_at
) ON public.customers TO authenticated;
GRANT INSERT, UPDATE ON public.customers TO authenticated;
REVOKE SELECT (admin_notes) ON public.customers FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.artist_studios,
  public.working_hours,
  public.time_off,
  public.services,
  public.media
TO authenticated;

GRANT SELECT ON public.audit_log TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. RLS Policies
-- ---------------------------------------------------------------------------

-- PROFILES
CREATE POLICY "profiles_select_own_or_admin_or_assigned_artist"
ON public.profiles FOR SELECT
TO authenticated
USING (
  id = (SELECT auth.uid())
  OR private.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.customers c
    JOIN public.appointments a ON a.customer_id = c.id
    WHERE c.profile_id = profiles.id
      AND a.artist_id = private.current_artist_id()
  )
);

CREATE POLICY "profiles_insert_admin"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (private.is_admin());

CREATE POLICY "profiles_update_own_or_admin"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = (SELECT auth.uid()) OR private.is_admin())
WITH CHECK (id = (SELECT auth.uid()) OR private.is_admin());

-- STUDIOS
CREATE POLICY "studios_select_public_active"
ON public.studios FOR SELECT
TO anon, authenticated
USING (is_active = true OR private.is_admin());

CREATE POLICY "studios_insert_admin"
ON public.studios FOR INSERT
TO authenticated
WITH CHECK (private.is_admin());

CREATE POLICY "studios_update_admin"
ON public.studios FOR UPDATE
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

-- ARTISTS
CREATE POLICY "artists_select_public_or_own_or_admin"
ON public.artists FOR SELECT
TO anon, authenticated
USING (
  (is_public = true AND is_active = true)
  OR profile_id = (SELECT auth.uid())
  OR private.is_admin()
);

CREATE POLICY "artists_insert_admin"
ON public.artists FOR INSERT
TO authenticated
WITH CHECK (private.is_admin());

CREATE POLICY "artists_update_admin"
ON public.artists FOR UPDATE
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

-- CUSTOMERS
CREATE POLICY "customers_select_own_artist_or_admin"
ON public.customers FOR SELECT
TO authenticated
USING (
  profile_id = (SELECT auth.uid())
  OR private.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.customer_id = customers.id
      AND a.artist_id = private.current_artist_id()
  )
);

CREATE POLICY "customers_insert_admin"
ON public.customers FOR INSERT
TO authenticated
WITH CHECK (private.is_admin());

CREATE POLICY "customers_update_own_or_admin"
ON public.customers FOR UPDATE
TO authenticated
USING (profile_id = (SELECT auth.uid()) OR private.is_admin())
WITH CHECK (profile_id = (SELECT auth.uid()) OR private.is_admin());

-- ARTIST_STUDIOS
CREATE POLICY "artist_studios_select_all"
ON public.artist_studios FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "artist_studios_admin_write"
ON public.artist_studios FOR ALL
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

-- WORKING_HOURS
CREATE POLICY "working_hours_select_all"
ON public.working_hours FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "working_hours_admin_write"
ON public.working_hours FOR ALL
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

-- TIME_OFF
CREATE POLICY "time_off_select_own_artist_or_admin"
ON public.time_off FOR SELECT
TO authenticated
USING (
  artist_id = private.current_artist_id()
  OR private.is_admin()
);

CREATE POLICY "time_off_insert_own_artist_or_admin"
ON public.time_off FOR INSERT
TO authenticated
WITH CHECK (
  private.is_admin()
  OR (artist_id = private.current_artist_id() AND status = 'pending'::public.time_off_status)
);

CREATE POLICY "time_off_update_admin"
ON public.time_off FOR UPDATE
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

CREATE POLICY "time_off_delete_own_pending_or_admin"
ON public.time_off FOR DELETE
TO authenticated
USING (
  private.is_admin()
  OR (artist_id = private.current_artist_id() AND status = 'pending'::public.time_off_status)
);

-- SERVICES
CREATE POLICY "services_select_active_or_admin"
ON public.services FOR SELECT
TO anon, authenticated
USING (is_active = true OR private.is_admin());

CREATE POLICY "services_admin_write"
ON public.services FOR ALL
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

-- APPOINTMENTS
CREATE POLICY "appointments_select_scoped"
ON public.appointments FOR SELECT
TO authenticated
USING (
  customer_id = private.current_customer_id()
  OR artist_id = private.current_artist_id()
  OR private.is_admin()
);

CREATE POLICY "appointments_insert_customer_or_admin"
ON public.appointments FOR INSERT
TO authenticated
WITH CHECK (
  private.is_admin()
  OR (
    customer_id = private.current_customer_id()
    AND status = 'pending'::public.appointment_status
  )
);

CREATE POLICY "appointments_update_scoped"
ON public.appointments FOR UPDATE
TO authenticated
USING (
  private.is_admin()
  OR artist_id = private.current_artist_id()
  OR customer_id = private.current_customer_id()
)
WITH CHECK (
  private.is_admin()
  OR artist_id = private.current_artist_id()
  OR customer_id = private.current_customer_id()
);

-- WORK_RECORDS
CREATE POLICY "work_records_select_scoped"
ON public.work_records FOR SELECT
TO authenticated
USING (
  customer_id = private.current_customer_id()
  OR artist_id = private.current_artist_id()
  OR private.is_admin()
);

CREATE POLICY "work_records_insert_artist_or_admin"
ON public.work_records FOR INSERT
TO authenticated
WITH CHECK (
  private.is_admin()
  OR artist_id = private.current_artist_id()
);

CREATE POLICY "work_records_update_admin"
ON public.work_records FOR UPDATE
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

-- MEDIA
CREATE POLICY "media_select_scoped"
ON public.media FOR SELECT
TO anon, authenticated
USING (
  is_public = true
  OR private.is_admin()
  OR uploaded_by = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.id = media.appointment_id
      AND (a.customer_id = private.current_customer_id() OR a.artist_id = private.current_artist_id())
  )
  OR EXISTS (
    SELECT 1 FROM public.work_records w
    WHERE w.id = media.work_record_id
      AND (w.customer_id = private.current_customer_id() OR w.artist_id = private.current_artist_id())
  )
);

CREATE POLICY "media_insert_authenticated_scoped"
ON public.media FOR INSERT
TO authenticated
WITH CHECK (
  private.is_admin()
  OR (
    uploaded_by = (SELECT auth.uid())
    AND is_public = false
    AND (
      (kind = 'reference'::public.media_kind AND EXISTS (
        SELECT 1 FROM public.appointments a
        WHERE a.id = media.appointment_id
          AND a.customer_id = private.current_customer_id()
      ))
      OR
      (kind = 'work_photo'::public.media_kind AND EXISTS (
        SELECT 1 FROM public.work_records w
        WHERE w.id = media.work_record_id
          AND w.artist_id = private.current_artist_id()
      ))
    )
  )
);

CREATE POLICY "media_update_admin"
ON public.media FOR UPDATE
TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

CREATE POLICY "media_delete_admin"
ON public.media FOR DELETE
TO authenticated
USING (private.is_admin());

-- AUDIT_LOG (read-only for admin; inserts only via SECURITY DEFINER trigger)
CREATE POLICY "audit_log_select_admin"
ON public.audit_log FOR SELECT
TO authenticated
USING (private.is_admin());

-- ---------------------------------------------------------------------------
-- 8. Storage Buckets & Object Policies
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('public-gallery', 'public-gallery', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('private-references', 'private-references', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('private-work-photos', 'private-work-photos', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- public-gallery policies
CREATE POLICY "public_gallery_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'public-gallery');

CREATE POLICY "public_gallery_admin_write"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'public-gallery' AND private.is_admin())
WITH CHECK (bucket_id = 'public-gallery' AND private.is_admin());

-- private-references policies (signed URLs issued server-side or scoped owner/artist/admin read)
CREATE POLICY "private_references_read_scoped"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'private-references'
  AND (
    private.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.media m
      JOIN public.appointments a ON a.id = m.appointment_id
      WHERE m.bucket = 'private-references'
        AND m.storage_path = storage.objects.name
        AND (a.customer_id = private.current_customer_id() OR a.artist_id = private.current_artist_id())
    )
  )
);

CREATE POLICY "private_references_insert_customer_or_admin"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'private-references'
  AND (private.is_admin() OR private.current_customer_id() IS NOT NULL)
);

-- private-work-photos policies
CREATE POLICY "private_work_photos_read_scoped"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'private-work-photos'
  AND (
    private.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.media m
      JOIN public.work_records w ON w.id = m.work_record_id
      WHERE m.bucket = 'private-work-photos'
        AND m.storage_path = storage.objects.name
        AND (w.customer_id = private.current_customer_id() OR w.artist_id = private.current_artist_id())
    )
  )
);

CREATE POLICY "private_work_photos_insert_artist_or_admin"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'private-work-photos'
  AND (private.is_admin() OR private.current_artist_id() IS NOT NULL)
);
