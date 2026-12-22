"use client";

import { useMemo, useState } from "react";
import { eventParts, isoToPacificInputs, rsvpWhen } from "@/lib/format";
import type { AdminAttendee, AdminEvent, GalleryImage, VendorApplication, WaitlistEntry } from "@/lib/types";

type FormState = {
  title: string;
  date: string;
  time: string;
  endDate: string;
  endTime: string;
  locationName: string;
  locationDetail: string;
  description: string;
  summary: string;
  flyer: string;
  featured: boolean;
  isSample: boolean;
  published: boolean;
  capacity: string;
  admissionType: "free" | "paid";
  gaPrice: string;
  vipPrice: string;
  gaLabel: string;
  vipLabel: string;
  vendorRegistrationOpen: boolean;
  rules: string;
};

const emptyForm: FormState = {
  title: "",
  date: "",
  time: "19:00",
  endDate: "",
  endTime: "",
  locationName: "",
  locationDetail: "",
  description: "",
  summary: "",
  flyer: "",
  featured: false,
  isSample: false,
  published: true,
  capacity: "",
  admissionType: "free",
  gaPrice: "",
  vipPrice: "",
  gaLabel: "",
  vipLabel: "",
  vendorRegistrationOpen: false,
  rules: "",
};

function formFromEvent(event: AdminEvent): FormState {
  const start = isoToPacificInputs(event.startsAt);
  const end = event.endsAt ? isoToPacificInputs(event.endsAt) : { date: "", time: "" };
  return {
    title: event.title,
    date: start.date,
    time: start.time,
    endDate: end.date,
    endTime: end.time,
    locationName: event.locationName,
    locationDetail: event.locationDetail,
    description: event.description,
    summary: event.summary,
    flyer: event.flyer.startsWith("data:") ? "" : event.flyer,
    featured: event.featured,
    isSample: event.isSample,
    published: event.published,
    capacity: event.capacity == null ? "" : String(event.capacity),
    admissionType: event.admissionType,
    gaPrice: event.gaPriceCents == null ? "" : (event.gaPriceCents / 100).toFixed(2),
    vipPrice: event.vipPriceCents == null ? "" : (event.vipPriceCents / 100).toFixed(2),
    gaLabel: event.gaLabel ?? "",
    vipLabel: event.vipLabel ?? "",
    vendorRegistrationOpen: event.vendorRegistrationOpen,
    rules: event.rules ?? "",
  };
}

async function readFileAsDataUrl(file: File) {
  if (file.size > 900_000) throw new Error("Use a flyer photo under about 900 KB, or paste an image URL.");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that photo."));
    reader.readAsDataURL(file);
  });
}

function AttendeeGroup({ title, attendees }: { title: string; attendees: AdminAttendee[] }) {
  return (
    <div>
      <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/50">
        {title} {attendees.length}
      </p>
      {attendees.length === 0 ? (
        <p className="mt-2 text-sm text-white/55">No one in this group yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-white/10 border-y border-white/10">
          {attendees.map((attendee) => (
            <li key={`${attendee.userId}-${attendee.status}`} className="py-3">
              <p className="font-bold leading-tight">{attendee.name}</p>
              <p className="mt-1 break-all text-sm text-white/70">{attendee.email}</p>
              <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.12em] text-white/45">
                {attendee.status === "going" ? "Going" : "Interested"}
                {attendee.checkedInAt ? " · Checked in" : ""}
              </p>
              {attendee.checkinToken ? <p className="mt-1 break-all text-xs text-white/45">{attendee.checkinToken}</p> : null}
              <p className="mt-1 text-sm text-white/55">{rsvpWhen(attendee.rsvpedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EventAttendees({
  attendees,
  loading,
  error,
}: {
  attendees: AdminAttendee[] | null;
  loading: boolean;
  error: string;
}) {
  if (loading) return <p className="mt-3 text-sm text-white/65">Loading attendees…</p>;
  if (error) return <p className="mt-3 text-sm text-danger">{error}</p>;
  if (!attendees) return null;
  if (attendees.length === 0) {
    return <p className="mt-3 text-sm text-white/65">No one has RSVP&apos;d yet.</p>;
  }
  const going = attendees.filter((attendee) => attendee.status === "going");
  const interested = attendees.filter((attendee) => attendee.status === "interested");
  return (
    <div className="mt-3 space-y-4">
      <AttendeeGroup title="Going" attendees={going} />
      <AttendeeGroup title="Interested" attendees={interested} />
    </div>
  );
}

export function AdminEvents({ initialEvents }: { initialEvents: AdminEvent[] }) {
  const [events, setEvents] = useState(initialEvents);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [flyerData, setFlyerData] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [openAttendeesId, setOpenAttendeesId] = useState<number | null>(null);
  const [attendeesByEvent, setAttendeesByEvent] = useState<Record<number, AdminAttendee[]>>({});
  const [attendeeLoadingId, setAttendeeLoadingId] = useState<number | null>(null);
  const [attendeeError, setAttendeeError] = useState("");

  const editing = useMemo(() => events.find((event) => event.id === editingId) ?? null, [editingId, events]);
  const preview = flyerData || form.flyer || editing?.flyer || "";

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFlyerData("");
    setError("");
    setNotice("");
    setConfirmId(null);
  }

  function startEdit(event: AdminEvent) {
    setEditingId(event.id);
    setForm(formFromEvent(event));
    setFlyerData(event.flyer.startsWith("data:") ? event.flyer : "");
    setError("");
    setNotice("");
    setConfirmId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function refresh() {
    const response = await fetch("/api/admin/events");
    const data = (await response.json()) as { events?: AdminEvent[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not reload events.");
    setEvents(data.events ?? []);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const payload = { ...form, flyer: flyerData || form.flyer };
      const response = await fetch(editingId ? `/api/admin/events/${editingId}` : "/api/admin/events", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save that event.");
      await refresh();
      const message = editingId ? "Event updated." : "Event created.";
      startCreate();
      setNotice(message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save that event.");
    } finally {
      setPending(false);
    }
  }

  async function toggleAttendees(eventId: number) {
    if (openAttendeesId === eventId) {
      setOpenAttendeesId(null);
      setAttendeeError("");
      return;
    }
    setOpenAttendeesId(eventId);
    setAttendeeLoadingId(eventId);
    setAttendeeError("");
    try {
      const response = await fetch(`/api/admin/events/${eventId}/attendees`);
      const data = (await response.json()) as { attendees?: AdminAttendee[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load attendees.");
      setAttendeesByEvent((current) => ({ ...current, [eventId]: data.attendees ?? [] }));
    } catch (loadError) {
      setAttendeeError(loadError instanceof Error ? loadError.message : "Could not load attendees.");
    } finally {
      setAttendeeLoadingId(null);
    }
  }

  async function remove(id: number) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/events/${id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not delete that event.");
      await refresh();
      if (editingId === id) startCreate();
      if (openAttendeesId === id) setOpenAttendeesId(null);
      setConfirmId(null);
      setNotice("Event deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete that event.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-8 space-y-8">
      <form onSubmit={save} className="border border-white/10 bg-[#121212] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">{editing ? "Edit event" : "New event"}</p>
            <h2 className="mt-1 text-2xl font-extrabold">{editing ? editing.title : "Create a meet"}</h2>
          </div>
          {editing ? (
            <button type="button" className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/60" onClick={startCreate}>
              Cancel
            </button>
          ) : null}
        </div>
        {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
        {notice ? <p className="mt-4 text-sm text-white/80">{notice}</p> : null}

        <div className="mt-5 grid gap-4">
          <label>
            <span className="field-label">Title</span>
            <input className="field" value={form.title} onChange={(event) => update("title", event.target.value)} required />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="field-label">Date</span>
              <input className="field" type="date" value={form.date} onChange={(event) => update("date", event.target.value)} required />
            </label>
            <label>
              <span className="field-label">Time</span>
              <input className="field" type="time" value={form.time} onChange={(event) => update("time", event.target.value)} required />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="field-label">End date</span>
              <input className="field" type="date" value={form.endDate} onChange={(event) => update("endDate", event.target.value)} />
            </label>
            <label>
              <span className="field-label">End time</span>
              <input className="field" type="time" value={form.endTime} onChange={(event) => update("endTime", event.target.value)} />
            </label>
          </div>
          <label>
            <span className="field-label">Venue</span>
            <input className="field" value={form.locationName} onChange={(event) => update("locationName", event.target.value)} required />
          </label>
          <label>
            <span className="field-label">City / address</span>
            <input className="field" value={form.locationDetail} onChange={(event) => update("locationDetail", event.target.value)} required />
          </label>
          <label>
            <span className="field-label">Description</span>
            <textarea className="field min-h-28 py-3" value={form.description} onChange={(event) => update("description", event.target.value)} required />
          </label>
          <label>
            <span className="field-label">Short summary</span>
            <input className="field" value={form.summary} onChange={(event) => update("summary", event.target.value)} placeholder="Optional. Uses the first sentence if blank." />
          </label>
          <label>
            <span className="field-label">Flyer image URL</span>
            <input className="field" value={form.flyer} onChange={(event) => update("flyer", event.target.value)} placeholder="/events/flyer.jpg or https://..." />
          </label>
          <label>
            <span className="field-label">Or upload a flyer</span>
            <input
              className="field py-3"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  setFlyerData(await readFileAsDataUrl(file));
                  setError("");
                } catch (fileError) {
                  setError(fileError instanceof Error ? fileError.message : "Could not read that photo.");
                }
              }}
            />
          </label>
          {preview ? <img src={preview} alt="" className="aspect-[3/4] w-40 border border-white/10 object-cover" /> : null}
          <label>
            <span className="field-label">Capacity</span>
            <input className="field" inputMode="numeric" value={form.capacity} onChange={(event) => update("capacity", event.target.value)} placeholder="Leave blank for no cap" />
          </label>
          <label>
            <span className="field-label">Admission</span>
            <select className="field" value={form.admissionType} onChange={(event) => update("admissionType", event.target.value as "free" | "paid")}>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="field-label">GA label</span>
              <input className="field" value={form.gaLabel} onChange={(event) => update("gaLabel", event.target.value)} placeholder="General Admission" />
            </label>
            <label>
              <span className="field-label">GA price</span>
              <input className="field" inputMode="decimal" value={form.gaPrice} onChange={(event) => update("gaPrice", event.target.value)} placeholder="0.00" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="field-label">VIP label</span>
              <input className="field" value={form.vipLabel} onChange={(event) => update("vipLabel", event.target.value)} placeholder="VIP" />
            </label>
            <label>
              <span className="field-label">VIP price</span>
              <input className="field" inputMode="decimal" value={form.vipPrice} onChange={(event) => update("vipPrice", event.target.value)} placeholder="0.00" />
            </label>
          </div>
          <label>
            <span className="field-label">Event rules</span>
            <textarea className="field min-h-24 py-3" value={form.rules} onChange={(event) => update("rules", event.target.value)} />
          </label>
          <label className="flex min-h-12 items-center gap-3 text-sm font-bold">
            <input type="checkbox" checked={form.featured} onChange={(event) => update("featured", event.target.checked)} />
            Featured on the home page
          </label>
          <label className="flex min-h-12 items-center gap-3 text-sm font-bold">
            <input type="checkbox" checked={form.published} onChange={(event) => update("published", event.target.checked)} />
            Published on public pages
          </label>
          <label className="flex min-h-12 items-center gap-3 text-sm font-bold">
            <input type="checkbox" checked={form.vendorRegistrationOpen} onChange={(event) => update("vendorRegistrationOpen", event.target.checked)} />
            Vendor registration open
          </label>
          <label className="flex min-h-12 items-center gap-3 text-sm font-bold">
            <input type="checkbox" checked={form.isSample} onChange={(event) => update("isSample", event.target.checked)} />
            Sample listing, not a real event
          </label>
        </div>

        <button className="btn btn-primary btn-full mt-5" type="submit" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Create event"}
        </button>
      </form>

      <section>
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-2xl font-extrabold">All events</h2>
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">{events.length} listed</p>
        </div>
        {events.length === 0 ? (
          <p className="mt-4 text-sm text-white/65">No events yet. Create the first real meet above.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {events.map((event) => {
              const when = eventParts(event.startsAt);
              return (
                <li key={event.id} className="border border-white/10 bg-[#121212] p-4">
                  <div className="flex gap-3">
                    <img src={event.flyer} alt="" className="h-24 w-16 shrink-0 object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-2">
                        {event.isSample ? <span className="sample-badge">Sample</span> : <span className="featured-badge">Real</span>}
                        {event.featured ? <span className="featured-badge">Featured</span> : null}
                        {event.isSample ? null : event.published ? <span className="featured-badge">Published</span> : <span className="sample-badge">Unpublished</span>}
                        {event.canceledAt ? <span className="sample-badge">Canceled</span> : null}
                      </div>
                      <h3 className="mt-2 text-lg font-extrabold leading-tight">{event.title}</h3>
                      <p className="mt-1 text-sm text-white/65">{when.full}</p>
                      <p className="text-sm text-white/65">{event.locationName}</p>
                      <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/50">
                        Going {event.goingCount} · Interested {event.interestedCount} · Waitlist {event.waitlistCount} · Checked in {event.checkedInCount}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-full mt-4"
                    aria-expanded={openAttendeesId === event.id}
                    aria-controls={`event-attendees-${event.id}`}
                    onClick={() => toggleAttendees(event.id)}
                  >
                    {openAttendeesId === event.id ? "Hide attendees" : "Attendees"}
                  </button>
                  {openAttendeesId === event.id ? (
                    <div id={`event-attendees-${event.id}`} className="mt-3 border border-white/10 bg-[#0d0d0d] p-3">
                      <EventAttendees
                        attendees={attendeesByEvent[event.id] ?? null}
                        loading={attendeeLoadingId === event.id}
                        error={attendeeLoadingId === event.id ? "" : attendeeError}
                      />
                    </div>
                  ) : null}
                  <AdminEventTools event={event} onChanged={refresh} />
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" className="btn btn-ghost" onClick={() => startEdit(event)}>
                      Edit
                    </button>
                    {confirmId === event.id ? (
                      <button type="button" className="btn btn-danger" disabled={pending} onClick={() => remove(event.id)}>
                        Confirm delete
                      </button>
                    ) : (
                      <button type="button" className="btn btn-ghost" onClick={() => setConfirmId(event.id)}>
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function AdminEventTools({ event, onChanged }: { event: AdminEvent; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState<"waitlist" | "vendors" | "gallery" | "cancel" | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [vendors, setVendors] = useState<VendorApplication[]>([]);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function load(kind: "waitlist" | "vendors" | "gallery") {
    setError("");
    setOpen(kind);
    if (kind === "waitlist") {
      const response = await fetch(`/api/admin/events/${event.id}/waitlist`);
      const data = (await response.json()) as { waitlist?: WaitlistEntry[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load waitlist.");
      setWaitlist(data.waitlist ?? []);
    }
    if (kind === "vendors") {
      const response = await fetch(`/api/admin/events/${event.id}/vendors`);
      const data = (await response.json()) as { applications?: VendorApplication[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load vendor applications.");
      setVendors(data.applications ?? []);
    }
    if (kind === "gallery") {
      const response = await fetch(`/api/admin/events/${event.id}/gallery`);
      const data = (await response.json()) as { images?: GalleryImage[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load gallery.");
      setGallery(data.images ?? []);
    }
  }

  return (
    <div className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => load("waitlist").catch((loadError) => setError(loadError.message))}>
          Waitlist
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => load("vendors").catch((loadError) => setError(loadError.message))}>
          Vendors
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => load("gallery").catch((loadError) => setError(loadError.message))}>
          Gallery
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(open === "cancel" ? null : "cancel")}>
          Cancel event
        </button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {notice ? <p className="text-sm text-white/80">{notice}</p> : null}
      {open === "waitlist" ? (
        <div className="border border-white/10 bg-[#0d0d0d] p-3">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/50">Waitlist {waitlist.length}</p>
          {waitlist.length === 0 ? <p className="mt-2 text-sm text-white/60">No waitlist signups yet.</p> : null}
          <ul className="mt-2 space-y-2">
            {waitlist.map((entry) => (
              <li key={entry.id} className="text-sm">
                <p className="font-bold">{entry.name}</p>
                <p className="break-all text-white/65">{entry.email}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {open === "vendors" ? (
        <div className="border border-white/10 bg-[#0d0d0d] p-3">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/50">Vendor applications {vendors.length}</p>
          {vendors.length === 0 ? <p className="mt-2 text-sm text-white/60">No vendor applications yet.</p> : null}
          <ul className="mt-2 space-y-3">
            {vendors.map((application) => (
              <li key={application.id} className="text-sm">
                <p className="font-bold">{application.businessName}</p>
                <p>{application.name} · {application.email}</p>
                <p className="mt-1 text-white/65">{application.details}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">{application.status}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={async () => {
                      const response = await fetch(`/api/admin/events/${event.id}/vendors`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ applicationId: application.id, status: "approved" }),
                      });
                      const data = (await response.json()) as { applications?: VendorApplication[] };
                      setVendors(data.applications ?? vendors);
                    }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={async () => {
                      const response = await fetch(`/api/admin/events/${event.id}/vendors`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ applicationId: application.id, status: "declined" }),
                      });
                      const data = (await response.json()) as { applications?: VendorApplication[] };
                      setVendors(data.applications ?? vendors);
                    }}
                  >
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {open === "gallery" ? (
        <div className="border border-white/10 bg-[#0d0d0d] p-3">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/50">Gallery {gallery.length}</p>
          <input
            className="field mt-3 py-3"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={async (change) => {
              const file = change.target.files?.[0];
              if (!file) return;
              setPending(true);
              setError("");
              try {
                const image = await readFileAsDataUrl(file);
                const response = await fetch(`/api/admin/events/${event.id}/gallery`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ image }),
                });
                const data = (await response.json()) as { images?: GalleryImage[]; error?: string };
                if (!response.ok) throw new Error(data.error || "Could not save that photo.");
                setGallery(data.images ?? []);
                await onChanged();
              } catch (uploadError) {
                setError(uploadError instanceof Error ? uploadError.message : "Could not save that photo.");
              } finally {
                setPending(false);
              }
            }}
          />
          <div className="mt-3 grid grid-cols-3 gap-2">
            {gallery.map((image) => (
              <button
                key={image.id}
                type="button"
                className="border border-white/10"
                onClick={async () => {
                  const response = await fetch(`/api/admin/events/${event.id}/gallery?imageId=${image.id}`, { method: "DELETE" });
                  const data = (await response.json()) as { images?: GalleryImage[] };
                  setGallery(data.images ?? []);
                  await onChanged();
                }}
              >
                <img src={image.image} alt="" className="aspect-square w-full object-cover" />
              </button>
            ))}
          </div>
          {pending ? <p className="mt-2 text-sm text-white/60">Saving photo…</p> : null}
        </div>
      ) : null}
      {open === "cancel" ? (
        <div className="border border-white/10 bg-[#0d0d0d] p-3">
          <label>
            <span className="field-label">Cancellation message</span>
            <textarea className="field min-h-20 py-3" value={message} onChange={(eventChange) => setMessage(eventChange.target.value)} />
          </label>
          <button
            type="button"
            className="btn btn-danger btn-full mt-3"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              setError("");
              try {
                const response = await fetch(`/api/admin/events/${event.id}/cancel`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ message }),
                });
                const data = (await response.json()) as { error?: string; message?: string };
                if (!response.ok) throw new Error(data.error || "Could not cancel that event.");
                setNotice(data.message || "Event canceled.");
                await onChanged();
              } catch (cancelError) {
                setError(cancelError instanceof Error ? cancelError.message : "Could not cancel that event.");
              } finally {
                setPending(false);
              }
            }}
          >
            Confirm cancel and notify attendees
          </button>
        </div>
      ) : null}
    </div>
  );
}
