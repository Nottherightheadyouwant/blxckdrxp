-- Black Drop Tattoo Art — Role-Transition & Update Guards (Defense in Depth)
-- Prevents authenticated customers/artists from mutating protected appointment or profile columns via direct PostgREST calls.

CREATE OR REPLACE FUNCTION private.guard_appointment_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.user_role;
BEGIN
  -- Allow trusted server service_role / postgres migrations
  IF current_setting('role', true) = 'service_role' OR v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;

  IF v_role = 'admin'::public.user_role THEN
    RETURN NEW;
  END IF;

  IF v_role = 'customer'::public.user_role THEN
    -- Immutable relational & scheduling fields unless accepting admin's proposed reschedule
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.service_id IS DISTINCT FROM OLD.service_id
       OR NEW.has_artist_preference IS DISTINCT FROM OLD.has_artist_preference
       OR NEW.reminder_sent_at IS DISTINCT FROM OLD.reminder_sent_at THEN
      RAISE EXCEPTION 'Customers cannot modify protected appointment metadata';
    END IF;

    -- Allowed customer update paths:
    -- 1. Signing pre-visit consent once
    IF NEW.consent_signed_at IS DISTINCT FROM OLD.consent_signed_at THEN
      IF OLD.consent_signed_at IS NOT NULL THEN
        RAISE EXCEPTION 'Consent is already signed and cannot be overwritten';
      END IF;
      IF NEW.status IS DISTINCT FROM OLD.status
         OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
         OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
         OR NEW.artist_id IS DISTINCT FROM OLD.artist_id
         OR NEW.studio_id IS DISTINCT FROM OLD.studio_id THEN
        RAISE EXCEPTION 'Invalid fields modified during consent signing';
      END IF;
      RETURN NEW;
    END IF;

    -- 2. Accepting admin's proposed reschedule
    IF OLD.status = 'reschedule_proposed'::public.appointment_status
       AND NEW.status = 'accepted'::public.appointment_status THEN
      IF NEW.starts_at IS DISTINCT FROM OLD.proposed_starts_at
         OR NEW.ends_at IS DISTINCT FROM OLD.proposed_ends_at
         OR NEW.artist_id IS DISTINCT FROM COALESCE(OLD.proposed_artist_id, OLD.artist_id)
         OR NEW.studio_id IS DISTINCT FROM COALESCE(OLD.proposed_studio_id, OLD.studio_id) THEN
        RAISE EXCEPTION 'Accepted time must match the studio proposal';
      END IF;
      RETURN NEW;
    END IF;

    -- 3. Declining proposal or requesting reschedule (resets to pending)
    IF NEW.status = 'pending'::public.appointment_status
       AND NEW.starts_at IS NOT DISTINCT FROM OLD.starts_at
       AND NEW.ends_at IS NOT DISTINCT FROM OLD.ends_at
       AND NEW.artist_id IS NOT DISTINCT FROM OLD.artist_id
       AND NEW.studio_id IS NOT DISTINCT FROM OLD.studio_id THEN
      RETURN NEW;
    END IF;

    -- 4. Cancelling own upcoming appointment
    IF NEW.status = 'cancelled'::public.appointment_status
       AND OLD.status IN ('pending', 'accepted', 'reschedule_proposed')
       AND NEW.cancelled_by = v_uid THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Unauthorized appointment state transition for customer';
  END IF;

  IF v_role = 'artist'::public.user_role THEN
    -- Artists may only transition their own accepted appointment to completed
    IF OLD.status = 'accepted'::public.appointment_status
       AND NEW.status = 'completed'::public.appointment_status
       AND NEW.customer_id IS NOT DISTINCT FROM OLD.customer_id
       AND NEW.artist_id IS NOT DISTINCT FROM OLD.artist_id
       AND NEW.studio_id IS NOT DISTINCT FROM OLD.studio_id
       AND NEW.starts_at IS NOT DISTINCT FROM OLD.starts_at
       AND NEW.ends_at IS NOT DISTINCT FROM OLD.ends_at
       AND NEW.consent_signed_at IS NOT DISTINCT FROM OLD.consent_signed_at THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Artists can only mark accepted appointments as completed';
  END IF;

  RAISE EXCEPTION 'Unauthorized appointment update';
END;
$$;

DROP TRIGGER IF EXISTS trg_appointments_guard_update ON public.appointments;
CREATE TRIGGER trg_appointments_guard_update
BEFORE UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION private.guard_appointment_updates();

-- Also prevent non-admin users from marking their own deletion_status as 'completed'
CREATE OR REPLACE FUNCTION private.protect_profile_privileged_cols()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_role text;
BEGIN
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
       OR NEW.must_change_password IS DISTINCT FROM OLD.must_change_password
       OR (NEW.deletion_status = 'completed'::public.deletion_status AND OLD.deletion_status <> 'completed'::public.deletion_status) THEN
      RAISE EXCEPTION 'Cannot modify privileged profile fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
