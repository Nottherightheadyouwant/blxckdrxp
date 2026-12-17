import type { EmailMessage, EmailProvider, EmailSendResult } from "./types";

class ResendOrConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<EmailSendResult> {
    const apiKey = process.env.RESEND_API_KEY;
    const from =
      process.env.NOTIFICATION_FROM_EMAIL ||
      "Black Drop Tattoo Art <noreply@blackdroptattooart.com>";

    if (!apiKey) {
      console.info("[Notification:Email:ConsoleFallback]", {
        to: message.to,
        subject: message.subject,
        preview: message.text.slice(0, 140),
      });
      return {
        delivered: false,
        provider: "console-fallback",
      };
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        return {
          delivered: false,
          provider: "resend",
          error: errBody,
        };
      }

      const data = (await res.json()) as { id?: string };
      return {
        delivered: true,
        provider: "resend",
        id: data.id,
      };
    } catch (err) {
      return {
        delivered: false,
        provider: "resend",
        error: err instanceof Error ? err.message : "Unknown email delivery error",
      };
    }
  }
}

export const emailProvider: EmailProvider = new ResendOrConsoleEmailProvider();
