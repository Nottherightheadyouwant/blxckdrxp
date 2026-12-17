-- Black Drop Tattoo Art — Realtime CRM Publication & Performance Indexes
-- Enables live Postgres Changes over WebSockets for authenticated dashboards and indexes CRM hot paths.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'appointments',
    'time_off',
    'work_records',
    'audit_log',
    'customers',
    'artists',
    'studios',
    'services',
    'working_hours',
    'media'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END
$$;

-- Helpful indexes for snappy CRM & availability lookups
CREATE INDEX IF NOT EXISTS idx_appointments_starts_at
  ON public.appointments (starts_at);

CREATE INDEX IF NOT EXISTS idx_appointments_artist_starts
  ON public.appointments (artist_id, starts_at);

CREATE INDEX IF NOT EXISTS idx_appointments_customer_starts
  ON public.appointments (customer_id, starts_at DESC);

CREATE INDEX IF NOT EXISTS idx_time_off_artist_starts
  ON public.time_off (artist_id, starts_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at
  ON public.audit_log (created_at DESC);
