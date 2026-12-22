import "server-only";

import {
  claimEventReminder,
  getEventReminderStats,
  listDueEventReminders,
  releaseEventReminder,
} from "./db";
import { emailConfigured, sendEmail, type EmailMessage } from "./email";
import { buildReminderEmail } from "./reminder-email";
import { goingTokenExpiry, signReminderToken, unsubscribeTokenExpiry } from "./reminder-tokens";
import type { DueEventReminder, EventReminderStats } from "./types";

export const REMINDER_WINDOW_HOURS = 72;

export type ReminderRunResult = {
  ok: true;
  configured: boolean;
  dryRun: boolean;
  sent: number;
  skipped: number;
  failed: number;
  due: number;
  reminded: number;
  windowHours: number;
  preview: Array<{ email: string; eventTitle: string; startsAt: string }>;
};

export function reminderWindow(now = new Date()) {
  const start = now.toISOString();
  const end = new Date(now.getTime() + REMINDER_WINDOW_HOURS * 3600000).toISOString();
  return { start, end };
}

export function reminderLinks(baseUrl: string, reminder: DueEventReminder) {
  const origin = baseUrl.replace(/\/+$/, "");
  const going = signReminderToken({
    action: "going",
    userId: reminder.userId,
    eventId: reminder.eventId,
    expiresAt: goingTokenExpiry(reminder.startsAt),
  });
  const unsubscribe = signReminderToken({
    action: "unsubscribe",
    userId: reminder.userId,
    expiresAt: unsubscribeTokenExpiry(),
  });
  return {
    eventUrl: `${origin}/events/${reminder.slug}`,
    goingUrl: `${origin}/event-reminders/confirm?token=${encodeURIComponent(going)}`,
    unsubscribeUrl: `${origin}/event-reminders/unsubscribe?token=${encodeURIComponent(unsubscribe)}`,
  };
}

export async function reminderStatus(now = new Date()): Promise<EventReminderStats & { configured: boolean; windowHours: number }> {
  const window = reminderWindow(now);
  const stats = await getEventReminderStats(window.start, window.end);
  return { ...stats, configured: emailConfigured(), windowHours: REMINDER_WINDOW_HOURS };
}

export async function runEventReminders(options: {
  dryRun?: boolean;
  now?: Date;
  baseUrl: string;
  send?: (message: EmailMessage) => Promise<void>;
}): Promise<ReminderRunResult> {
  const dryRun = Boolean(options.dryRun);
  const now = options.now ?? new Date();
  const window = reminderWindow(now);
  const due = await listDueEventReminders(window.start, window.end);
  const stats = await getEventReminderStats(window.start, window.end);
  const configured = emailConfigured();
  const preview = due.map((item) => ({ email: item.email, eventTitle: item.title, startsAt: item.startsAt }));

  if (dryRun) {
    return {
      ok: true,
      configured,
      dryRun: true,
      sent: 0,
      skipped: 0,
      failed: 0,
      due: due.length,
      reminded: stats.reminded,
      windowHours: REMINDER_WINDOW_HOURS,
      preview,
    };
  }

  if (!configured) {
    return {
      ok: true,
      configured: false,
      dryRun: false,
      sent: 0,
      skipped: due.length,
      failed: 0,
      due: due.length,
      reminded: stats.reminded,
      windowHours: REMINDER_WINDOW_HOURS,
      preview,
    };
  }

  const send = options.send ?? sendEmail;
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const claimedAt = now.toISOString();

  for (const reminder of due) {
    const claimed = await claimEventReminder(reminder.rsvpId, claimedAt);
    if (!claimed) {
      skipped += 1;
      continue;
    }
    const links = reminderLinks(options.baseUrl, reminder);
    const email = buildReminderEmail({ reminder, ...links });
    try {
      await send({
        to: reminder.email,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: {
          "List-Unsubscribe": `<${links.unsubscribeUrl}>`,
        },
      });
      sent += 1;
    } catch (error) {
      console.error("Event reminder send failed", error);
      await releaseEventReminder(reminder.rsvpId);
      failed += 1;
    }
  }

  const after = await getEventReminderStats(window.start, window.end);
  return {
    ok: true,
    configured: true,
    dryRun: false,
    sent,
    skipped,
    failed,
    due: due.length,
    reminded: after.reminded,
    windowHours: REMINDER_WINDOW_HOURS,
    preview,
  };
}
