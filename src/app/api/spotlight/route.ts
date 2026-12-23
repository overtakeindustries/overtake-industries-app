import { NextResponse } from "next/server";
import { createBuildSubmission, listApprovedSpotlights, listUserSpotlights } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { galleryImageOk } from "@/lib/images";
import { getViewer } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseBuildSubmission } from "@/lib/validate";

export async function GET() {
  try {
    const { user } = await getViewer();
    return NextResponse.json({
      builds: await listApprovedSpotlights(),
      mine: user ? await listUserSpotlights(user.id) : [],
    });
  } catch (error) {
    return jsonError(error, "Could not load Build Spotlight.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to submit your build.", login: true }, { status: 401 });
  const limited = rateLimit(`spotlight:${user.id}:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Please wait before sending another build." }, { status: 429 });
  const parsed = parseBuildSubmission(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.photos.some((photo) => !galleryImageOk(photo))) {
    return NextResponse.json({ error: "Upload real JPEG, PNG, WebP, or GIF photos." }, { status: 400 });
  }
  try {
    const submission = await createBuildSubmission(user.id, parsed);
    return NextResponse.json({ ok: true, submission });
  } catch (error) {
    return jsonError(error, "Could not save that build.");
  }
}
