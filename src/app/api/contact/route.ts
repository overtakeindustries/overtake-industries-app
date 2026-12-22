import { NextResponse } from "next/server";
import { adminEmails } from "@/lib/admin";
import { contactCategoryLabel } from "@/lib/contact";
import { emailConfigured, sendEmail } from "@/lib/email";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { insertContactSubmission } from "@/lib/records";
import { parseContactForm } from "@/lib/validate";
import crypto from "node:crypto";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`contact:${ip}`, 5, 15 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Too many messages from this connection. Try again later." }, { status: 429 });
  const parsed = parseContactForm(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.honeypot) return NextResponse.json({ ok: true, emailed: false });
  try {
    const viewer = await getViewer();
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 32);
    await insertContactSubmission({
      name: parsed.name,
      email: parsed.email,
      category: parsed.category,
      message: parsed.message,
      userId: viewer.user?.id ?? null,
      ipHash,
    });
    let emailed = false;
    if (emailConfigured()) {
      const to = adminEmails()[0];
      try {
        await sendEmail({
          to,
          subject: `OTI contact: ${contactCategoryLabel(parsed.category)}`,
          text: `${parsed.name} <${parsed.email}>\n${contactCategoryLabel(parsed.category)}\n\n${parsed.message}`,
          html: `<p><strong>${parsed.name}</strong> &lt;${parsed.email}&gt;</p><p>${contactCategoryLabel(parsed.category)}</p><p>${parsed.message.replace(/</g, "&lt;")}</p>`,
        });
        emailed = true;
      } catch (error) {
        console.error(error);
      }
    }
    return NextResponse.json({
      ok: true,
      emailed,
      message: "Thanks. Your message is saved and the OTI team will follow up by email.",
    });
  } catch (error) {
    return jsonError(error, "Could not send that message.");
  }
}
