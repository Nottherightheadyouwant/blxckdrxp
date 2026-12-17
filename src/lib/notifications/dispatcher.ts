import { formatIstDateTime } from "@/lib/time/ist";
import { STUDIO_BRAND } from "@/config/studio-config";
import { emailProvider } from "./email";
import type { AppointmentNotificationEvent, EmailSendResult } from "./types";

interface AppointmentNotificationContext {
  event: AppointmentNotificationEvent;
  customerEmail: string;
  customerName: string;
  customerCode: string;
  studioName: string;
  artistName: string;
  serviceName: string;
  startsAtIso: string;
  proposedStartsAtIso?: string | null;
  reason?: string | null;
}

export function buildAppointmentMessageCopy(ctx: AppointmentNotificationContext): {
  subject: string;
  text: string;
} {
  const whenIst = formatIstDateTime(ctx.startsAtIso);
  const proposedIst = ctx.proposedStartsAtIso
    ? formatIstDateTime(ctx.proposedStartsAtIso)
    : null;

  switch (ctx.event) {
    case "requested":
      return {
        subject: `Booking Request Received — ${STUDIO_BRAND.name}`,
        text: [
          `Hi ${ctx.customerName} (${ctx.customerCode}),`,
          "",
          `We received your ${ctx.serviceName} request at ${ctx.studioName} with ${ctx.artistName}.`,
          `Requested slot: ${whenIst}`,
          "Your slot is held while our studio confirms your booking.",
          "Please sign your pre-visit Consent & Risk Waiver in your Customer Portal before arriving at the studio.",
          "",
          `Questions? Reply to ${STUDIO_BRAND.email}`,
        ].join("\n"),
      };
    case "accepted":
      return {
        subject: `Appointment Confirmed — ${STUDIO_BRAND.name}`,
        text: [
          `Hi ${ctx.customerName} (${ctx.customerCode}),`,
          "",
          `Your ${ctx.serviceName} appointment at ${ctx.studioName} with ${ctx.artistName} is confirmed.`,
          `Confirmed time: ${whenIst}`,
          "",
          `Log in with ID ${ctx.customerCode} to complete your pre-visit Consent & Risk Waiver and review aftercare notes.`,
        ].join("\n"),
      };
    case "reschedule_proposed":
      return {
        subject: `New Time Proposed — ${STUDIO_BRAND.name}`,
        text: [
          `Hi ${ctx.customerName} (${ctx.customerCode}),`,
          "",
          `${ctx.studioName} proposed an updated time for your ${ctx.serviceName} appointment with ${ctx.artistName}.`,
          `Proposed time: ${proposedIst ?? whenIst}`,
          ctx.reason ? `Note: ${ctx.reason}` : "",
          "",
          `Please log in to your customer portal (${ctx.customerCode}) to accept or decline.`,
        ]
          .filter(Boolean)
          .join("\n"),
      };
    case "modified":
      return {
        subject: `Appointment Updated — ${STUDIO_BRAND.name}`,
        text: [
          `Hi ${ctx.customerName} (${ctx.customerCode}),`,
          "",
          `Your ${ctx.serviceName} appointment at ${ctx.studioName} with ${ctx.artistName} has been updated.`,
          `Updated time: ${whenIst}`,
          ctx.reason ? `Note: ${ctx.reason}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      };
    case "cancelled":
      return {
        subject: `Appointment Cancelled — ${STUDIO_BRAND.name}`,
        text: [
          `Hi ${ctx.customerName} (${ctx.customerCode}),`,
          "",
          `Your ${ctx.serviceName} appointment scheduled for ${whenIst} at ${ctx.studioName} has been cancelled.`,
          ctx.reason ? `Reason: ${ctx.reason}` : "",
          "",
          `You can book another slot anytime at ${STUDIO_BRAND.currentSite}.`,
        ]
          .filter(Boolean)
          .join("\n"),
      };
    case "reminder_24h":
      return {
        subject: `Reminder: Tomorrow at ${STUDIO_BRAND.name}`,
        text: [
          `Hi ${ctx.customerName} (${ctx.customerCode}),`,
          "",
          `Reminder for your ${ctx.serviceName} appointment tomorrow with ${ctx.artistName} at ${ctx.studioName}.`,
          `Time: ${whenIst}`,
          "",
          "Please eat well, stay hydrated, carry a valid government photo ID (18+), and ensure your pre-visit Consent & Risk Waiver is signed in your portal.",
        ].join("\n"),
      };
  }
}

export async function notifyAppointmentEvent(
  ctx: AppointmentNotificationContext
): Promise<EmailSendResult> {
  const { subject, text } = buildAppointmentMessageCopy(ctx);
  return emailProvider.send({
    to: ctx.customerEmail,
    subject,
    text,
  });
}
