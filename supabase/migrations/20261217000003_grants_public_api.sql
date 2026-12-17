-- Explicit Postgres role grants for Supabase Data API (anon, authenticated, service_role)
-- Safe to run on top of 20261217000001_init_schema.sql; RLS remains strictly enforced on every table.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Full server-side access for service_role
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

-- Public read access for anon (filtered by RLS)
GRANT SELECT ON
  public.studios,
  public.artists,
  public.artist_studios,
  public.working_hours,
  public.services,
  public.media
TO anon;

-- Authenticated CRM & customer access (strictly scoped by RLS on every table)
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
GRANT SELECT ON public.artist_customer_cards TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
