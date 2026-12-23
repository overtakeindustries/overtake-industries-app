import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/http";
import { exportBackup } from "@/lib/records";

export async function GET() {
  const blocked = await denyAdminApi("backup");
  if (blocked) return blocked;
  try {
    const snapshot = await exportBackup();
    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="oti-backup-${snapshot.exportedAt.slice(0, 10)}.json"`,
      },
    });
  } catch (error) {
    return jsonError(error, "Could not export a backup.");
  }
}
