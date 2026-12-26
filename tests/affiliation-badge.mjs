import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

register(
  `data:text/javascript,${encodeURIComponent(`
    export async function resolve(specifier, context, nextResolve) {
      if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[a-zA-Z0-9]+$/.test(specifier)) {
        try {
          return await nextResolve(specifier + ".ts", context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    }
  `)}`,
  pathToFileURL("./"),
);

const {
  AFFILIATION_BADGES,
  affiliationPresentation,
  defaultAffiliationForSponsorshipTier,
  memberAvatarRingClass,
  parseAffiliationBadge,
  profilePayloadHasAffiliationSpoof,
} = await import("../src/lib/affiliation.ts");
const { parseProfile } = await import("../src/lib/validate.ts");

assert.deepEqual([...AFFILIATION_BADGES], ["angel", "ambassador", "sponsored", "partner", "media", "crew", "staff"]);
assert.equal(parseAffiliationBadge(null).ok, true);
assert.equal(parseAffiliationBadge("").badge, null);
assert.equal(parseAffiliationBadge("angel").badge, "angel");
assert.equal(parseAffiliationBadge("FOUNDER").ok, false);
assert.equal(parseAffiliationBadge("vip").ok, false);
assert.equal(affiliationPresentation("angel").title, "Official OTI Angel");
assert.equal(affiliationPresentation("angel").wingsSrc, "/brand/oti-angel-wings-silver.png");
assert.equal(affiliationPresentation("ambassador").title, "Official OTI Community Ambassador");
assert.equal(affiliationPresentation("sponsored").label, "SPONSORED");
assert.equal(affiliationPresentation("partner").ring, "silver");
assert.equal(affiliationPresentation("media").title, "Official OTI Media Team");
assert.equal(affiliationPresentation("crew").title, "Official OTI Car Crew");
assert.equal(affiliationPresentation("staff").title, "Official OTI Event Staff");
assert.equal(memberAvatarRingClass({ isFounder: true, affiliationBadge: "angel" }), "member-avatar-founder");
assert.equal(memberAvatarRingClass({ affiliationBadge: "angel" }), "member-avatar-affiliate-silver");
assert.equal(memberAvatarRingClass({ affiliationBadge: "crew" }), "member-avatar-affiliate");
assert.equal(defaultAffiliationForSponsorshipTier("ambassador"), "ambassador");
assert.equal(defaultAffiliationForSponsorshipTier("product"), "sponsored");
assert.equal(defaultAffiliationForSponsorshipTier("event"), "partner");
assert.equal(profilePayloadHasAffiliationSpoof({ affiliationBadge: "angel" }), true);
assert.equal(profilePayloadHasAffiliationSpoof({ displayName: "Night Driver" }), false);

const parsed = parseProfile({
  displayName: "Night Driver",
  username: "night_driver",
  bio: "",
  profilePublic: true,
  affiliationBadge: "angel",
  affiliation_badge: "partner",
});
assert.equal(parsed.ok, true);
if (parsed.ok) {
  assert.equal("affiliationBadge" in parsed, false);
  assert.equal("affiliation_badge" in parsed, false);
}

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

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-affiliation-"));
const app = await startApp({
  OTI_DATA_DIR: dataDir,
  RESEND_API_KEY: "",
  ADMIN_EMAILS: "overtakeindustry@gmail.com",
});

try {
  const founder = await signup(app.base, "OTI Founder", "overtakeindustry@gmail.com");
  const angel = await signup(app.base, "Sky Angel", "angel@overtake.test");
  const partner = await signup(app.base, "Lot Partner", "partner@overtake.test");

  const founderProfile = await founder.fetch(
    "/api/account/profile",
    json({ displayName: "OTI Founder", username: "founder", bio: "Overtake Industries.", profilePublic: true }, "PUT"),
  );
  assert.equal(founderProfile.status, 200, await founderProfile.clone().text());

  const angelProfile = await angel.fetch(
    "/api/account/profile",
    json(
      {
        displayName: "Sky Angel",
        username: "sky_angel",
        bio: "High desert nights.",
        profilePublic: true,
        affiliationBadge: "staff",
      },
      "PUT",
    ),
  );
  assert.equal(angelProfile.status, 200, await angelProfile.clone().text());
  const angelProfileBody = await angelProfile.json();
  assert.equal(angelProfileBody.profile.affiliationBadge, null);

  const partnerProfile = await partner.fetch(
    "/api/account/profile",
    json({ displayName: "Lot Partner", username: "victor_lot", bio: "Shop partner.", profilePublic: true }, "PUT"),
  );
  assert.equal(partnerProfile.status, 200, await partnerProfile.clone().text());

  const customers = await founder.fetch("/api/admin/customers");
  assert.equal(customers.status, 200, await customers.clone().text());
  const customerBody = await customers.json();
  const angelCustomer = customerBody.customers.find((entry) => entry.email === "angel@overtake.test");
  const partnerCustomer = customerBody.customers.find((entry) => entry.email === "partner@overtake.test");
  const founderCustomer = customerBody.customers.find((entry) => entry.email === "overtakeindustry@gmail.com");
  assert.ok(angelCustomer);
  assert.ok(partnerCustomer);
  assert.equal(founderCustomer.isFounder, true);

  const memberDenied = await angel.fetch(`/api/admin/customers/${angelCustomer.id}`, json({ affiliationBadge: "angel" }, "PATCH"));
  assert.equal(memberDenied.status, 403);

  const founderDenied = await founder.fetch(`/api/admin/customers/${founderCustomer.id}`, json({ affiliationBadge: "angel" }, "PATCH"));
  assert.equal(founderDenied.status, 400);

  const invalid = await founder.fetch(`/api/admin/customers/${angelCustomer.id}`, json({ affiliationBadge: "founder" }, "PATCH"));
  assert.equal(invalid.status, 400);

  const assigned = await founder.fetch(`/api/admin/customers/${angelCustomer.id}`, json({ affiliationBadge: "angel" }, "PATCH"));
  assert.equal(assigned.status, 200, await assigned.clone().text());
  const assignedBody = await assigned.json();
  assert.equal(assignedBody.customers.find((entry) => entry.id === angelCustomer.id).affiliationBadge, "angel");

  const partnerAssigned = await founder.fetch(`/api/admin/customers/${partnerCustomer.id}`, json({ affiliationBadge: "partner" }, "PATCH"));
  assert.equal(partnerAssigned.status, 200, await partnerAssigned.clone().text());

  const publicAngel = await angel.fetch("/api/account/profile");
  assert.equal((await publicAngel.json()).profile.affiliationBadge, "angel");

  const spoofAgain = await angel.fetch(
    "/api/account/profile",
    json({ displayName: "Sky Angel", username: "sky_angel", bio: "High desert nights.", profilePublic: true, affiliationBadge: null }, "PUT"),
  );
  assert.equal(spoofAgain.status, 200, await spoofAgain.clone().text());
  assert.equal((await spoofAgain.json()).profile.affiliationBadge, "angel");

  const lounge = await angel.fetch("/api/lounge", json({ body: "Angel pull-up this weekend." }));
  assert.equal(lounge.status, 200, await lounge.clone().text());
  const loungeBody = await lounge.json();
  assert.equal(loungeBody.post.author.affiliationBadge, "angel");
  assert.equal(loungeBody.post.author.isFounder, false);

  const founderLounge = await founder.fetch("/api/lounge", json({ body: "Founder notes from the shop." }));
  assert.equal(founderLounge.status, 200, await founderLounge.clone().text());
  assert.equal((await founderLounge.json()).post.author.isFounder, true);

  const angelPage = await fetch(`${app.base}/community/sky_angel`);
  assert.equal(angelPage.status, 200);
  const angelHtml = await angelPage.text();
  assert.match(angelHtml, /Official OTI Angel/);
  assert.match(angelHtml, /oti-angel-wings-silver/);
  assert.match(angelHtml, /member-avatar-affiliate-silver/);

  const founderPage = await fetch(`${app.base}/community/founder`);
  const founderHtml = await founderPage.text();
  assert.match(founderHtml, /Founder &amp; CEO of Overtake Industries|Founder & CEO of Overtake Industries/);
  assert.match(founderHtml, /oti-founder-wings-gold/);
  assert.match(founderHtml, /member-avatar-founder/);

  const apply = await fetch(
    `${app.base}/api/sponsorships`,
    json({
      name: "Lot Partner",
      email: "partner@overtake.test",
      phone: "",
      tier: "event",
      instagram: "lotpartner",
      tiktok: "",
      youtube: "",
      location: "Victorville, CA",
      details: "Local shop with a weekend meet crew.",
      pitch: "We can host an OTI partner night and share the brand with our regulars.",
      conductAgreed: true,
    }),
  );
  assert.equal(apply.status, 200, await apply.clone().text());
  const listed = await founder.fetch("/api/admin/sponsorships");
  const listedBody = await listed.json();
  const application = listedBody.applications.find((entry) => entry.email === "partner@overtake.test");
  assert.ok(application);
  assert.equal(application.matchedMember.email, "partner@overtake.test");
  assert.equal(application.defaultAffiliationBadge, "partner");

  const granted = await founder.fetch(
    `/api/admin/sponsorships/${application.id}`,
    json({ status: "approved", adminNotes: "Approved partner.", grantAffiliationBadge: true, affiliationBadge: "partner" }, "PATCH"),
  );
  assert.equal(granted.status, 200, await granted.clone().text());
  const grantedBody = await granted.json();
  const grantedApp = grantedBody.applications.find((entry) => entry.id === application.id);
  assert.equal(grantedApp.status, "approved");
  assert.equal(grantedApp.matchedMember.affiliationBadge, "partner");

  const cleared = await founder.fetch(`/api/admin/customers/${angelCustomer.id}`, json({ affiliationBadge: null }, "PATCH"));
  assert.equal(cleared.status, 200, await cleared.clone().text());
  assert.equal(clearedBodyBadge(await cleared.json(), angelCustomer.id), null);

  console.log("affiliation badge tests passed");
} finally {
  await app.stop();
}

function clearedBodyBadge(body, id) {
  return body.customers.find((entry) => entry.id === id).affiliationBadge;
}
