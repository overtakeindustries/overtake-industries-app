import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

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

async function signup(base, name, email) {
  const jar = new Jar(base);
  const response = await jar.fetch("/api/auth/signup", json({ name, email, password: "wide-open-1" }));
  assert.equal(response.status, 200, await response.clone().text());
  return jar;
}

const validApplication = {
  name: "Lot Driver",
  email: "lot-driver@overtake.test",
  phone: "7605550100",
  tier: "ambassador",
  instagram: "@lotdriver",
  tiktok: "",
  youtube: "",
  location: "Victorville, CA",
  details: "Daily-driven Challenger with a clean street setup.",
  pitch: "I pull up to local meets and can share OTI gear with the crew I already run with.",
  conductAgreed: true,
};

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-sponsorships-"));
const app = await startApp({
  OTI_DATA_DIR: dataDir,
  RESEND_API_KEY: "",
  ADMIN_EMAILS: "overtakeindustry@gmail.com",
});

try {
  const page = await fetch(`${app.base}/sponsorships`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Sponsorships &amp; Ambassadors|Sponsorships & Ambassadors/);
  assert.match(html, /Brand Ambassador/);
  assert.match(html, /Product Sponsorship/);
  assert.match(html, /Event \/ Business Sponsor/);
  assert.match(html, /10–15% follower discount code|10-15% follower discount code/);
  assert.doesNotMatch(html, /10,000 followers|trusted by|partnered with/i);

  const home = await fetch(`${app.base}/`);
  assert.match(await home.text(), /\/sponsorships/);

  const sitemap = await fetch(`${app.base}/sitemap.xml`);
  assert.match(await sitemap.text(), /\/sponsorships/);

  const missing = await fetch(`${app.base}/api/sponsorships`, json({ name: "A", email: "nope", tier: "vip" }));
  assert.equal(missing.status, 400);

  const noConduct = await fetch(`${app.base}/api/sponsorships`, json({ ...validApplication, conductAgreed: false }));
  assert.equal(noConduct.status, 400);

  const honeypot = await fetch(`${app.base}/api/sponsorships`, json({ ...validApplication, email: "bot@overtake.test", company: "spam co" }));
  assert.equal(honeypot.status, 200);

  const created = await fetch(`${app.base}/api/sponsorships`, json(validApplication));
  assert.equal(created.status, 200, await created.clone().text());
  const createdBody = await created.json();
  assert.equal(createdBody.ok, true);
  assert.match(createdBody.message, /saved/i);

  const duplicate = await fetch(`${app.base}/api/sponsorships`, json(validApplication));
  assert.equal(duplicate.status, 429);

  const anonymous = await fetch(`${app.base}/api/admin/sponsorships`);
  assert.equal(anonymous.status, 401);

  const member = await signup(app.base, "Night Driver", "member-sponsor@overtake.test");
  const memberList = await member.fetch("/api/admin/sponsorships");
  assert.equal(memberList.status, 403);

  const admin = await signup(app.base, "OTI Admin", "overtakeindustry@gmail.com");
  const listed = await admin.fetch("/api/admin/sponsorships");
  assert.equal(listed.status, 200, await listed.clone().text());
  const listedBody = await listed.json();
  assert.equal(listedBody.applications.length, 1);
  assert.equal(listedBody.applications[0].email, "lot-driver@overtake.test");
  assert.equal(listedBody.applications[0].tier, "ambassador");
  assert.equal(listedBody.applications[0].instagram, "lotdriver");
  assert.equal(listedBody.applications[0].status, "pending");
  assert.equal(listedBody.applications[0].conductAgreed, true);

  const updated = await admin.fetch(
    `/api/admin/sponsorships/${listedBody.applications[0].id}`,
    json({ status: "reviewing", adminNotes: "Check meet photos before the 90-day review." }, "PATCH"),
  );
  assert.equal(updated.status, 200, await updated.clone().text());
  const updatedBody = await updated.json();
  assert.equal(updatedBody.applications[0].status, "reviewing");
  assert.equal(updatedBody.applications[0].adminNotes, "Check meet photos before the 90-day review.");

  const overview = await admin.fetch("/api/admin/overview");
  assert.equal(overview.status, 200);
  const overviewBody = await overview.json();
  assert.equal(overviewBody.overview.sponsorshipApplications, 1);

  console.log("sponsorships tests passed");
} finally {
  await app.stop();
}
