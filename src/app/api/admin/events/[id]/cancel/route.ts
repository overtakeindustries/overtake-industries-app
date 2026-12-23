import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { cancelEvent } from "@/lib/db";
import { emailConfigured, sendEmail } from "@/lib/email";
import { jsonError, readJson } from "@/lib/http";
import { parseId } from "@/lib/validate";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  const body = (await readJson(request)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 1000) : "";
  try {
    const result = await cancelEvent(id, message || null);
    let sent = 0;
    let failed = 0;
    const configured = emailConfigured();
    if (configured) {
      for (const attendee of result.attendees) {
        try {
          await sendEmail({
            to: attendee.email,
            subject: `${result.title} was canceled`,
            text: `Hi ${attendee.name},\n\n${result.title} has been canceled.${message ? `\n\n${message}` : ""}\n\nOvertake Industries`,
            html: `<p>Hi ${attendee.name},</p><p><strong>${result.title}</strong> has been canceled.</p>${message ? `<p>${message.replace(/</g, "&lt;")}</p>` : ""}<p>Overtake Industries</p>`,
          });
          sent += 1;
        } catch (error) {
          console.error(error);
          failed += 1;
        }
      }
    }
    return NextResponse.json({
      ok: true,
      configured,
      attendees: result.attendees.length,
      sent,
      failed,
      message: configured
        ? `Event canceled. Sent ${sent} cancellation ${sent === 1 ? "email" : "emails"}.`
        : "Event canceled. Email sending is not configured yet, so attendees were not emailed.",
    });
  } catch (error) {
    return jsonError(error, "Could not cancel that event.");
  }
}
