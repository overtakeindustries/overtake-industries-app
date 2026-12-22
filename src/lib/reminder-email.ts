import { eventParts } from "./format";
import type { DueEventReminder } from "./types";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function reminderSubject(eventTitle: string) {
  return `Still pulling up to ${eventTitle}?`;
}

export function buildReminderEmail(input: {
  reminder: DueEventReminder;
  eventUrl: string;
  goingUrl: string;
  unsubscribeUrl: string;
}) {
  const when = eventParts(input.reminder.startsAt).full;
  const location = [input.reminder.locationName, input.reminder.locationDetail].filter(Boolean).join(" · ");
  const firstName = input.reminder.name.split(" ")[0] || "there";
  const subject = reminderSubject(input.reminder.title);

  const text = [
    `Hey ${firstName},`,
    "",
    `You marked Interested for ${input.reminder.title}. Still planning to pull up?`,
    "",
    `When: ${when}`,
    `Where: ${location}`,
    "",
    `Yes, I'm Going: ${input.goingUrl}`,
    `View the event: ${input.eventUrl}`,
    "",
    `Unsubscribe from event reminder emails: ${input.unsubscribeUrl}`,
    "",
    "Overtake Industries · Victorville, California",
    "Pull Up. Be Seen.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#090909;color:#f5f5f5;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#090909;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#121212;border:1px solid #2a2a2a;">
            <tr>
              <td style="padding:28px 24px 12px;border-bottom:3px solid #4169E1;">
                <p style="margin:0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#8EAAFF;font-weight:700;">Overtake Industries</p>
                <h1 style="margin:10px 0 0;font-size:28px;line-height:1.2;color:#ffffff;">Still pulling up?</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#f5f5f5;">Hey ${escapeHtml(firstName)}, you marked <strong>Interested</strong> for this meet. Are you still planning to pull up?</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#090909;border:1px solid #2a2a2a;">
                  <tr>
                    <td style="padding:18px 16px;">
                      <p style="margin:0 0 8px;font-size:20px;font-weight:700;color:#ffffff;">${escapeHtml(input.reminder.title)}</p>
                      <p style="margin:0 0 6px;font-size:14px;color:#d4d4d4;"><strong style="color:#8EAAFF;">When</strong> · ${escapeHtml(when)}</p>
                      <p style="margin:0;font-size:14px;color:#d4d4d4;"><strong style="color:#8EAAFF;">Where</strong> · ${escapeHtml(location)}</p>
                    </td>
                  </tr>
                </table>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 12px;">
                  <tr>
                    <td style="background:#4169E1;">
                      <a href="${escapeHtml(input.goingUrl)}" style="display:inline-block;padding:14px 22px;color:#ffffff;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;">Yes, I&apos;m Going</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 20px;font-size:14px;line-height:1.5;">
                  <a href="${escapeHtml(input.eventUrl)}" style="color:#8EAAFF;font-weight:700;">View the event</a>
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#a3a3a3;">If plans changed, you can ignore this email or update your RSVP on the event page.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px 24px;border-top:1px solid #2a2a2a;">
                <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#737373;">Overtake Industries LLC · Victorville, California · Pull Up. Be Seen.</p>
                <p style="margin:0;font-size:12px;line-height:1.5;">
                  <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#8EAAFF;">Unsubscribe from event reminder emails</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
