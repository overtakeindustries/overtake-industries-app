import { NextResponse } from "next/server";
import { buildIcs } from "@/lib/calendar";
import { getEventBySlug } from "@/lib/db";
import { eventAddress } from "@/lib/maps";
import { appBaseUrl } from "@/lib/app-url";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  const ics = buildIcs({
    uid: `${event.slug}@overtake-industries`,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: eventAddress(event.locationName, event.locationDetail),
    description: event.summary,
    url: `${appBaseUrl(request)}/events/${event.slug}`,
  });
  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
    },
  });
}
