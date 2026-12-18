import { z } from "zod";

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[+]?[0-9\s-]{8,15}$/, "Enter a valid phone number");

export const accountIdentifierSchema = z
  .string()
  .trim()
  .min(3, "Enter your Customer/Artist ID or email")
  .max(120);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters");

export const loginSchema = z.object({
  identifier: accountIdentifierSchema,
  password: z.string().min(1, "Password is required").max(72),
});

export const changePasswordSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const istDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const istTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:mm");

export const bookingSubmissionSchema = z.object({
  studioId: z.string().uuid("Select a valid studio"),
  artistId: z.union([z.string().uuid(), z.literal("no_preference")]),
  serviceId: z.string().uuid("Select a valid service"),
  date: istDateSchema,
  slotTime: istTimeSchema,
  ideaDescription: z
    .string()
    .trim()
    .min(10, "Describe your tattoo or piercing idea (at least 10 characters)")
    .max(1500),
  placement: z.string().trim().min(2, "Enter placement").max(120),
  approximateSize: z.string().trim().min(2, "Enter approximate size").max(120),
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: indianPhoneSchema,
  password: passwordSchema.optional(),
  is18PlusConfirmed: z.literal(true, {
    errorMap: () => ({ message: "You must confirm you are 18 years or older" }),
  }),
  dpdpConsent: z.literal(true, {
    errorMap: () => ({
      message: "Consent to store booking data is required under DPDP",
    }),
  }),
});

export const adminAppointmentActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
    appointmentId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("propose_reschedule"),
    appointmentId: z.string().uuid(),
    date: istDateSchema,
    slotTime: istTimeSchema,
    durationMinutes: z.number().int().min(15).max(480),
    artistId: z.string().uuid(),
    studioId: z.string().uuid(),
    reason: z.string().trim().min(3).max(500).optional(),
  }),
  z.object({
    action: z.literal("modify_direct"),
    appointmentId: z.string().uuid(),
    date: istDateSchema,
    slotTime: istTimeSchema,
    durationMinutes: z.number().int().min(15).max(480),
    artistId: z.string().uuid(),
    studioId: z.string().uuid(),
    reason: z.string().trim().min(3).max(500).optional(),
  }),
  z.object({
    action: z.literal("cancel"),
    appointmentId: z.string().uuid(),
    reason: z.string().trim().min(3, "Cancellation reason is required").max(500),
  }),
  z.object({
    action: z.literal("no_show"),
    appointmentId: z.string().uuid(),
    reason: z.string().trim().max(500).optional(),
  }),
]);

export const customerAppointmentActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept_reschedule"),
    appointmentId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("decline_reschedule"),
    appointmentId: z.string().uuid(),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("cancel"),
    appointmentId: z.string().uuid(),
    reason: z.string().trim().min(3, "Please tell us why you need to cancel").max(500),
  }),
  z.object({
    action: z.literal("request_reschedule"),
    appointmentId: z.string().uuid(),
    date: istDateSchema,
    slotTime: istTimeSchema,
    reason: z.string().trim().max(500).optional(),
  }),
]);

export const completeWorkRecordSchema = z.object({
  appointmentId: z.string().uuid(),
  actualDurationMinutes: z.number().int().min(10).max(720),
  amountInr: z.number().min(0).max(1000000),
  artistNotes: z.string().trim().max(2000).optional(),
  customerPublicConsent: z.boolean(),
  publishToPublicGallery: z.boolean().default(false),
  galleryCaption: z.string().trim().max(240).optional(),
});

export const createWalkInCustomerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: indianPhoneSchema,
  is18PlusConfirmed: z.literal(true),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const createArtistSchema = z.object({
  displayName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: indianPhoneSchema.optional(),
  roleTitle: z.string().trim().min(2).max(100),
  specialties: z.array(z.string().trim().min(1).max(60)).min(1),
  studioIds: z.array(z.string().uuid()).min(1),
  isPublic: z.boolean().default(true),
});

export const timeOffRequestSchema = z.object({
  studioId: z.string().uuid().nullable().optional(),
  startDate: istDateSchema,
  startTime: istTimeSchema,
  endDate: istDateSchema,
  endTime: istTimeSchema,
  reason: z.string().trim().min(3).max(500),
});

export const dpdpDeletionRequestSchema = z.object({
  reason: z.string().trim().min(5, "Please provide a brief reason").max(1000),
  confirmPhrase: z.literal("DELETE MY ACCOUNT"),
});

export const appointmentConsentSchema = z.object({
  appointmentId: z.string().uuid("Invalid appointment ID"),
  signatureName: z
    .string()
    .trim()
    .min(2, "Enter your full legal name as signature")
    .max(120),
  signatureDrawingDataUrl: z
    .string()
    .max(250000, "Signature image is too large")
    .regex(
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/,
      "Please draw your signature on the signature pad"
    ),
  ageAndSobrietyConfirmed: z.literal(true, {
    errorMap: () => ({
      message: "Confirm you are 18+ and not under alcohol or drugs",
    }),
  }),
  permanenceAndVariationAccepted: z.literal(true, {
    errorMap: () => ({
      message: "Acknowledge permanence and anatomical healing variation",
    }),
  }),
  medicalRisksAcknowledged: z.literal(true, {
    errorMap: () => ({
      message: "Acknowledge infection, allergy, and scarring risks",
    }),
  }),
  healthConditionsDisclosed: z.literal(true, {
    errorMap: () => ({
      message: "Confirm accurate disclosure of health conditions & medications",
    }),
  }),
  aftercareResponsibilityAccepted: z.literal(true, {
    errorMap: () => ({
      message: "Agree to follow studio aftercare instructions",
    }),
  }),
  medicalNotes: z.string().trim().max(1000).optional(),
});
