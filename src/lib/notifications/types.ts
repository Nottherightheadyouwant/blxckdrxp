export type AppointmentNotificationEvent =
  | "requested"
  | "accepted"
  | "reschedule_proposed"
  | "modified"
  | "cancelled"
  | "reminder_24h";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSendResult {
  delivered: boolean;
  provider: "resend" | "console-fallback";
  id?: string;
  error?: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export interface WhatsAppMessagePayload {
  phone: string;
  text: string;
}

export interface WhatsAppProvider {
  buildDeepLink(payload: WhatsAppMessagePayload): string | null;
  sendAutomated?(
    payload: WhatsAppMessagePayload
  ): Promise<{ delivered: boolean; provider: string; error?: string }>;
}
