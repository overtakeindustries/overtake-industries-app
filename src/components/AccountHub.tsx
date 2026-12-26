"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GarageManager } from "./GarageManager";
import { LogoutButton } from "./LogoutButton";
import { MemberAvatar } from "./MemberAvatar";
import { PhotoPicker } from "./PhotoPicker";
import { eventParts, money, orderDate, paymentLabel } from "@/lib/format";
import { isUsernameReserved, RESERVED_USERNAME_ERROR, USERNAME_FORMAT_ERROR } from "@/lib/reserved-usernames";
import { shopProductPath } from "@/lib/shopify-handles";
import type { DmBlock, GarageVehicle, OrderSummary, SavedRsvp, UserProfile, WishlistItem } from "@/lib/types";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "garage", label: "My Garage" },
  { id: "saved", label: "Saved" },
  { id: "events", label: "Events" },
  { id: "settings", label: "Settings" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function AccountHub({
  profile: initialProfile,
  vehicles,
  saved,
  rsvps,
  orders,
  staff,
  isOwner,
}: {
  profile: UserProfile;
  vehicles: GarageVehicle[];
  saved: WishlistItem[];
  rsvps: SavedRsvp[];
  orders: OrderSummary[];
  staff: boolean;
  isOwner: boolean;
}) {
  const [tab, setTab] = useState<TabId>("profile");
  const [profile, setProfile] = useState(initialProfile);
  const [blocks, setBlocks] = useState<DmBlock[]>([]);
  const [blockUsername, setBlockUsername] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/account/messaging")
      .then(async (response) => {
        const data = (await response.json()) as { blocks?: DmBlock[] };
        if (response.ok) setBlocks(data.blocks ?? []);
      })
      .catch(() => undefined);
  }, []);
  const now = Date.now();
  const upcoming = useMemo(() => rsvps.filter((item) => new Date(item.event.startsAt).getTime() > now && !item.event.canceledAt), [rsvps, now]);
  const previous = useMemo(() => rsvps.filter((item) => new Date(item.event.startsAt).getTime() <= now || item.event.canceledAt || item.checkedInAt), [rsvps, now]);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") ?? "")
      .trim()
      .toLowerCase();
    if (username && !/^[a-z0-9_]{3,24}$/.test(username)) {
      setError(USERNAME_FORMAT_ERROR);
      return;
    }
    if (username && isUsernameReserved(username, { isOwner })) {
      setError(RESERVED_USERNAME_ERROR);
      return;
    }
    const response = await fetch("/api/account/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: form.get("displayName"),
        username: form.get("username"),
        bio: form.get("bio"),
        instagram: form.get("instagram"),
        tiktok: form.get("tiktok"),
        youtube: form.get("youtube"),
        website: form.get("website"),
        profilePublic: form.get("profilePublic") === "on",
        avatarDataUrl: form.get("avatarDataUrl") || "",
      }),
    });
    const data = (await response.json()) as { profile?: UserProfile; error?: string };
    if (!response.ok) {
      setError(data.error || "Could not save the profile.");
      return;
    }
    if (data.profile) {
      setProfile({
        ...data.profile,
        isFounder: profile.isFounder,
        affiliationBadge: data.profile.affiliationBadge ?? profile.affiliationBadge,
      });
    }
    setNotice("Profile saved.");
  }

  return (
    <div>
      <div className="mt-5">
        <Link href="/messages" className="btn btn-ghost">
          Direct Messages
        </Link>
      </div>

      <div className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-2">
        {TABS.map((entry) => (
          <button key={entry.id} type="button" className={`pill shrink-0 ${tab === entry.id ? "pill-on" : ""}`} aria-pressed={tab === entry.id} onClick={() => setTab(entry.id)}>
            {entry.label}
          </button>
        ))}
      </div>
      {tab !== "profile" && error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      {tab !== "profile" && notice ? <p className="mt-4 text-sm text-white/80">{notice}</p> : null}

      <div hidden={tab !== "profile"}>
        <form onSubmit={saveProfile} className="mt-6 border border-white/10 bg-[#121212] p-4">
          <h2 className="text-2xl font-extrabold">Profile & privacy</h2>
          <p className="mt-2 text-sm text-white/65">Profiles stay private until you opt in. Public profiles appear at /community/username.</p>
          <div className="mt-4 flex items-center gap-4">
            <MemberAvatar
              name={profile.displayName}
              imageId={profile.avatarImageId}
              founder={profile.isFounder}
              affiliationBadge={profile.affiliationBadge}
              size="lg"
            />
            <PhotoPicker
              label="Upload profile picture"
              onPicked={async (photos) => {
                const input = document.querySelector<HTMLInputElement>('input[name="avatarDataUrl"]');
                if (input) input.value = photos[0] ?? "";
                setNotice("Photo ready. Save the profile to keep it.");
              }}
            />
          </div>
          <input type="hidden" name="avatarDataUrl" />
          <div className="mt-4 grid gap-3">
            <label>
              <span className="field-label">Display name</span>
              <input className="field" name="displayName" defaultValue={profile.displayName} required />
            </label>
            <label>
              <span className="field-label">Username</span>
              <input className="field" name="username" defaultValue={profile.username ?? ""} placeholder="your_handle" />
            </label>
            <label>
              <span className="field-label">Bio</span>
              <textarea className="field py-3" name="bio" defaultValue={profile.bio} />
            </label>
            <label>
              <span className="field-label">Instagram</span>
              <input className="field" name="instagram" defaultValue={profile.instagram ?? ""} />
            </label>
            <label>
              <span className="field-label">TikTok</span>
              <input className="field" name="tiktok" defaultValue={profile.tiktok ?? ""} />
            </label>
            <label>
              <span className="field-label">YouTube</span>
              <input className="field" name="youtube" defaultValue={profile.youtube ?? ""} />
            </label>
            <label>
              <span className="field-label">Website</span>
              <input className="field" name="website" defaultValue={profile.website ?? ""} placeholder="https://" />
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="profilePublic" defaultChecked={profile.profilePublic} />
              Make my profile and My Garage public
            </label>
          </div>
          {tab === "profile" && error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          {tab === "profile" && notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
          <button className="btn btn-primary mt-4" type="submit">
            Save profile
          </button>
        </form>
      </div>

      <div hidden={tab !== "garage"}>
        <section className="mt-6">
          <h2 className="text-2xl font-extrabold">My Garage</h2>
          <GarageManager initialVehicles={vehicles} />
        </section>
      </div>

      <div hidden={tab !== "saved"}>
        <section className="mt-6">
          <h2 className="text-2xl font-extrabold">Saved merchandise</h2>
          {saved.length === 0 ? (
            <p className="mt-3 text-sm text-white/65">Nothing saved yet. Tap the heart on a product to keep it here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
              {saved.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-4">
                  <Link href={shopProductPath(item.productHandle)} className="h-16 w-16 shrink-0 border border-white/10 bg-[#2a2a2a]">
                    <img src={item.image} alt="" className="h-full w-full object-contain" />
                  </Link>
                  <Link href={shopProductPath(item.productHandle)} className="font-bold">
                    {item.productName}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <h2 className="mt-10 text-2xl font-extrabold">Orders</h2>
          {orders.length === 0 ? (
            <p className="mt-3 text-sm text-white/65">Paid orders are confirmed by Shopify email after checkout. Older order requests saved in this app still appear here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
              {orders.map((order) => (
                <li key={order.publicId} className="flex items-center justify-between gap-3 py-4">
                  <div>
                    <Link href={`/orders/${order.publicId}`} className="font-bold">
                      {order.publicId}
                    </Link>
                    <p className="text-sm text-white/60">
                      {orderDate(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"} · {paymentLabel(order.paymentStatus)}
                    </p>
                  </div>
                  <span className="font-bold">{money(order.subtotalCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div hidden={tab !== "events"}>
        <section className="mt-6 space-y-8">
          <div>
            <h2 className="text-2xl font-extrabold">Event reservations</h2>
            {upcoming.length === 0 ? (
              <p className="mt-3 text-sm text-white/65">No upcoming RSVPs. Open Events when an official meet is published.</p>
            ) : (
              <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
                {upcoming.map((rsvp) => (
                  <li key={rsvp.event.id} className="flex items-center justify-between gap-3 py-4">
                    <div>
                      <Link href={`/events/${rsvp.event.slug}`} className="font-bold">
                        {rsvp.event.title}
                      </Link>
                      <p className="text-sm text-white/60">{eventParts(rsvp.event.startsAt).full}</p>
                    </div>
                    {rsvp.status === "going" && rsvp.checkinToken ? (
                      <Link href={`/events/${rsvp.event.slug}`} className="text-xs font-bold text-accent-bright">
                        View pass
                      </Link>
                    ) : (
                      <span className="border border-white/20 px-2 py-1 text-xs font-extrabold uppercase tracking-[0.12em]">{rsvp.status === "going" ? "Going" : "Interested"}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="text-2xl font-extrabold">Previous attendance</h2>
            {previous.length === 0 ? (
              <p className="mt-3 text-sm text-white/65">No previous event attendance yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
                {previous.map((rsvp) => (
                  <li key={rsvp.event.id} className="py-4">
                    <Link href={`/events/${rsvp.event.slug}`} className="font-bold">
                      {rsvp.event.title}
                    </Link>
                    <p className="text-sm text-white/60">
                      {eventParts(rsvp.event.startsAt).full}
                      {rsvp.checkedInAt ? " · Checked in" : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <div hidden={tab !== "settings"}>
        <section className="mt-6 space-y-6">
          <form
            className="border border-white/10 bg-[#121212] p-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const response = await fetch("/api/account/preferences", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  notifyEvents: form.get("notifyEvents") === "on",
                  notifyProducts: form.get("notifyProducts") === "on",
                }),
              });
              const data = (await response.json()) as { profile?: UserProfile; error?: string };
              if (!response.ok) setError(data.error || "Could not save preferences.");
              else {
                if (data.profile) setProfile(data.profile);
                setNotice("Preferences saved.");
              }
            }}
          >
            <h2 className="text-2xl font-extrabold">Notification preferences</h2>
            <label className="mt-4 flex items-center gap-3 text-sm">
              <input type="checkbox" name="notifyEvents" defaultChecked={profile.notifyEvents} />
              Event reminders
            </label>
            <label className="mt-3 flex items-center gap-3 text-sm">
              <input type="checkbox" name="notifyProducts" defaultChecked={profile.notifyProducts} />
              Product and newsletter updates
            </label>
            <button className="btn btn-primary mt-4" type="submit">
              Save preferences
            </button>
          </form>

          <form
            className="border border-white/10 bg-[#121212] p-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const response = await fetch("/api/account/messaging", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ acceptsDms: form.get("acceptsDms") === "on" }),
              });
              const data = (await response.json()) as { profile?: UserProfile; blocks?: DmBlock[]; error?: string };
              if (!response.ok) setError(data.error || "Could not save messaging preferences.");
              else {
                if (data.profile) setProfile(data.profile);
                if (data.blocks) setBlocks(data.blocks);
                setNotice("Messaging preferences saved.");
              }
            }}
          >
            <h2 className="text-2xl font-extrabold">Direct Messages</h2>
            <p className="mt-2 text-sm text-white/65">Choose whether other members can start a private conversation with you from your public garage.</p>
            <label className="mt-4 flex items-center gap-3 text-sm">
              <input type="checkbox" name="acceptsDms" defaultChecked={profile.acceptsDms} />
              Accept Direct Messages
            </label>
            <button className="btn btn-primary mt-4" type="submit">
              Save messaging
            </button>
          </form>

          <section className="border border-white/10 bg-[#121212] p-4">
            <h2 className="text-2xl font-extrabold">Blocked members</h2>
            <p className="mt-2 text-sm text-white/65">Blocked members cannot send you Direct Messages, and you cannot message them.</p>
            <form
              className="mt-4 flex flex-col gap-3 sm:flex-row"
              onSubmit={async (event) => {
                event.preventDefault();
                const response = await fetch("/api/account/messaging", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ username: blockUsername }),
                });
                const data = (await response.json()) as { blocks?: DmBlock[]; error?: string };
                if (!response.ok) setError(data.error || "Could not block that member.");
                else {
                  setBlocks(data.blocks ?? []);
                  setBlockUsername("");
                  setNotice("Member blocked.");
                }
              }}
            >
              <input className="field" value={blockUsername} onChange={(event) => setBlockUsername(event.target.value)} placeholder="Username" />
              <button className="btn btn-ghost" type="submit">
                Block
              </button>
            </form>
            {blocks.length === 0 ? <p className="mt-3 text-sm text-white/65">No blocked members.</p> : null}
            <ul className="mt-4 space-y-3">
              {blocks.map((entry) => (
                <li key={`${entry.username}-${entry.createdAt}`} className="flex items-center justify-between gap-3 border border-white/10 p-3">
                  <div>
                    <p className="font-bold">{entry.displayName}</p>
                    {entry.username ? <p className="text-sm text-white/55">@{entry.username}</p> : null}
                  </div>
                  {entry.username ? (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={async () => {
                        const response = await fetch("/api/account/messaging", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ username: entry.username }),
                        });
                        const data = (await response.json()) as { blocks?: DmBlock[]; error?: string };
                        if (!response.ok) setError(data.error || "Could not unblock that member.");
                        else {
                          setBlocks(data.blocks ?? []);
                          setNotice("Member unblocked.");
                        }
                      }}
                    >
                      Unblock
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <form
            className="border border-danger/40 bg-[#121212] p-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const response = await fetch("/api/account/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password: form.get("password"), confirm: form.get("confirm") }),
              });
              const data = (await response.json()) as { error?: string };
              if (!response.ok) {
                setError(data.error || "Could not delete the account.");
                return;
              }
              window.location.href = "/";
            }}
          >
            <h2 className="text-2xl font-extrabold">Delete account</h2>
            <p className="mt-2 text-sm text-white/65">This removes your sessions, garage, and public profile. Type DELETE and enter your password to confirm.</p>
            <input className="field mt-3" type="password" name="password" placeholder="Password" required />
            <input className="field mt-3" name="confirm" placeholder="Type DELETE" required />
            <button className="btn btn-danger mt-4" type="submit">
              Delete my account
            </button>
          </form>
        </section>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        {staff ? (
          <Link href="/admin" className="btn btn-ghost">
            Admin
          </Link>
        ) : null}
        <LogoutButton />
      </div>
    </div>
  );
}
