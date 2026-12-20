import assert from "node:assert/strict";
import Database from "better-sqlite3";

const base = process.env.BASE || "http://127.0.0.1:3000";

class Jar {
  constructor() {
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
  async fetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (this.cookies.size) headers.set("cookie", this.header());
    const response = await fetch(base + path, { ...options, headers, redirect: "manual" });
    this.store(response);
    return response;
  }
}

function json(body) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function variantId(slug, preference) {
  const db = new Database("data/oti.db", { readonly: true });
  const rows = db
    .prepare(
      `SELECT v.id, v.size, v.color, v.price_cents FROM variants v
       JOIN products p ON p.id = v.product_id WHERE p.slug = ? ORDER BY v.id`,
    )
    .all(slug);
  db.close();
  assert.ok(rows.length > 0, `missing variants for ${slug}`);
  if (!preference) return rows[0];
  return rows.find((row) => row.size === preference.size && row.color === (preference.color ?? null)) ?? rows[0];
}

function sampleEvent() {
  const db = new Database("data/oti.db", { readonly: true });
  const row = db.prepare("SELECT id, slug, title FROM events WHERE is_sample = 1 ORDER BY starts_at ASC").get();
  db.close();
  assert.ok(row, "missing a sample event");
  return row;
}

function sampleEvents() {
  const db = new Database("data/oti.db", { readonly: true });
  const rows = db.prepare("SELECT id, slug, title FROM events WHERE is_sample = 1 ORDER BY starts_at ASC").all();
  db.close();
  assert.ok(rows.length >= 2, "need at least two sample events");
  return rows;
}

function adminEmail() {
  const fromEnv = process.env.SMOKE_ADMIN_EMAIL || process.env.ADMIN_EMAILS?.split(",")[0];
  return (fromEnv || "overtakeindustry@gmail.com").trim().toLowerCase();
}

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      // server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("server did not start");
}

async function main() {
  await waitForServer();
  const stamp = Date.now();
  const email = `driver${stamp}@overtake.test`;

  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /Fuel the movement/);
  assert.match(homeHtml, /OTI Blackline Tee/);
  assert.match(homeHtml, /Sample listing|Next event|Featured event/);

  const shop = await fetch(`${base}/shop?category=headwear`);
  const shopHtml = await shop.text();
  assert.match(shopHtml, /OTI Precision Drive Cap/);
  assert.doesNotMatch(shopHtml, /OTI Blackline Tee/);

  const product = await fetch(`${base}/shop/oti-blackline-tee`);
  assert.equal(product.status, 200);
  assert.match(await product.text(), /Add to bag/);

  const events = await fetch(`${base}/events`);
  const eventsHtml = await events.text();
  assert.match(eventsHtml, /Sample listing/);
  assert.match(eventsHtml, /not real Overtake Industries events/);

  const guest = new Jar();
  const blackline = variantId("oti-blackline-tee", { size: "M" });
  const added = await guest.fetch("/api/cart", json({ variantId: blackline.id, qty: 1 }));
  assert.equal(added.status, 200, await added.clone().text());
  const addedBody = await added.json();
  assert.equal(addedBody.count, 1);
  assert.equal(addedBody.items[0].name, "OTI Blackline Tee");
  assert.ok(guest.cookies.has("oti_guest"), "guest cookie set");

  const persisted = await guest.fetch("/api/cart");
  const persistedBody = await persisted.json();
  assert.equal(persistedBody.count, 1, "guest bag survives a new request");

  const cartPage = await guest.fetch("/cart");
  assert.match(await cartPage.text(), /OTI Blackline Tee/);

  const signup = await guest.fetch("/api/auth/signup", json({ name: "Test Driver", email, password: "wide-open-1" }));
  assert.equal(signup.status, 200, await signup.clone().text());
  assert.ok(guest.cookies.has("oti_session"));
  const afterSignup = await guest.fetch("/api/cart");
  const afterSignupBody = await afterSignup.json();
  assert.equal(afterSignupBody.count, 1, "bag merges onto the new account");

  const account = await guest.fetch("/account");
  assert.equal(account.status, 200);
  assert.match(await account.text(), /Test Driver/);

  const meet = sampleEvent();
  const rsvp = await guest.fetch("/api/rsvp", json({ eventId: meet.id, status: "interested" }));
  assert.equal(rsvp.status, 200, await rsvp.clone().text());
  const accountAfter = await guest.fetch("/account");
  const accountAfterHtml = await accountAfter.text();
  assert.match(accountAfterHtml, new RegExp(meet.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(accountAfterHtml, /Interested/);

  const loggedOutRsvp = await fetch(`${base}/api/rsvp`, json({ eventId: meet.id, status: "going" }));
  assert.equal(loggedOutRsvp.status, 401);

  const checkout = await guest.fetch(
    "/api/checkout",
    json({
      name: "Test Driver",
      email,
      phone: "",
      line1: "1 Sample Street",
      city: "Victorville",
      state: "CA",
      zip: "92392",
    }),
  );
  assert.equal(checkout.status, 200, await checkout.clone().text());
  const order = await checkout.json();
  assert.match(order.publicId, /^OTI-/);
  assert.equal(order.redirectUrl, null);

  const emptyBag = await guest.fetch("/api/cart");
  assert.equal((await emptyBag.json()).count, 0);

  const confirmation = await guest.fetch(`/orders/${order.publicId}`);
  const confirmationHtml = await confirmation.text();
  assert.match(confirmationHtml, /No card was charged/);
  assert.match(confirmationHtml, /Order request saved/);
  assert.match(confirmationHtml, /overtakeindustries\.store/);
  assert.match(confirmationHtml, /OTI Blackline Tee/);
  assert.match(confirmationHtml, new RegExp(order.publicId));

  const history = await guest.fetch("/account");
  assert.match(await history.text(), new RegExp(order.publicId));

  const logout = await guest.fetch("/api/auth/logout", { method: "POST" });
  assert.equal(logout.status, 200);
  const locked = await guest.fetch("/account");
  assert.equal(locked.status, 307);

  const relogin = await guest.fetch("/api/auth/login", json({ email, password: "wide-open-1" }));
  assert.equal(relogin.status, 200);
  const historyAgain = await guest.fetch("/account");
  assert.match(await historyAgain.text(), new RegExp(order.publicId));

  const badLogin = await guest.fetch("/api/auth/login", json({ email, password: "wrong-password" }));
  assert.equal(badLogin.status, 401);

  const loginHtml = await (await fetch(`${base}/login`)).text();
  assert.doesNotMatch(loginHtml, /shopper@overtake\.test/);
  assert.doesNotMatch(loginHtml, /overtake-demo/);
  assert.doesNotMatch(loginHtml, /Sample shopper/);
  assert.doesNotMatch(loginHtml, /Fill sample login/);

  const retired = new Jar();
  const retiredLogin = await retired.fetch("/api/auth/login", json({ email: "shopper@overtake.test", password: "overtake-demo" }));
  assert.equal(retiredLogin.status, 401);

  const checkoutPage = await guest.fetch("/checkout");
  const checkoutHtml = await checkoutPage.text();
  assert.match(checkoutHtml, /order request/i);
  assert.match(checkoutHtml, /overtakeindustries\.store/);

  const [meetWithRsvp, emptyMeet] = sampleEvents();
  const attendeesPath = `/api/admin/events/${meetWithRsvp.id}/attendees`;

  const anonymousAttendees = await fetch(`${base}${attendeesPath}`);
  assert.equal(anonymousAttendees.status, 401);
  const anonymousAttendeesBody = await anonymousAttendees.json();
  assert.equal(anonymousAttendeesBody.attendees, undefined);
  assert.doesNotMatch(JSON.stringify(anonymousAttendeesBody), new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const shopperAttendees = await guest.fetch(attendeesPath);
  assert.equal(shopperAttendees.status, 403);
  const shopperAttendeesBody = await shopperAttendees.json();
  assert.equal(shopperAttendeesBody.attendees, undefined);

  const shopperAdmin = await guest.fetch("/admin");
  assert.equal(shopperAdmin.status, 403);

  const publicEvents = await fetch(`${base}/events`);
  const publicEventsHtml = await publicEvents.text();
  assert.doesNotMatch(publicEventsHtml, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(publicEventsHtml, /Test Driver/);

  const publicEvent = await fetch(`${base}/events/${meetWithRsvp.slug}`);
  const publicEventHtml = await publicEvent.text();
  assert.doesNotMatch(publicEventHtml, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const admin = new Jar();
  const adminLoginEmail = adminEmail();
  const adminPassword = "admin-smoke-1";
  const adminSignup = await admin.fetch("/api/auth/signup", json({ name: "OTI Admin", email: adminLoginEmail, password: adminPassword }));
  if (adminSignup.status === 409) {
    const adminLogin = await admin.fetch("/api/auth/login", json({ email: adminLoginEmail, password: adminPassword }));
    assert.equal(adminLogin.status, 200, await adminLogin.clone().text());
  } else {
    assert.equal(adminSignup.status, 200, await adminSignup.clone().text());
  }

  const adminPage = await admin.fetch("/admin");
  assert.equal(adminPage.status, 200);
  const adminHtml = await adminPage.text();
  assert.match(adminHtml, /Events manager/);
  assert.match(adminHtml, /Attendees/);
  assert.doesNotMatch(adminHtml, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const interestedList = await admin.fetch(attendeesPath);
  assert.equal(interestedList.status, 200, await interestedList.clone().text());
  const interestedBody = await interestedList.json();
  assert.equal(interestedBody.attendees.length, 1);
  assert.equal(interestedBody.attendees[0].name, "Test Driver");
  assert.equal(interestedBody.attendees[0].email, email);
  assert.equal(interestedBody.attendees[0].status, "interested");
  assert.ok(interestedBody.attendees[0].rsvpedAt, "RSVP timestamp is present");
  assert.ok(!Number.isNaN(new Date(interestedBody.attendees[0].rsvpedAt).getTime()), "RSVP timestamp parses");

  const goingGuest = new Jar();
  const goingEmail = `going${stamp}@overtake.test`;
  const goingSignup = await goingGuest.fetch("/api/auth/signup", json({ name: "Going Driver", email: goingEmail, password: "wide-open-1" }));
  assert.equal(goingSignup.status, 200, await goingSignup.clone().text());
  const goingRsvp = await goingGuest.fetch("/api/rsvp", json({ eventId: meetWithRsvp.id, status: "going" }));
  assert.equal(goingRsvp.status, 200, await goingRsvp.clone().text());

  const mixedList = await admin.fetch(attendeesPath);
  assert.equal(mixedList.status, 200, await mixedList.clone().text());
  const mixedBody = await mixedList.json();
  assert.equal(mixedBody.attendees.length, 2);
  assert.equal(mixedBody.attendees[0].status, "going");
  assert.equal(mixedBody.attendees[0].name, "Going Driver");
  assert.equal(mixedBody.attendees[0].email, goingEmail);
  assert.equal(mixedBody.attendees[1].status, "interested");
  assert.equal(mixedBody.attendees[1].email, email);

  const emptyList = await admin.fetch(`/api/admin/events/${emptyMeet.id}/attendees`);
  assert.equal(emptyList.status, 200, await emptyList.clone().text());
  const emptyBody = await emptyList.json();
  assert.deepEqual(emptyBody.attendees, []);

  const missingList = await admin.fetch("/api/admin/events/999999/attendees");
  assert.equal(missingList.status, 404);

  const adminEvents = await admin.fetch("/api/admin/events");
  assert.equal(adminEvents.status, 200);
  const adminEventsBody = await adminEvents.json();
  assert.doesNotMatch(JSON.stringify(adminEventsBody), new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(JSON.stringify(adminEventsBody), /Going Driver/);

  console.log("smoke ok", { email, order: order.publicId, price: blackline.price_cents });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
