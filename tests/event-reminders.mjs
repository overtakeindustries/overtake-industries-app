import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const root = process.cwd();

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

async function waitFor(url, label) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`${label} did not start`);
}

function dbPath(dataDir) {
  return path.join(dataDir, "oti.db");
}

function withDb(dataDir, fn) {
  const db = new Database(dbPath(dataDir));
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

function insertEvent(dataDir, event) {
  return withDb(dataDir, (db) => {
    db.prepare(
      `INSERT INTO events (slug, title, summary, description, starts_at, ends_at, location_name, location_detail, flyer, is_sample, featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    ).run(
      event.slug,
      event.title,
      event.title,
      `${event.title} description for reminder tests.`,
      event.startsAt,
      null,
      event.locationName || "OTI Lot",
      event.locationDetail || "Victorville, CA",
      "/brand/hero.jpg",
      event.isSample ? 1 : 0,
    );
    return db.prepare(`SELECT id, slug, title FROM events WHERE slug = ?`).get(event.slug);
  });
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 3600000).toISOString();
}

async function signup(base, name, email) {
  const jar = new Jar(base);
  const response = await jar.fetch("/api/auth/signup", json({ name, email, password: "wide-open-1" }));
  assert.equal(response.status, 200, await response.clone().text());
  return jar;
}

async function rsvp(jar, eventId, status) {
  const response = await jar.fetch("/api/rsvp", json({ eventId, status }));
  assert.equal(response.status, 200, await response.clone().text());
}

function startMockResend() {
  const received = [];
  const server = http.createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString("utf8");
    received.push({
      authorization: request.headers.authorization,
      body: body ? JSON.parse(body) : null,
    });
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ id: `email_${received.length}` }));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolve({
        received,
        url: `http://127.0.0.1:${port}/emails`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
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
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      // already gone
    }
    child.stdout.destroy();
    child.stderr.destroy();
  };
  try {
    await waitFor(`${base}/api/health`, "app");
  } catch (error) {
    await stop();
    throw new Error(`${error.message}\n${output}`);
  }
  return { base, stop };
}

function extractLink(html, pattern) {
  const match = html.match(pattern);
  assert.ok(match, `missing link ${pattern}`);
  return match[1].replace(/&amp;/g, "&");
}

async function runUnconfigured() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-reminders-off-"));
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    CRON_SECRET: "cron-test-secret",
    APP_BASE_URL: "http://reminders.test",
    RESEND_API_KEY: "",
    ADMIN_EMAILS: "overtakeindustry@gmail.com",
  });
  try {
    const columns = withDb(dataDir, (db) => ({
      users: db.prepare(`PRAGMA table_info(users)`).all().map((column) => column.name),
      rsvps: db.prepare(`PRAGMA table_info(rsvps)`).all().map((column) => column.name),
    }));
    assert.ok(columns.users.includes("event_reminders_opt_out"));
    assert.ok(columns.rsvps.includes("reminder_sent_at"));

    const stamp = Date.now();
    const driver = await signup(app.base, "Due Driver", `due${stamp}@overtake.test`);
    const dueEvent = insertEvent(dataDir, {
      slug: `due-meet-${stamp}`,
      title: "Due Night Meet",
      startsAt: hoursFromNow(24),
    });
    await rsvp(driver, dueEvent.id, "interested");

    const unauthorized = await fetch(`${app.base}/api/cron/event-reminders`, { method: "POST" });
    assert.equal(unauthorized.status, 401);

    const dry = await fetch(`${app.base}/api/cron/event-reminders?dryRun=1`, {
      method: "POST",
      headers: { Authorization: "Bearer cron-test-secret" },
    });
    assert.equal(dry.status, 200, await dry.clone().text());
    const dryBody = await dry.json();
    assert.equal(dryBody.configured, false);
    assert.equal(dryBody.dryRun, true);
    assert.equal(dryBody.due, 1);
    assert.equal(dryBody.sent, 0);

    const live = await fetch(`${app.base}/api/cron/event-reminders`, {
      method: "POST",
      headers: { Authorization: "Bearer cron-test-secret" },
    });
    assert.equal(live.status, 200, await live.clone().text());
    const liveBody = await live.json();
    assert.equal(liveBody.configured, false);
    assert.equal(liveBody.sent, 0);
    assert.equal(liveBody.failed, 0);
    const sentAt = withDb(dataDir, (db) => db.prepare(`SELECT reminder_sent_at FROM rsvps WHERE event_id = ?`).get(dueEvent.id));
    assert.equal(sentAt.reminder_sent_at, null);

    const admin = await signup(app.base, "OTI Admin", "overtakeindustry@gmail.com");
    const adminPage = await admin.fetch("/admin");
    assert.equal(adminPage.status, 200);
    const adminHtml = await adminPage.text();
    assert.match(adminHtml, /Event reminders/);
    assert.match(adminHtml, /Not configured|Loading reminder status/);

    const status = await admin.fetch("/api/admin/event-reminders");
    assert.equal(status.status, 200);
    const statusBody = await status.json();
    assert.equal(statusBody.configured, false);
    assert.equal(statusBody.due, 1);
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function runConfigured() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-reminders-on-"));
  const mock = await startMockResend();
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    CRON_SECRET: "cron-test-secret",
    APP_BASE_URL: "",
    RESEND_API_KEY: "re_test_key",
    RESEND_API_URL: mock.url,
    EMAIL_FROM: "Overtake Industries <reminders@overtake.test>",
    ADMIN_EMAILS: "overtakeindustry@gmail.com",
  });
  const cron = (query = "") =>
    fetch(`${app.base}/api/cron/event-reminders${query}`, {
      method: "POST",
      headers: { Authorization: "Bearer cron-test-secret" },
    });

  try {
    const stamp = Date.now();
    const dueDriver = await signup(app.base, "Due Driver", `due${stamp}@overtake.test`);
    const goingDriver = await signup(app.base, "Going Driver", `going${stamp}@overtake.test`);
    const laterDriver = await signup(app.base, "Later Driver", `later${stamp}@overtake.test`);
    const pastDriver = await signup(app.base, "Past Driver", `past${stamp}@overtake.test`);
    const sampleDriver = await signup(app.base, "Sample Driver", `sample${stamp}@overtake.test`);

    const dueEvent = insertEvent(dataDir, {
      slug: `due-meet-${stamp}`,
      title: "Due Night Meet",
      startsAt: hoursFromNow(30),
    });
    const laterEvent = insertEvent(dataDir, {
      slug: `later-meet-${stamp}`,
      title: "Later Meet",
      startsAt: hoursFromNow(80),
    });
    const pastEvent = insertEvent(dataDir, {
      slug: `past-meet-${stamp}`,
      title: "Past Meet",
      startsAt: hoursFromNow(-2),
    });
    const sampleEvent = insertEvent(dataDir, {
      slug: `sample-meet-${stamp}`,
      title: "Sample Meet",
      startsAt: hoursFromNow(20),
      isSample: true,
    });

    await rsvp(dueDriver, dueEvent.id, "interested");
    await rsvp(goingDriver, dueEvent.id, "going");
    await rsvp(laterDriver, laterEvent.id, "interested");
    await rsvp(pastDriver, pastEvent.id, "interested");
    const sampleRsvp = await sampleDriver.fetch("/api/rsvp", json({ eventId: sampleEvent.id, status: "interested" }));
    assert.equal(sampleRsvp.status, 404);
    withDb(dataDir, (db) => {
      const user = db.prepare(`SELECT id FROM users WHERE email = ?`).get(`sample${stamp}@overtake.test`);
      db.prepare(`INSERT INTO rsvps (user_id, event_id, status, created_at) VALUES (?, ?, 'interested', ?)`).run(
        user.id,
        sampleEvent.id,
        new Date().toISOString(),
      );
    });

    const dry = await cron("?dryRun=1");
    const dryBody = await dry.json();
    assert.equal(dry.status, 200, JSON.stringify(dryBody));
    assert.equal(dryBody.configured, true);
    assert.equal(dryBody.due, 1);
    assert.equal(dryBody.sent, 0);
    assert.equal(mock.received.length, 0);

    const first = await cron();
    const firstBody = await first.json();
    assert.equal(first.status, 200, JSON.stringify(firstBody));
    assert.equal(firstBody.sent, 1);
    assert.equal(firstBody.failed, 0);
    assert.equal(mock.received.length, 1);
    assert.equal(mock.received[0].authorization, "Bearer re_test_key");
    assert.equal(mock.received[0].body.to[0], `due${stamp}@overtake.test`);
    assert.match(mock.received[0].body.subject, /Due Night Meet/);
    assert.match(mock.received[0].body.html, /#4169E1/);
    assert.match(mock.received[0].body.html, /Still pulling up/);
    assert.match(mock.received[0].body.text, /Victorville/);
    const goingUrl = extractLink(mock.received[0].body.html, /href="([^"]*\/event-reminders\/confirm\?token=[^"]+)"/);
    const unsubscribeUrl = extractLink(mock.received[0].body.html, /href="([^"]*\/event-reminders\/unsubscribe\?token=[^"]+)"/);
    assert.match(goingUrl, new RegExp(`^${app.base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));

    const reminded = withDb(dataDir, (db) => db.prepare(`SELECT reminder_sent_at, status FROM rsvps WHERE event_id = ? AND status = 'interested'`).get(dueEvent.id));
    assert.ok(reminded.reminder_sent_at);

    const second = await cron();
    const secondBody = await second.json();
    assert.equal(secondBody.sent, 0);
    assert.equal(secondBody.due, 0);
    assert.equal(mock.received.length, 1);

    const confirm = await fetch(goingUrl);
    assert.equal(confirm.status, 200);
    assert.match(await confirm.text(), /marked Going|already marked Going/);
    const afterConfirm = withDb(dataDir, (db) =>
      db.prepare(`SELECT status FROM rsvps r JOIN users u ON u.id = r.user_id WHERE u.email = ? AND r.event_id = ?`).get(`due${stamp}@overtake.test`, dueEvent.id),
    );
    assert.equal(afterConfirm.status, "going");

    const unsubDriver = await signup(app.base, "Unsub Driver", `unsub${stamp}@overtake.test`);
    const unsubEvent = insertEvent(dataDir, {
      slug: `unsub-meet-${stamp}`,
      title: "Unsub Meet",
      startsAt: hoursFromNow(18),
    });
    await rsvp(unsubDriver, unsubEvent.id, "interested");
    const unsubSend = await cron();
    const unsubSendBody = await unsubSend.json();
    assert.equal(unsubSendBody.sent, 1);
    const unsubMail = mock.received.at(-1);
    const unsubLink = extractLink(unsubMail.body.html, /href="([^"]*\/event-reminders\/unsubscribe\?token=[^"]+)"/);
    const unsubPage = await fetch(unsubLink);
    assert.equal(unsubPage.status, 200);
    assert.match(await unsubPage.text(), /unsubscribed from event reminders/);
    const opted = withDb(dataDir, (db) => db.prepare(`SELECT event_reminders_opt_out FROM users WHERE email = ?`).get(`unsub${stamp}@overtake.test`));
    assert.equal(Number(opted.event_reminders_opt_out), 1);

    const anotherEvent = insertEvent(dataDir, {
      slug: `after-unsub-${stamp}`,
      title: "After Unsub Meet",
      startsAt: hoursFromNow(12),
    });
    await rsvp(unsubDriver, anotherEvent.id, "interested");
    const afterUnsub = await cron("?dryRun=1");
    const afterUnsubBody = await afterUnsub.json();
    assert.equal(afterUnsubBody.due, 0);

    const badUnsub = await fetch(`${app.base}/event-reminders/unsubscribe?token=not-a-real-token`);
    assert.equal(badUnsub.status, 200);
    assert.match(await badUnsub.text(), /invalid or expired/);

    const admin = await signup(app.base, "OTI Admin", "overtakeindustry@gmail.com");
    const preview = await admin.fetch("/api/admin/event-reminders", json({ dryRun: true }));
    assert.equal(preview.status, 200);
    const previewBody = await preview.json();
    assert.equal(previewBody.configured, true);
    assert.equal(previewBody.dryRun, true);
  } finally {
    await app.stop();
    await mock.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function runMigration() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-reminders-migrate-"));
  const db = new Database(dbPath(dataDir));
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
    INSERT INTO rsvps (user_id, event_id, status, created_at) VALUES (1, 1, 'interested', '2026-01-02T00:00:00.000Z');
  `);
  db.close();

  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    CRON_SECRET: "cron-test-secret",
    RESEND_API_KEY: "",
  });
  try {
    const snapshot = withDb(dataDir, (store) => ({
      user: store.prepare(`SELECT name, email, event_reminders_opt_out FROM users WHERE email = ?`).get("keep@overtake.test"),
      rsvp: store.prepare(`SELECT status, reminder_sent_at FROM rsvps WHERE user_id = 1 AND event_id = 1`).get(),
    }));
    assert.equal(snapshot.user.name, "Keep Me");
    assert.equal(Number(snapshot.user.event_reminders_opt_out), 0);
    assert.equal(snapshot.rsvp.status, "interested");
    assert.equal(snapshot.rsvp.reminder_sent_at, null);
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
  await runUnconfigured();
  await runConfigured();
  console.log("event reminders ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
