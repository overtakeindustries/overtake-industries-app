import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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

function json(body, method = "POST") {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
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

async function signup(base, name, email, password = "wide-open-1") {
  const jar = new Jar(base);
  const response = await jar.fetch("/api/auth/signup", json({ name, email, password }));
  assert.equal(response.status, 200, await response.clone().text());
  return jar;
}

async function runMigration() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase4-migrate-"));
  const db = new Database(path.join(dataDir, "oti.db"));
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  db.prepare(`INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)`).run(
    "Kept Driver",
    "kept-phase4@overtake.test",
    "hash",
    new Date().toISOString(),
  );
  db.close();

  const app = await startApp({ OTI_DATA_DIR: dataDir, ADMIN_EMAILS: "overtakeindustry@gmail.com" });
  try {
    const store = new Database(path.join(dataDir, "oti.db"));
    const user = store.prepare(`SELECT name, profile_public, username FROM users WHERE email = ?`).get("kept-phase4@overtake.test");
    assert.equal(user.name, "Kept Driver");
    assert.equal(user.profile_public, 0);
    const tables = store.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((row) => row.name);
    for (const name of ["garage_vehicles", "build_submissions", "media_items", "staff_roles", "feature_flags", "stored_images"]) {
      assert.ok(tables.includes(name), `missing ${name}`);
    }
    const flags = store.prepare(`SELECT enabled FROM feature_flags`).all();
    assert.ok(flags.length >= 10);
    assert.ok(flags.every((row) => row.enabled === 0));
    store.close();
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function runFlows() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase4-"));
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    ADMIN_EMAILS: "overtakeindustry@gmail.com",
  });
  try {
    const home = await fetch(`${app.base}/`);
    const homeHtml = await home.text();
    assert.match(homeHtml, /OTI Build Spotlight/);
    assert.match(homeHtml, /Submit Your Build/);
    assert.doesNotMatch(homeHtml, /googletagmanager|fbevents/);
    assert.match(homeHtml, /Community/);
    assert.match(homeHtml, /Shop OTI gear/);
    assert.match(
      homeHtml,
      /<a[^>]*href="\/signup"[^>]*data-hero-cta="community"[^>]*>JOIN THE OTI COMMUNITY<\/a>|<a[^>]*data-hero-cta="community"[^>]*href="\/signup"[^>]*>JOIN THE OTI COMMUNITY<\/a>/,
    );
    assert.match(
      homeHtml,
      /Create your free OTI account, showcase your ride, connect with the community, and stay up to date with upcoming experiences\./,
    );
    assert.doesNotMatch(homeHtml, /EXPLORE THE COMMUNITY/);

    const community = await fetch(`${app.base}/community`);
    assert.equal(community.status, 200);
    const communityHtml = await community.text();
    assert.match(communityHtml, /Submit Your Build/);
    assert.match(communityHtml, /No public member garages yet/);

    const spotlight = await fetch(`${app.base}/spotlight`);
    assert.equal(spotlight.status, 200);
    assert.match(await spotlight.text(), /Submit Your Build/);

    const media = await fetch(`${app.base}/media`);
    assert.equal(media.status, 200);
    assert.match(await media.text(), /Official photography and video will appear here/);

    const sitemap = await fetch(`${app.base}/sitemap.xml`);
    const sitemapXml = await sitemap.text();
    assert.match(sitemapXml, /\/community/);
    assert.match(sitemapXml, /\/spotlight/);

    const events = await fetch(`${app.base}/events`);
    assert.match(await events.text(), /THE NEXT EXPERIENCE IS LOADING\./);

    const member = await signup(app.base, "Night Driver", "night-driver@overtake.test");
    const signedInHome = await member.fetch("/");
    assert.equal(signedInHome.status, 200);
    const signedInHomeHtml = await signedInHome.text();
    assert.match(
      signedInHomeHtml,
      /<a[^>]*href="\/community"[^>]*data-hero-cta="community"[^>]*>EXPLORE THE COMMUNITY<\/a>|<a[^>]*data-hero-cta="community"[^>]*href="\/community"[^>]*>EXPLORE THE COMMUNITY<\/a>/,
    );
    assert.doesNotMatch(signedInHomeHtml, /JOIN THE OTI COMMUNITY/);
    const profileGet = await member.fetch("/api/account/profile");
    assert.equal(profileGet.status, 200);
    const profileBody = await profileGet.json();
    assert.equal(profileBody.profile.profilePublic, false);

    const publicTooSoon = await member.fetch(
      "/api/account/profile",
      json(
        {
          displayName: "Night Driver",
          username: "",
          bio: "High desert nights.",
          profilePublic: true,
        },
        "PUT",
      ),
    );
    assert.equal(publicTooSoon.status, 400);

    const reservedAdmin = await member.fetch(
      "/api/account/profile",
      json({ displayName: "Night Driver", username: "adm1n", bio: "High desert nights.", profilePublic: false }, "PUT"),
    );
    assert.equal(reservedAdmin.status, 400);
    assert.equal((await reservedAdmin.json()).error, "That username is reserved. Please choose another username.");
    const reservedOwner = await member.fetch(
      "/api/account/profile",
      json({ displayName: "Night Driver", username: "founder", bio: "High desert nights.", profilePublic: false }, "PUT"),
    );
    assert.equal(reservedOwner.status, 400);
    const allowedHandle = await member.fetch(
      "/api/account/profile",
      json({ displayName: "Night Driver", username: "modesto_cars", bio: "High desert nights.", profilePublic: false }, "PUT"),
    );
    assert.equal(allowedHandle.status, 200, await allowedHandle.clone().text());

    const savedProfile = await member.fetch(
      "/api/account/profile",
      json(
        {
          displayName: "Night Driver",
          username: "night_driver",
          bio: "High desert nights.",
          instagram: "nightdriver",
          profilePublic: false,
          avatarDataUrl: PNG,
        },
        "PUT",
      ),
    );
    assert.equal(savedProfile.status, 200, await savedProfile.clone().text());
    const savedProfileBody = await savedProfile.json();
    assert.equal(savedProfileBody.profile.username, "night_driver");
    assert.equal(savedProfileBody.profile.profilePublic, false);
    assert.ok(savedProfileBody.profile.avatarImageId);

    const privatePage = await fetch(`${app.base}/community/night_driver`);
    assert.equal(privatePage.status, 404);

    const garageCreate = await member.fetch(
      "/api/garage",
      json({ year: 2018, make: "Dodge", model: "Challenger", trim: "R/T", horsepower: 375, specs: "5.7 Hemi", modifications: "Intake and exhaust" }),
    );
    assert.equal(garageCreate.status, 200, await garageCreate.clone().text());
    const garageBody = await garageCreate.json();
    const vehicleId = garageBody.vehicle.id;
    const photo = await member.fetch(`/api/garage/${vehicleId}/photos`, json({ image: PNG }));
    assert.equal(photo.status, 200, await photo.clone().text());
    const log = await member.fetch(`/api/garage/${vehicleId}/logs`, json({ title: "Exhaust", body: "Installed a cat-back.", loggedAt: "2026-12-01" }));
    assert.equal(log.status, 200, await log.clone().text());
    const garageList = await member.fetch("/api/garage");
    const garageListBody = await garageList.json();
    assert.equal(garageListBody.vehicles.length, 1);
    assert.equal(garageListBody.vehicles[0].photoIds.length, 1);
    assert.equal(garageListBody.vehicles[0].logs.length, 1);

    const updated = await member.fetch(
      `/api/garage/${vehicleId}`,
      json({ year: 2018, make: "Dodge", model: "Challenger", trim: "Scat Pack", horsepower: 485, specs: "6.4", modifications: "Intake" }, "PUT"),
    );
    assert.equal(updated.status, 200);

    const missingPermission = await member.fetch(
      "/api/spotlight",
      json({
        ownerName: "Night Driver",
        instagram: "nightdriver",
        year: 2018,
        make: "Dodge",
        model: "Challenger",
        horsepower: 485,
        engineMods: "Intake and exhaust",
        suspension: "Coilovers",
        wheelsTires: "20 inch wheels",
        buildStory: "Built in the high desert over two seasons.",
        futurePlans: "More aero",
        photos: [PNG],
        publishingPermission: false,
      }),
    );
    assert.equal(missingPermission.status, 400);

    const submitted = await member.fetch(
      "/api/spotlight",
      json({
        ownerName: "Night Driver",
        instagram: "nightdriver",
        year: 2018,
        make: "Dodge",
        model: "Challenger",
        horsepower: 485,
        engineMods: "Intake and exhaust",
        suspension: "Coilovers",
        wheelsTires: "20 inch wheels",
        buildStory: "Built in the high desert over two seasons.",
        futurePlans: "More aero",
        photos: [PNG],
        publishingPermission: true,
      }),
    );
    assert.equal(submitted.status, 200, await submitted.clone().text());
    const submittedBody = await submitted.json();
    assert.equal(submittedBody.submission.status, "pending");

    const publicSpotlight = await fetch(`${app.base}/api/spotlight`);
    const publicSpotlightBody = await publicSpotlight.json();
    assert.equal(publicSpotlightBody.builds.length, 0);

    const shopperAdmin = await member.fetch("/api/admin/spotlight");
    assert.equal(shopperAdmin.status, 403);

    const admin = await signup(app.base, "OTI Admin", "overtakeindustry@gmail.com");
    const ownerFounder = await admin.fetch(
      "/api/account/profile",
      json({ displayName: "OTI Founder", username: "founder", bio: "Overtake Industries.", profilePublic: true }, "PUT"),
    );
    assert.equal(ownerFounder.status, 200, await ownerFounder.clone().text());
    const founderPage = await fetch(`${app.base}/community/founder`);
    assert.equal(founderPage.status, 200);
    const founderHtml = await founderPage.text();
    assert.match(founderHtml, /OTI Founder/);
    assert.match(founderHtml, /founder/);
    const ownerRoute = await admin.fetch(
      "/api/account/profile",
      json({ displayName: "OTI Founder", username: "login", bio: "Overtake Industries.", profilePublic: true }, "PUT"),
    );
    assert.equal(ownerRoute.status, 400);
    const pending = await admin.fetch("/api/admin/spotlight");
    assert.equal(pending.status, 200);
    const pendingBody = await pending.json();
    assert.equal(pendingBody.submissions.length, 1);
    const submissionId = pendingBody.submissions[0].id;
    const photoId = pendingBody.submissions[0].photoIds[0];
    const hiddenPhoto = await fetch(`${app.base}/api/images/${photoId}`);
    assert.equal(hiddenPhoto.status, 404);

    const approved = await admin.fetch(`/api/admin/spotlight/${submissionId}`, json({ action: "approve", featuredDate: "2026-12-23" }, "PATCH"));
    assert.equal(approved.status, 200, await approved.clone().text());
    const approvedPublic = await fetch(`${app.base}/spotlight`);
    assert.match(await approvedPublic.text(), /Challenger/);
    const visiblePhoto = await fetch(`${app.base}/api/images/${photoId}`);
    assert.equal(visiblePhoto.status, 200);

    const unpublished = await admin.fetch(`/api/admin/spotlight/${submissionId}`, json({ action: "unpublish" }, "PATCH"));
    assert.equal(unpublished.status, 200);
    const afterUnpublish = await fetch(`${app.base}/api/spotlight`);
    assert.equal((await afterUnpublish.json()).builds.length, 0);

    const mediaCreate = await admin.fetch(
      "/api/admin/media",
      json({ kind: "photo", title: "Lot night", caption: "Real photo", image: PNG, published: false }),
    );
    assert.equal(mediaCreate.status, 200, await mediaCreate.clone().text());
    const mediaBody = await mediaCreate.json();
    const mediaId = mediaBody.item.id;
    const unpublishedMedia = await fetch(`${app.base}/media`);
    assert.doesNotMatch(await unpublishedMedia.text(), /Lot night/);
    const publishMedia = await admin.fetch(`/api/admin/media/${mediaId}`, json({ published: true }, "PATCH"));
    assert.equal(publishMedia.status, 200);
    const publishedMedia = await fetch(`${app.base}/media`);
    assert.match(await publishedMedia.text(), /Lot night/);

    const editorUser = await signup(app.base, "Lot Editor", "editor@overtake.test");
    const staffAdd = await admin.fetch("/api/admin/staff", json({ email: "editor@overtake.test", role: "editor" }));
    assert.equal(staffAdd.status, 200, await staffAdd.clone().text());
    const editorSpotlight = await editorUser.fetch("/api/admin/spotlight");
    assert.equal(editorSpotlight.status, 200);
    const editorCustomers = await editorUser.fetch("/api/admin/customers");
    assert.equal(editorCustomers.status, 403);
    const editorStaff = await editorUser.fetch("/api/admin/staff");
    assert.equal(editorStaff.status, 403);

    const settings = await admin.fetch("/api/admin/settings");
    assert.equal(settings.status, 200);
    const settingsBody = await settings.json();
    assert.equal(settingsBody.analytics.gaEnabled, false);
    assert.ok(settingsBody.flags.every((flag) => flag.enabled === false));
    const flagOn = await admin.fetch("/api/admin/settings", json({ flag: { key: "oti_angels", enabled: true } }, "PUT"));
    assert.equal(flagOn.status, 200);
    const flagsAfter = await flagOn.json();
    assert.equal(flagsAfter.flags.find((flag) => flag.key === "oti_angels").enabled, true);
    const homeAfterFlag = await fetch(`${app.base}/`);
    assert.doesNotMatch(await homeAfterFlag.text(), /Brand Ambassadors|Sponsorship Applications|OTI VIP Memberships/);

    const publicProfile = await member.fetch(
      "/api/account/profile",
      json(
        {
          displayName: "Night Driver",
          username: "night_driver",
          bio: "High desert nights.",
          instagram: "nightdriver",
          profilePublic: true,
        },
        "PUT",
      ),
    );
    assert.equal(publicProfile.status, 200, await publicProfile.clone().text());
    const publicMember = await fetch(`${app.base}/community/night_driver`);
    assert.equal(publicMember.status, 200);
    assert.match(await publicMember.text(), /Challenger/);

    const prefs = await member.fetch("/api/account/preferences", json({ notifyEvents: false, notifyProducts: true }, "PUT"));
    assert.equal(prefs.status, 200);

    const badDelete = await member.fetch("/api/account/delete", json({ password: "wrong-password", confirm: "DELETE" }));
    assert.equal(badDelete.status, 401);
    const deleted = await member.fetch("/api/account/delete", json({ password: "wide-open-1", confirm: "DELETE" }));
    assert.equal(deleted.status, 200, await deleted.clone().text());
    const afterDelete = await member.fetch("/api/account/profile");
    assert.equal(afterDelete.status, 401);
    const gone = await fetch(`${app.base}/community/night_driver`);
    assert.equal(gone.status, 404);
    const loginDeleted = await fetch(`${app.base}/api/auth/login`, json({ email: "night-driver@overtake.test", password: "wide-open-1" }));
    assert.equal(loginDeleted.status, 401);

    const extra = await member.fetch(
      "/api/garage",
      json({ make: "Honda", model: "Civic" }),
    );
    assert.equal(extra.status, 401);

    const deletedVehicle = await admin.fetch("/api/garage");
    assert.equal(deletedVehicle.status, 200);
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

await runMigration();
await runFlows();
console.log("phase4 tests passed");
