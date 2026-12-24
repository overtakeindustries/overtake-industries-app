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
const NSFW_ERROR = /NSFW or explicit sexual content is not allowed under the OTI Community Guidelines/;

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

async function makePublic(jar, displayName, username) {
  const response = await jar.fetch(
    "/api/account/profile",
    json({ displayName, username, bio: "High desert nights.", profilePublic: true }, "PUT"),
  );
  assert.equal(response.status, 200, await response.clone().text());
}

async function assertBlocked(response) {
  assert.equal(response.status, 400, await response.clone().text());
  const body = await response.json();
  assert.match(body.error, NSFW_ERROR);
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-nsfw-"));
const app = await startApp({
  OTI_DATA_DIR: dataDir,
  ADMIN_EMAILS: "overtakeindustry@gmail.com",
});

try {
  const store = new Database(path.join(dataDir, "oti.db"));
  const tables = store.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((row) => row.name);
  assert.ok(tables.includes("nsfw_filter_events"), "missing nsfw_filter_events");
  store.close();

  const driver = await signup(app.base, "Night Driver", "night-driver-nsfw@overtake.test");
  const crew = await signup(app.base, "Lot Crew", "lot-crew-nsfw@overtake.test");
  await makePublic(driver, "Night Driver", "night_driver");
  await makePublic(crew, "Lot Crew", "lot_crew");

  const reserved = await driver.fetch(
    "/api/account/profile",
    json({ displayName: "Night Driver", username: "admin", bio: "High desert nights.", profilePublic: true }, "PUT"),
  );
  assert.equal(reserved.status, 400);
  assert.match((await reserved.json()).error, /reserved/i);

  const cleanPost = await driver.fetch(
    "/api/lounge",
    json({ body: "Classic chassis, camshaft, cockpit, transmission, blowoff, stroker, boost, and exhaust notes." }),
  );
  assert.equal(cleanPost.status, 200, await cleanPost.clone().text());
  const postId = (await cleanPost.json()).post.id;

  await assertBlocked(await driver.fetch("/api/lounge", json({ body: "This Lounge post is porn." })));
  await assertBlocked(await driver.fetch("/api/lounge", json({ body: "p.o.r.n dump after the meet" })));
  await assertBlocked(await crew.fetch(`/api/lounge/${postId}/replies`, json({ body: "send nudes" })));
  const cleanReply = await crew.fetch(`/api/lounge/${postId}/replies`, json({ body: "Pass the assessment notes. Hello." }));
  assert.equal(cleanReply.status, 200, await cleanReply.clone().text());

  await assertBlocked(await crew.fetch("/api/comments", json({ kind: "garage", username: "night_driver", body: "onlyfans.com/not-allowed" })));
  const cleanComment = await crew.fetch("/api/comments", json({ kind: "garage", username: "night_driver", body: "Clean Challenger." }));
  assert.equal(cleanComment.status, 200, await cleanComment.clone().text());

  const submitted = await driver.fetch(
    "/api/spotlight",
    json({
      ownerName: "Night Driver",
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
  const admin = await signup(app.base, "OTI Admin", "overtakeindustry@gmail.com");
  const pending = await admin.fetch("/api/admin/spotlight");
  const submissionId = (await pending.json()).submissions[0].id;
  const approved = await admin.fetch(`/api/admin/spotlight/${submissionId}`, json({ action: "approve", featuredDate: "2026-12-23" }, "PATCH"));
  assert.equal(approved.status, 200, await approved.clone().text());
  await assertBlocked(await crew.fetch("/api/comments", json({ kind: "spotlight", spotlightId: submissionId, body: "p0rn in the comments" })));
  const cleanSpotlight = await crew.fetch("/api/comments", json({ kind: "spotlight", spotlightId: submissionId, body: "That stance is dialed." }));
  assert.equal(cleanSpotlight.status, 200, await cleanSpotlight.clone().text());

  await assertBlocked(await crew.fetch("/api/messages", json({ username: "night_driver", body: "Want to have sex after the meet" })));
  const cleanDm = await crew.fetch("/api/messages", json({ username: "night_driver", body: "You pulling up Saturday?" }));
  assert.equal(cleanDm.status, 200, await cleanDm.clone().text());

  await assertBlocked(
    await driver.fetch(
      "/api/account/profile",
      json({ displayName: "Night Driver", username: "night_driver", bio: "Find my nudes on onlyfans", profilePublic: true }, "PUT"),
    ),
  );
  const profileStillClean = await driver.fetch("/api/account/profile");
  assert.equal((await profileStillClean.json()).profile.bio, "High desert nights.");

  const lounge = await fetch(`${app.base}/api/lounge`);
  const loungeBody = await lounge.json();
  assert.equal(loungeBody.posts.some((post) => /porn/i.test(post.body)), false);
  assert.equal(loungeBody.posts.some((post) => post.id === postId), true);

  const moderation = await admin.fetch("/api/admin/moderation");
  assert.equal(moderation.status, 200, await moderation.clone().text());
  const snapshot = await moderation.json();
  assert.ok(Array.isArray(snapshot.nsfwFlags));
  assert.ok(snapshot.nsfwFlags.length >= 5, "expected automatic NSFW flags for blocked attempts");
  assert.ok(snapshot.nsfwFlags.some((flag) => flag.surface === "lounge_post" && flag.status === "open"));
  assert.ok(snapshot.nsfwFlags.some((flag) => flag.surface === "dm"));
  const flagId = snapshot.nsfwFlags.find((flag) => flag.status === "open").id;
  const resolved = await admin.fetch("/api/admin/moderation", json({ action: "resolve_nsfw", id: flagId }, "PATCH"));
  assert.equal(resolved.status, 200, await resolved.clone().text());
} finally {
  await app.stop();
  fs.rmSync(dataDir, { recursive: true, force: true });
}

console.log("nsfw tests passed");
