import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { insertSponsorshipApplication } from "@/lib/records";
import { parseSponsorshipApplication } from "@/lib/validate";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`sponsorship:${ip}`, 5, 15 * 60 * 1000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many applications from this connection. Try again later." }, { status: 429 });
  }
  const parsed = parseSponsorshipApplication(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.honeypot) return NextResponse.json({ ok: true });
  try {
    const viewer = await getViewer();
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 32);
    await insertSponsorshipApplication({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      tier: parsed.tier,
      instagram: parsed.instagram,
      tiktok: parsed.tiktok,
      youtube: parsed.youtube,
      location: parsed.location,
      details: parsed.details,
      pitch: parsed.pitch,
      userId: viewer.user?.id ?? null,
      ipHash,
    });
    return NextResponse.json({
      ok: true,
      message: "Application saved. OTI will review it and follow up by email.",
    });
  } catch (error) {
    return jsonError(error, "Could not save that sponsorship application.");
  }
}
