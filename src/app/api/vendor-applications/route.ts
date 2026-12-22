import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { submitVendorApplication } from "@/lib/records";
import { parseVendorApplication } from "@/lib/validate";

export async function POST(request: Request) {
  const limited = rateLimit(`vendor:${clientIp(request)}`, 5, 15 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Too many applications from this connection. Try again later." }, { status: 429 });
  const parsed = parseVendorApplication(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.honeypot) return NextResponse.json({ ok: true });
  try {
    await submitVendorApplication(parsed);
    return NextResponse.json({ ok: true, message: "Vendor application saved. OTI will review it and follow up by email." });
  } catch (error) {
    return jsonError(error, "Could not save that vendor application.");
  }
}
