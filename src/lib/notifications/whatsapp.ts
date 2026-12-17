import type { WhatsAppMessagePayload, WhatsAppProvider } from "./types";

/**
 * Normalizes Indian 10-digit or +91 numbers into wa.me-compatible digits.
 */
export function normalizeIndianWhatsAppNumber(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function buildWhatsAppDeepLink(
  phone: string | null | undefined,
  message: string
): string | null {
  const normalized = normalizeIndianWhatsAppNumber(phone);
  if (!normalized) return null;
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encoded}`;
}

/**
 * Default manual/deep-link WhatsApp provider.
 * Swap or extend `sendAutomated` when connecting a WhatsApp Business API vendor.
 */
export const whatsAppProvider: WhatsAppProvider = {
  buildDeepLink(payload: WhatsAppMessagePayload) {
    return buildWhatsAppDeepLink(payload.phone, payload.text);
  },
  async sendAutomated() {
    return {
      delivered: false,
      provider: "unconfigured-whatsapp-api",
      error: "TODO: Connect WhatsApp Business API provider credentials.",
    };
  },
};
