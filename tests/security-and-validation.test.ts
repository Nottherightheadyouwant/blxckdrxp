import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectImageMimeFromBytes } from "@/lib/security/upload-validation";
import {
  appointmentConsentSchema,
  bookingSubmissionSchema,
  dpdpDeletionRequestSchema,
  loginSchema,
} from "@/lib/validation/schemas";
import { buildWhatsAppDeepLink } from "@/lib/notifications/whatsapp";
import { buildAppointmentMessageCopy } from "@/lib/notifications/dispatcher";

describe("Security, validation & schema invariants", () => {
  it("validates image magic bytes and rejects spoofed binaries", () => {
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const fakeScript = new TextEncoder().encode("<script>alert(1)</script>");

    expect(detectImageMimeFromBytes(validJpeg)).toBe("image/jpeg");
    expect(detectImageMimeFromBytes(validPng)).toBe("image/png");
    expect(detectImageMimeFromBytes(fakeScript)).toBeNull();
  });

  it("enforces 18+ and DPDP consent in booking schema", () => {
    const validBase = {
      studioId: "11111111-1111-4111-8111-111111111111",
      artistId: "no_preference" as const,
      serviceId: "22222222-2222-4222-8222-222222222222",
      date: "2026-12-25",
      slotTime: "14:00",
      ideaDescription: "Fine line botanical stem on forearm",
      placement: "Forearm",
      approximateSize: "4 inches",
      fullName: "Test Client",
      email: "client@example.com",
      phone: "9876543210",
      password: "StrongPassword123",
      is18PlusConfirmed: true as const,
      dpdpConsent: true as const,
    };

    expect(bookingSubmissionSchema.safeParse(validBase).success).toBe(true);
    expect(
      bookingSubmissionSchema.safeParse({ ...validBase, is18PlusConfirmed: false })
        .success
    ).toBe(false);
    expect(
      bookingSubmissionSchema.safeParse({ ...validBase, dpdpConsent: false }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ identifier: "BD-C-00001", password: "secret" }).success
    ).toBe(true);
    expect(
      dpdpDeletionRequestSchema.safeParse({
        reason: "No longer needed",
        confirmPhrase: "DELETE MY ACCOUNT",
      }).success
    ).toBe(true);

    expect(
      appointmentConsentSchema.safeParse({
        appointmentId: "11111111-1111-4111-8111-111111111111",
        signatureName: "Aarav Patel",
        signatureDrawingDataUrl: "data:image/png;base64,AAAA",
        ageAndSobrietyConfirmed: true,
        permanenceAndVariationAccepted: true,
        medicalRisksAcknowledged: true,
        healthConditionsDisclosed: true,
        aftercareResponsibilityAccepted: true,
        medicalNotes: "None",
      }).success
    ).toBe(true);

    expect(
      appointmentConsentSchema.safeParse({
        appointmentId: "11111111-1111-4111-8111-111111111111",
        signatureName: "Aarav Patel",
        signatureDrawingDataUrl: "invalid-url",
        ageAndSobrietyConfirmed: true,
        permanenceAndVariationAccepted: true,
        medicalRisksAcknowledged: true,
        healthConditionsDisclosed: true,
        aftercareResponsibilityAccepted: true,
      }).success
    ).toBe(false);
  });

  it("builds normalized Indian WhatsApp deep-links and IST notification copy", () => {
    const link = buildWhatsAppDeepLink("93130 22010", "Hello from Black Drop");
    expect(link).toBe(
      "https://wa.me/919313022010?text=Hello%20from%20Black%20Drop"
    );

    const copy = buildAppointmentMessageCopy({
      event: "accepted",
      customerEmail: "a@example.com",
      customerName: "Aarav",
      customerCode: "BD-C-00001",
      studioName: "Black Drop Tattoo Art — Ahmedabad",
      artistName: "Akash Priydarshi",
      serviceName: "Fine Line",
      startsAtIso: "2026-12-24T09:30:00.000Z", // 15:00 IST
    });

    expect(copy.text).toContain("BD-C-00001");
    expect(copy.text).toContain("IST");
    expect(copy.text).toContain("03:00");
  });

  it("enables RLS on all 12 tables, sets exclusion constraint, and avoids Supabase anti-patterns", () => {
    const sqlPath = path.join(
      process.cwd(),
      "supabase/migrations/20261217000001_init_schema.sql"
    );
    const sql = fs.readFileSync(sqlPath, "utf8");

    const requiredTables = [
      "profiles",
      "studios",
      "artists",
      "customers",
      "artist_studios",
      "working_hours",
      "time_off",
      "services",
      "appointments",
      "work_records",
      "media",
      "audit_log",
    ];

    for (const table of requiredTables) {
      expect(sql).toContain(`CREATE TABLE public.${table}`);
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }

    expect(sql).toContain("EXCLUDE USING gist");
    expect(sql).toContain("REVOKE SELECT (admin_notes) ON public.customers");
    expect(sql).not.toContain("auth.role()");
    expect(sql).not.toContain("raw_user_meta_data");
  });
});
