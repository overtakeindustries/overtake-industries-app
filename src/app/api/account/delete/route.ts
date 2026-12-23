import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteUserAccount } from "@/lib/community";
import { SESSION_COOKIE, requestProtocol, sessionCookieOptions } from "@/lib/cookies";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseAccountDeletion } from "@/lib/validate";

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to delete the account.", login: true }, { status: 401 });
  const parsed = parseAccountDeletion(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    await deleteUserAccount(user.id, parsed.password);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, "", { ...sessionCookieOptions(requestProtocol(request)), maxAge: 0 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not delete the account.");
  }
}
