import { NextResponse } from "next/server";
import { storeHealth } from "@/lib/db";

export async function GET() {
  try {
    const health = await storeHealth();
    return NextResponse.json(health);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
