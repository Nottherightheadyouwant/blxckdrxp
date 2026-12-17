-- Black Drop Tattoo Art — Pre-Visit Digital Consent & Risk Waiver
-- Stored directly on appointments so every signature is audited via trg_appointments_audit.

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS consent_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS consent_signature_name text,
  ADD COLUMN IF NOT EXISTS consent_signature_data text,
  ADD COLUMN IF NOT EXISTS consent_health_declarations jsonb,
  ADD COLUMN IF NOT EXISTS consent_ip text,
  ADD COLUMN IF NOT EXISTS consent_version text;
