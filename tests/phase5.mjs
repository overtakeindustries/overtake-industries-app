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

async function makePublic(jar, displayName, username) {
  const response = await jar.fetch(
    "/api/account/profile",
    json({ displayName, username, bio: "High desert nights.", profilePublic: true }, "PUT"),
  );
  assert.equal(response.status, 200, await response.clone().text());
}

async function runMigration() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase5-migrate-"));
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
  db.close();
  const app = await startApp({ OTI_DATA_DIR: dataDir, ADMIN_EMAILS: "overtakeindustry@gmail.com" });
  try {
    const store = new Database(path.join(dataDir, "oti.db"));
    const tables = store.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((row) => row.name);
    for (const name of ["lounge_posts", "lounge_replies", "community_comments", "dm_threads", "dm_messages", "dm_blocks", "community_reports", "nsfw_filter_events"]) {
      assert.ok(tables.includes(name), `missing ${name}`);
    }
    const columns = store.prepare(`PRAGMA table_info(users)`).all().map((row) => row.name);
    assert.ok(columns.includes("accepts_dms"));
    assert.ok(columns.includes("community_muted"));
    store.close();
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function runFlows() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase5-"));
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    ADMIN_EMAILS: "overtakeindustry@gmail.com",
  });
  try {
    const community = await fetch(`${app.base}/community`);
    assert.equal(community.status, 200);
    const communityHtml = await community.text();
    assert.match(communityHtml, /Community Lounge/);
    assert.match(communityHtml, /The Lounge is open/);
    assert.match(communityHtml, /Sign in or join the OTI community/);
    assert.match(communityHtml, /href="\/signup"/);

    const guestPost = await fetch(`${app.base}/api/lounge`, json({ body: "Should not publish" }));
    assert.equal(guestPost.status, 401);

    const driver = await signup(app.base, "Night Driver", "night-driver-p5@overtake.test");
    const crew = await signup(app.base, "Lot Crew", "lot-crew-p5@overtake.test");
    await makePublic(driver, "Night Driver", "night_driver");
    await makePublic(crew, "Lot Crew", "lot_crew");

    const posted = await driver.fetch("/api/lounge", json({ body: "Who is rolling to the next meet?", image: PNG }));
    assert.equal(posted.status, 200, await posted.clone().text());
    const postedBody = await posted.json();
    const postId = postedBody.post.id;
    assert.equal(postedBody.post.body, "Who is rolling to the next meet?");
    assert.ok(postedBody.post.imageId);
    const loungePhoto = await fetch(`${app.base}/api/images/${postedBody.post.imageId}`);
    assert.equal(loungePhoto.status, 200);

    const xss = await driver.fetch("/api/lounge", json({ body: "<script>alert(1)</script> lot lights" }));
    assert.equal(xss.status, 200);
    const loungePage = await fetch(`${app.base}/community`);
    const loungeHtml = await loungePage.text();
    assert.match(loungeHtml, /Who is rolling to the next meet/);
    assert.match(loungeHtml, /lot lights/);
    assert.doesNotMatch(loungeHtml, /<script>alert\(1\)<\/script>/);

    const replied = await crew.fetch(`/api/lounge/${postId}/replies`, json({ body: "I am in." }));
    assert.equal(replied.status, 200, await replied.clone().text());
    const replyId = (await replied.json()).reply.id;

    const strangerDelete = await crew.fetch(`/api/lounge/${postId}`, { method: "DELETE" });
    assert.equal(strangerDelete.status, 403);

    const garageComment = await crew.fetch("/api/comments", json({ kind: "garage", username: "night_driver", body: "Clean Challenger." }));
    assert.equal(garageComment.status, 200, await garageComment.clone().text());
    const garageCommentId = (await garageComment.json()).comment.id;
    const garagePage = await fetch(`${app.base}/community/night_driver`);
    assert.equal(garagePage.status, 200);
    assert.match(await garagePage.text(), /Clean Challenger/);

    const privateMember = await signup(app.base, "Private Driver", "private-p5@overtake.test");
    const privateSave = await privateMember.fetch(
      "/api/account/profile",
      json({ displayName: "Private Driver", username: "private_driver", bio: "Hidden", profilePublic: false }, "PUT"),
    );
    assert.equal(privateSave.status, 200);
    const privateComments = await fetch(`${app.base}/api/comments?kind=garage&username=private_driver`);
    assert.equal(privateComments.status, 404);
    const leakComment = await crew.fetch("/api/comments", json({ kind: "garage", username: "private_driver", body: "Should stay hidden" }));
    assert.equal(leakComment.status, 404);
    const privatePage = await fetch(`${app.base}/community/private_driver`);
    assert.equal(privatePage.status, 404);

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
    const hiddenSpotlightComments = await fetch(`${app.base}/api/comments?kind=spotlight&spotlightId=${submissionId}`);
    assert.equal(hiddenSpotlightComments.status, 404);
    const approved = await admin.fetch(`/api/admin/spotlight/${submissionId}`, json({ action: "approve", featuredDate: "2026-12-23" }, "PATCH"));
    assert.equal(approved.status, 200, await approved.clone().text());
    const spotlightComment = await crew.fetch("/api/comments", json({ kind: "spotlight", spotlightId: submissionId, body: "That stance is dialed." }));
    assert.equal(spotlightComment.status, 200, await spotlightComment.clone().text());
    const spotlightPage = await fetch(`${app.base}/spotlight`);
    assert.match(await spotlightPage.text(), /That stance is dialed/);

    const dm = await crew.fetch("/api/messages", json({ username: "night_driver", body: "You pulling up Saturday?" }));
    assert.equal(dm.status, 200, await dm.clone().text());
    const threadId = (await dm.json()).threadId;
    const unread = await driver.fetch("/api/messages/unread");
    assert.equal((await unread.json()).unread, 1);
    const stolen = await privateMember.fetch(`/api/messages/${threadId}`);
    assert.equal(stolen.status, 404);
    const thread = await driver.fetch(`/api/messages/${threadId}`);
    assert.equal(thread.status, 200, await thread.clone().text());
    const threadBody = await thread.json();
    assert.equal(threadBody.messages[0].body, "You pulling up Saturday?");
    const unreadAfter = await driver.fetch("/api/messages/unread");
    assert.equal((await unreadAfter.json()).unread, 0);
    const replyDm = await driver.fetch("/api/messages", json({ threadId, body: "On my way." }));
    assert.equal(replyDm.status, 200, await replyDm.clone().text());

    const blocked = await driver.fetch("/api/account/messaging", json({ username: "lot_crew" }));
    assert.equal(blocked.status, 200, await blocked.clone().text());
    const blockedSend = await crew.fetch("/api/messages", json({ threadId, body: "Still there?" }));
    assert.equal(blockedSend.status, 403);
    const unblocked = await driver.fetch("/api/account/messaging", json({ username: "lot_crew" }, "DELETE"));
    assert.equal(unblocked.status, 200);

    const dmsOff = await driver.fetch("/api/account/messaging", json({ acceptsDms: false }, "PUT"));
    assert.equal(dmsOff.status, 200);
    const third = await signup(app.base, "Aero Tech", "aero-p5@overtake.test");
    await makePublic(third, "Aero Tech", "aero_tech");
    const refused = await third.fetch("/api/messages", json({ username: "night_driver", body: "Got a minute?" }));
    assert.equal(refused.status, 403);
    const dmsOn = await driver.fetch("/api/account/messaging", json({ acceptsDms: true }, "PUT"));
    assert.equal(dmsOn.status, 200);

    const report = await crew.fetch("/api/reports", json({ targetKind: "lounge_post", targetId: postId, reason: "spam", details: "Checking the queue." }));
    assert.equal(report.status, 200, await report.clone().text());
    const shopperMod = await crew.fetch("/api/admin/moderation");
    assert.equal(shopperMod.status, 403);
    const moderation = await admin.fetch("/api/admin/moderation");
    assert.equal(moderation.status, 200, await moderation.clone().text());
    const moderationBody = await moderation.json();
    assert.ok(moderationBody.reports.some((entry) => entry.targetId === postId && entry.status === "open"));
    const reportId = moderationBody.reports.find((entry) => entry.targetId === postId).id;
    const muted = await admin.fetch("/api/admin/moderation", json({ action: "mute", query: "lot_crew" }, "PATCH"));
    assert.equal(muted.status, 200, await muted.clone().text());
    const mutedPost = await crew.fetch("/api/lounge", json({ body: "Muted members cannot post." }));
    assert.equal(mutedPost.status, 403);
    const unmuted = await admin.fetch("/api/admin/moderation", json({ action: "unmute", query: "lot-crew-p5@overtake.test" }, "PATCH"));
    assert.equal(unmuted.status, 200, await unmuted.clone().text());
    const removed = await admin.fetch("/api/admin/moderation", json({ action: "remove_post", id: postId }, "PATCH"));
    assert.equal(removed.status, 200);
    const resolved = await admin.fetch("/api/admin/moderation", json({ action: "resolve_report", id: reportId }, "PATCH"));
    assert.equal(resolved.status, 200);
    const afterRemove = await fetch(`${app.base}/api/lounge`);
    const afterBody = await afterRemove.json();
    assert.equal(afterBody.posts.some((post) => post.id === postId), false);

    const ownDelete = await crew.fetch(`/api/lounge/replies/${replyId}`, { method: "DELETE" });
    assert.equal(ownDelete.status, 404);

    const deleteComment = await crew.fetch(`/api/comments/${garageCommentId}`, { method: "DELETE" });
    assert.equal(deleteComment.status, 200);

    const messagesPage = await driver.fetch("/messages");
    assert.equal(messagesPage.status, 200);
    assert.match(await messagesPage.text(), /Direct Messages/);
    const adminPage = await admin.fetch("/admin");
    assert.equal(adminPage.status, 200);
    assert.match(await adminPage.text(), /Moderation/);
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

await runMigration();
await runFlows();
console.log("phase5 tests passed");
