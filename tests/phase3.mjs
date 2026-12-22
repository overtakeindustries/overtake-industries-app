import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const root = process.cwd();
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

class Jar {
  constructor(base) {
    this.base = base;
    this.cookies = new Map();
  }
  store(response) {
    const list = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    for (const cookie of list) {
      const [pair] = cookie.split(";");
      const index = pair.indexOf("=");
      if (index > 0) this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
  }
  header() {
    return [...this.cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
  }
  async fetch(pathname, options = {}) {
    const headers = new Headers(options.headers || {});
    if (this.cookies.size) headers.set("cookie", this.header());
    const response = await fetch(this.base + pathname, { ...options, headers, redirect: "manual" });
    this.store(response);
    return response;
  }
}

function json(body) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.on("error", reject);
  });
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("app did not start");
}

async function startApp(env) {
  const port = await freePort();
  const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: root,
    env: { ...process.env, ...env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });
  const base = `http://127.0.0.1:${port}`;
  const stop = async () => {
    if (!child.pid) return;
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
    await Promise.race([new Promise((resolve) => child.once("exit", resolve)), new Promise((resolve) => setTimeout(resolve, 2000))]);
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      // already gone
    }
  };
  try {
    await waitFor(`${base}/api/health`);
  } catch (error) {
    await stop();
    throw new Error(`${error.message}\n${output}`);
  }
  return { base, stop };
}

function totp(secret, now = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = secret.replace(/=+$/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of cleaned) {
    const index = alphabet.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Math.floor(now / 1000 / 30);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buffer.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac("sha1", Buffer.from(bytes)).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

async function signup(base, name, email) {
  const jar = new Jar(base);
  const response = await jar.fetch("/api/auth/signup", json({ name, email, password: "wide-open-1" }));
  assert.equal(response.status, 200, await response.clone().text());
  return jar;
}

async function runMigration() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase3-migrate-"));
  const db = new Database(path.join(dataDir, "oti.db"));
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE events (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      location_name TEXT NOT NULL,
      location_detail TEXT NOT NULL,
      flyer TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE rsvps (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, event_id)
    );
    INSERT INTO users (name, email, password_hash, created_at) VALUES ('Keep Me', 'keep@overtake.test', 'hash', '2026-01-01T00:00:00.000Z');
    INSERT INTO events (slug, title, summary, description, starts_at, location_name, location_detail, flyer, is_sample, featured)
      VALUES ('kept-meet', 'Kept Meet', 'Kept', 'Kept event description.', '2027-03-01T03:00:00.000Z', 'Lot', 'Victorville', '/brand/hero.jpg', 0, 0);
    INSERT INTO rsvps (user_id, event_id, status, created_at) VALUES (1, 1, 'going', '2026-01-02T00:00:00.000Z');
  `);
  db.close();

  const app = await startApp({ OTI_DATA_DIR: dataDir, RESEND_API_KEY: "" });
  try {
    const store = new Database(path.join(dataDir, "oti.db"));
    const tables = store.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((row) => row.name);
    for (const table of [
      "contact_submissions",
      "event_waitlist",
      "event_vendor_applications",
      "event_gallery_images",
      "site_settings",
      "admin_totp",
    ]) {
      assert.ok(tables.includes(table), `missing table ${table}`);
    }
    const eventCols = store.prepare(`PRAGMA table_info(events)`).all().map((column) => column.name);
    assert.ok(eventCols.includes("capacity"));
    assert.ok(eventCols.includes("published"));
    const rsvpCols = store.prepare(`PRAGMA table_info(rsvps)`).all().map((column) => column.name);
    assert.ok(rsvpCols.includes("checkin_token"));
    const kept = store.prepare(`SELECT title FROM events WHERE slug = 'kept-meet'`).get();
    assert.equal(kept.title, "Kept Meet");
    store.close();
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function runFlows() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase3-"));
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    RESEND_API_KEY: "",
    ADMIN_EMAILS: "overtakeindustry@gmail.com",
  });
  try {
    const pages = [
      ["/privacy", /Privacy Policy/],
      ["/terms", /Terms of Service/],
      ["/shipping", /Shipping Policy/],
      ["/returns", /Return &amp; Refund Policy|Return & Refund Policy/],
      ["/contact", /Contact Us/],
      ["/faq", /Frequently Asked Questions/],
      ["/order-tracking", /Order Tracking/],
      ["/event-terms", /Event Terms/],
      ["/community-guidelines", /Community Guidelines/],
      ["/media-release", /Photography/],
    ];
    for (const [pathname, pattern] of pages) {
      const response = await fetch(`${app.base}${pathname}`);
      assert.equal(response.status, 200, pathname);
      assert.match(await response.text(), pattern);
    }

    const sitemap = await fetch(`${app.base}/sitemap.xml`);
    const sitemapXml = await sitemap.text();
    for (const pathname of ["/contact", "/faq", "/shipping", "/returns", "/order-tracking", "/event-terms", "/community-guidelines", "/media-release"]) {
      assert.match(sitemapXml, new RegExp(pathname.replace("/", "\\/")));
    }

    const events = await fetch(`${app.base}/events`);
    const eventsHtml = await events.text();
    assert.match(eventsHtml, /THE NEXT EXPERIENCE IS LOADING\./);
    assert.match(eventsHtml, /Get Event Notifications/);

    const badContact = await fetch(`${app.base}/api/contact`, json({ name: "A", email: "nope", category: "events", message: "short" }));
    assert.equal(badContact.status, 400);

    const contact = await fetch(
      `${app.base}/api/contact`,
      json({
        name: "Phase Driver",
        email: "phase-contact@overtake.test",
        category: "events",
        message: "Need details about the next official meet.",
      }),
    );
    assert.equal(contact.status, 200, await contact.clone().text());
    const contactBody = await contact.json();
    assert.equal(contactBody.ok, true);
    assert.match(contactBody.message, /saved/i);

    const admin = await signup(app.base, "OTI Admin", "overtakeindustry@gmail.com");
    const inquiries = await admin.fetch("/api/admin/inquiries");
    assert.equal(inquiries.status, 200);
    const inquiryBody = await inquiries.json();
    assert.equal(inquiryBody.inquiries.length, 1);
    assert.equal(inquiryBody.inquiries[0].category, "events");

    const created = await admin.fetch(
      "/api/admin/events",
      json({
        title: "Capacity Night Meet",
        description: "Official capacity test listing for waitlist and check-in.",
        locationName: "OTI Lot",
        locationDetail: "Victorville, CA",
        date: "2027-09-12",
        time: "19:00",
        flyer: "/brand/hero.jpg",
        featured: true,
        isSample: false,
        published: true,
        capacity: 1,
        admissionType: "paid",
        gaPrice: "20",
        vipPrice: "40",
        vendorRegistrationOpen: true,
        rules: "No reckless driving.",
      }),
    );
    assert.equal(created.status, 200, await created.clone().text());
    const event = (await created.json()).event;
    assert.equal(event.capacity, 1);
    assert.equal(event.vendorRegistrationOpen, true);

    const publicEvent = await fetch(`${app.base}/events/${event.slug}`);
    const publicHtml = await publicEvent.text();
    assert.match(publicHtml, /Apple Maps/);
    assert.match(publicHtml, /Google Maps/);
    assert.match(publicHtml, /Add to Calendar/);
    assert.match(publicHtml, /Apply as Vendor/);
    assert.match(publicHtml, /Paid admission/);
    assert.match(publicHtml, /No reckless driving/);

    const ics = await fetch(`${app.base}/api/events/${event.slug}/calendar`);
    assert.equal(ics.status, 200);
    assert.match(await ics.text(), /BEGIN:VCALENDAR/);

    const first = await signup(app.base, "Going Driver", `going-phase-${Date.now()}@overtake.test`);
    const going = await first.fetch("/api/rsvp", json({ eventId: event.id, status: "going" }));
    assert.equal(going.status, 200, await going.clone().text());

    const attendees = await admin.fetch(`/api/admin/events/${event.id}/attendees`);
    const attendeeBody = await attendees.json();
    assert.equal(attendeeBody.attendees[0].status, "going");
    assert.match(attendeeBody.attendees[0].checkinToken, /^OTI-[A-F0-9]{16}$/);
    const token = attendeeBody.attendees[0].checkinToken;

    const passPage = await first.fetch(`/events/${event.slug}`);
    const passHtml = await passPage.text();
    assert.match(passHtml, /Digital pass/);
    assert.match(passHtml, new RegExp(token));

    const second = await signup(app.base, "Wait Driver", `wait-phase-${Date.now()}@overtake.test`);
    const blockedGoing = await second.fetch("/api/rsvp", json({ eventId: event.id, status: "going" }));
    assert.equal(blockedGoing.status, 409);
    const wait = await second.fetch("/api/waitlist", json({ eventId: event.id, name: "Wait Driver", email: "wait-phase@overtake.test" }));
    assert.equal(wait.status, 200, await wait.clone().text());

    const waitlist = await admin.fetch(`/api/admin/events/${event.id}/waitlist`);
    const waitBody = await waitlist.json();
    assert.equal(waitBody.waitlist.length, 1);

    const vendor = await fetch(
      `${app.base}/api/vendor-applications`,
      json({
        eventId: event.id,
        name: "Booth Owner",
        email: "vendor-phase@overtake.test",
        businessName: "Desert Detail",
        details: "Car care booth with towels and merch.",
      }),
    );
    assert.equal(vendor.status, 200, await vendor.clone().text());
    const vendors = await admin.fetch(`/api/admin/events/${event.id}/vendors`);
    const vendorBody = await vendors.json();
    assert.equal(vendorBody.applications.length, 1);

    const gallery = await admin.fetch(`/api/admin/events/${event.id}/gallery`, json({ image: PNG, caption: "Lot photo" }));
    assert.equal(gallery.status, 200, await gallery.clone().text());

    const verify = await admin.fetch("/api/admin/checkin", json({ token }));
    assert.equal(verify.status, 200, await verify.clone().text());
    const checked = await admin.fetch("/api/admin/checkin", json({ token, confirm: true }));
    assert.equal(checked.status, 200, await checked.clone().text());
    const checkedBody = await checked.json();
    assert.ok(checkedBody.pass.checkedInAt);

    const cancel = await admin.fetch(`/api/admin/events/${event.id}/cancel`, json({ message: "Weather hold." }));
    assert.equal(cancel.status, 200, await cancel.clone().text());
    const cancelBody = await cancel.json();
    assert.equal(cancelBody.configured, false);
    assert.match(cancelBody.message, /not configured/);

    const backup = await admin.fetch("/api/admin/backup");
    assert.equal(backup.status, 200);
    const backupText = await backup.text();
    assert.match(backupText, /Capacity Night Meet/);
    assert.doesNotMatch(backupText, /password_hash/);
    assert.doesNotMatch(backupText, /"secret"/);

    const setup = await admin.fetch("/api/admin/2fa", json({ action: "setup" }));
    assert.equal(setup.status, 200, await setup.clone().text());
    const setupBody = await setup.json();
    assert.ok(setupBody.secret);
    assert.match(setupBody.qrSvg, /<svg/);
    const enable = await admin.fetch("/api/admin/2fa", json({ action: "enable", code: totp(setupBody.secret) }));
    assert.equal(enable.status, 200, await enable.clone().text());

    const login = new Jar(app.base);
    const challenged = await login.fetch("/api/auth/login", json({ email: "overtakeindustry@gmail.com", password: "wide-open-1" }));
    assert.equal(challenged.status, 200);
    const challengeBody = await challenged.json();
    assert.equal(challengeBody.twoFactorRequired, true);
    const verified = await login.fetch("/api/auth/2fa", json({ challenge: challengeBody.challenge, code: totp(setupBody.secret) }));
    assert.equal(verified.status, 200, await verified.clone().text());
    const adminPage = await login.fetch("/admin");
    assert.equal(adminPage.status, 200);
    assert.match(await adminPage.text(), /Owner dashboard/);
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function main() {
  if (!fs.existsSync(path.join(root, ".next", "BUILD_ID"))) {
    throw new Error("Run npm run build before npm test.");
  }
  await runMigration();
  await runFlows();
  console.log("phase3 ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
