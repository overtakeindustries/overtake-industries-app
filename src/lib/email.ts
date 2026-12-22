import "server-only";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM = "Overtake Industries <overtakeindustry@gmail.com>";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
};

export function emailFromAddress() {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function resendEndpoint() {
  return process.env.RESEND_API_URL?.trim() || RESEND_ENDPOINT;
}

export async function sendEmail(message: EmailMessage) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set.");
  }

  const response = await fetch(resendEndpoint(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFromAddress(),
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: message.headers,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend rejected the email (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`);
  }
}
