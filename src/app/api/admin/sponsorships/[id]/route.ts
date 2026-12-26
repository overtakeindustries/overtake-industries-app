import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { findMemberForSponsorship, setAffiliationBadge } from "@/lib/affiliation-store";
import { jsonError, readJson } from "@/lib/http";
import { listSponsorshipApplications, updateSponsorshipApplication } from "@/lib/records";
import { parseId, parseSponsorshipReview } from "@/lib/validate";
import { getDb } from "@/lib/db";
import { asNumber } from "@/lib/sql";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("inquiries");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That sponsorship application could not be found." }, { status: 404 });
  const parsed = parseSponsorshipReview(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    if (parsed.status || parsed.adminNotes !== undefined) {
      await updateSponsorshipApplication(id, { status: parsed.status, adminNotes: parsed.adminNotes });
    }
    if (parsed.grantAffiliationBadge) {
      const sql = await getDb();
      const application = await sql.one<{
        email: string;
        instagram: string | null;
        tiktok: string | null;
        youtube: string | null;
        user_id: number | string | null;
      }>(`SELECT email, instagram, tiktok, youtube, user_id FROM sponsorship_applications WHERE id = ?`, [id]);
      if (!application) return NextResponse.json({ error: "That sponsorship application could not be found." }, { status: 404 });
      const member = await findMemberForSponsorship({
        userId: application.user_id == null ? null : asNumber(application.user_id),
        email: application.email,
        handles: [application.instagram, application.tiktok, application.youtube],
      });
      if (!member) {
        return NextResponse.json({ error: "No matching website account was found for that applicant." }, { status: 400 });
      }
      if (member.isFounder) {
        return NextResponse.json({ error: "The Founder badge stays locked to the owner account." }, { status: 400 });
      }
      await setAffiliationBadge(member.id, parsed.affiliationBadge);
    }
    return NextResponse.json({ ok: true, applications: await listSponsorshipApplications() });
  } catch (error) {
    return jsonError(error, "Could not update that sponsorship application.");
  }
}
