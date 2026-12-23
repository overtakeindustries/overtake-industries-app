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

function publicEvents() {
  const db = new Database("data/oti.db", { readonly: true });
  const rows = db.prepare("SELECT id, slug, title FROM events WHERE is_sample = 0 ORDER BY starts_at ASC").all();
  db.close();
  return rows;
}

function sampleCount() {
  const db = new Database("data/oti.db", { readonly: true });
  const row = db.prepare("SELECT COUNT(*) AS n FROM events WHERE is_sample = 1 OR slug LIKE 'sample-%'").get();
  db.close();
  return Number(row.n);
}

function subscriberCount() {
  const db = new Database("data/oti.db", { readonly: true });
  const row = db.prepare("SELECT COUNT(*) AS n FROM event_notification_subscribers").get();
  db.close();
  return Number(row.n);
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
  const notifyEmail = `notify${stamp}@overtake.test`;

  assert.equal(sampleCount(), 0, "seeded sample events should be removed from the database");

  const upcomingPublic = publicEvents();
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /Overtake Industries \| Automotive Lifestyle, Streetwear &amp; Events|Overtake Industries \| Automotive Lifestyle, Streetwear & Events/);
  assert.match(homeHtml, /Fuel the movement/);
  assert.match(homeHtml, /Automotive culture\. Exclusive experiences\. Signature streetwear\. Built for those who refuse to blend in\./);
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
  assert.match(homeHtml, /OTI Blackline Tee/);
  assert.match(homeHtml, /Get Event Notifications/);
  assert.match(homeHtml, /BUILT IN THE HIGH DESERT\./);
  assert.match(homeHtml, /Founded on May 1, 2025, in Victorville, California/);
  assert.doesNotMatch(homeHtml, /Sample listing|Sample event|sample events|Placeholder address/i);
  if (upcomingPublic.length === 0) {
    assert.match(homeHtml, /Explore OTI/);
    assert.match(homeHtml, /THE NEXT EXPERIENCE IS LOADING\./);
    assert.match(homeHtml, /Our next event is in the works\. Stay connected for official announcements, exclusive access and upcoming experiences\./);
  } else {
    assert.match(homeHtml, /Upcoming events/);
  }

  const shop = await fetch(`${base}/shop?category=headwear`);
  const shopHtml = await shop.text();
  assert.match(shopHtml, /OTI Precision Drive Cap/);
  assert.doesNotMatch(shopHtml, /OTI Blackline Tee/);

  const product = await fetch(`${base}/shop/oti-blackline-tee`);
  assert.equal(product.status, 200);
  assert.match(await product.text(), /Add to bag/);

  const events = await fetch(`${base}/events`);
  const eventsHtml = await events.text();
  assert.doesNotMatch(eventsHtml, /Sample listing|not real Overtake Industries events|Placeholder address/i);
  if (upcomingPublic.length === 0) {
    assert.match(eventsHtml, /THE NEXT EXPERIENCE IS LOADING\./);
    assert.match(eventsHtml, /Get Event Notifications/);
  }

  const retiredSample = await fetch(`${base}/events/sample-victorville-night-meet`);
  assert.equal(retiredSample.status, 404);

  const sitemap = await fetch(`${base}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  const sitemapXml = await sitemap.text();
  assert.match(sitemapXml, /\/shop/);
  assert.match(sitemapXml, /\/events/);
  assert.match(sitemapXml, /\/contact/);
  assert.match(sitemapXml, /\/faq/);
  const contactPage = await fetch(`${base}/contact`);
  assert.equal(contactPage.status, 200);
  assert.match(await contactPage.text(), /Customer Support/);
  const faqPage = await fetch(`${base}/faq`);
  assert.equal(faqPage.status, 200);
  assert.match(await faqPage.text(), /Frequently Asked Questions/);
  assert.doesNotMatch(sitemapXml, /sample-victorville-night-meet/);

  const robots = await fetch(`${base}/robots.txt`);
  assert.equal(robots.status, 200);
  const robotsTxt = await robots.text();
  assert.match(robotsTxt, /Sitemap:/);
  assert.match(robotsTxt, /Disallow: \/admin/);

  const badNotify = await fetch(`${base}/api/event-notifications`, json({ email: "not-an-email" }));
  assert.equal(badNotify.status, 400);

  const notify = await fetch(`${base}/api/event-notifications`, json({ email: notifyEmail }));
  assert.equal(notify.status, 200, await notify.clone().text());
  const notifyBody = await notify.json();
  assert.equal(notifyBody.alreadySubscribed, false);
  assert.ok(subscriberCount() >= 1);

  const duplicate = await fetch(`${base}/api/event-notifications`, json({ email: notifyEmail.toUpperCase() }));
  assert.equal(duplicate.status, 200, await duplicate.clone().text());
  const duplicateBody = await duplicate.json();
  assert.equal(duplicateBody.alreadySubscribed, true);

  const guest = new Jar();
  const shopifyReady = Boolean(process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN);
  if (shopifyReady) {
    const detail = await fetch(
      `https://${process.env.SHOPIFY_STORE_DOMAIN.replace(/^https?:\/\//, "")}/api/${process.env.SHOPIFY_STOREFRONT_API_VERSION || "2025-01"}/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Storefront-Access-Token": process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN,
        },
        body: JSON.stringify({
          query: `{ product(handle: "oti-blackline-tee") { variants(first: 20) { edges { node { id availableForSale selectedOptions { name value } } } } } }`,
        }),
      },
    );
    const detailBody = await detail.json();
    const variant = detailBody.data.product.variants.edges.map((edge) => edge.node).find((node) => node.availableForSale);
    const added = await guest.fetch("/api/cart", json({ merchandiseId: variant.id, qty: 1 }));
    assert.equal(added.status, 200, await added.clone().text());
    const addedBody = await added.json();
    assert.equal(addedBody.count, 1);
    assert.equal(addedBody.items[0].name, "OTI Blackline Tee");
    const persisted = await guest.fetch("/api/cart");
    assert.equal((await persisted.json()).count, 1, "guest bag survives a new request");
    const cartPage = await guest.fetch("/cart");
    assert.match(await cartPage.text(), /OTI Blackline Tee/);
  } else {
    const added = await guest.fetch("/api/cart", json({ merchandiseId: "gid://shopify/ProductVariant/1", qty: 1 }));
    assert.equal(added.status, 503);
  }
  assert.ok(guest.cookies.has("oti_guest"), "guest cookie set");

  const signup = await guest.fetch("/api/auth/signup", json({ name: "Test Driver", email, password: "wide-open-1" }));
  assert.equal(signup.status, 200, await signup.clone().text());
  assert.ok(guest.cookies.has("oti_session"));

  const signedInHome = await guest.fetch("/");
  assert.equal(signedInHome.status, 200);
  const signedInHomeHtml = await signedInHome.text();
  assert.match(
    signedInHomeHtml,
    /<a[^>]*href="\/community"[^>]*data-hero-cta="community"[^>]*>EXPLORE THE COMMUNITY<\/a>|<a[^>]*data-hero-cta="community"[^>]*href="\/community"[^>]*>EXPLORE THE COMMUNITY<\/a>/,
  );
  assert.doesNotMatch(signedInHomeHtml, /JOIN THE OTI COMMUNITY/);

  const account = await guest.fetch("/account");
  assert.equal(account.status, 200);
  const accountHtml = await account.text();
  assert.match(accountHtml, /Test Driver/);
  assert.doesNotMatch(accountHtml, /Sample listings/);

  const loggedOutRsvp = await fetch(`${base}/api/rsvp`, json({ eventId: 1, status: "going" }));
  assert.equal(loggedOutRsvp.status, 401);

  const checkout = await guest.fetch("/api/checkout", { method: "POST" });
  if (shopifyReady) {
    assert.equal(checkout.status, 200, await checkout.clone().text());
    assert.match((await checkout.json()).checkoutUrl, /overtakeindustries\.store/);
  } else {
    assert.equal(checkout.status, 400);
  }

  const checkoutPage = await guest.fetch("/checkout");
  assert.ok([307, 308, 302].includes(checkoutPage.status));

  const logout = await guest.fetch("/api/auth/logout", { method: "POST" });
  assert.equal(logout.status, 200);
  const locked = await guest.fetch("/account");
  assert.equal(locked.status, 307);

  const relogin = await guest.fetch("/api/auth/login", json({ email, password: "wide-open-1" }));
  assert.equal(relogin.status, 200);
  const historyAgain = await guest.fetch("/account");
  assert.match(await historyAgain.text(), /Saved merchandise/);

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

  const shopperAdmin = await guest.fetch("/admin");
  assert.equal(shopperAdmin.status, 403);

  const anonymousSubscribers = await fetch(`${base}/api/admin/event-notifications`);
  assert.equal(anonymousSubscribers.status, 401);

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

  const createdMeet = await admin.fetch(
    "/api/admin/events",
    json({
      title: `Smoke Meet ${stamp}`,
      description: "Official smoke-test listing used only to verify RSVP and attendee tools.",
      locationName: "OTI Lot",
      locationDetail: "Victorville, CA",
      date: "2027-06-12",
      time: "19:00",
      flyer: "/brand/hero.jpg",
      featured: true,
      isSample: false,
    }),
  );
  assert.equal(createdMeet.status, 200, await createdMeet.clone().text());
  const createdMeetBody = await createdMeet.json();
  const meetWithRsvp = createdMeetBody.event;

  const createdEmpty = await admin.fetch(
    "/api/admin/events",
    json({
      title: `Smoke Empty Meet ${stamp}`,
      description: "Second official smoke-test listing with no RSVPs yet.",
      locationName: "OTI Lot",
      locationDetail: "Victorville, CA",
      date: "2027-07-10",
      time: "18:00",
      flyer: "/brand/hero.jpg",
      featured: false,
      isSample: false,
    }),
  );
  assert.equal(createdEmpty.status, 200, await createdEmpty.clone().text());
  const emptyMeet = (await createdEmpty.json()).event;

  const createdSample = await admin.fetch(
    "/api/admin/events",
    json({
      title: `Admin Test Listing ${stamp}`,
      description: "Private admin test listing that must stay off public pages.",
      locationName: "Admin lot",
      locationDetail: "Victorville, CA",
      date: "2027-08-01",
      time: "20:00",
      flyer: "/brand/hero.jpg",
      featured: false,
      isSample: true,
    }),
  );
  assert.equal(createdSample.status, 200, await createdSample.clone().text());
  const sampleEvent = (await createdSample.json()).event;

  const publicAfterPublish = await fetch(`${base}/`);
  const publicAfterHtml = await publicAfterPublish.text();
  assert.match(publicAfterHtml, /Upcoming events/);
  assert.match(publicAfterHtml, new RegExp(meetWithRsvp.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(publicAfterHtml, new RegExp(sampleEvent.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const publicEventsPage = await fetch(`${base}/events`);
  const publicEventsHtml = await publicEventsPage.text();
  assert.match(publicEventsHtml, new RegExp(meetWithRsvp.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(publicEventsHtml, new RegExp(sampleEvent.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const hiddenSample = await fetch(`${base}/events/${sampleEvent.slug}`);
  assert.equal(hiddenSample.status, 404);

  const sampleRsvp = await guest.fetch("/api/rsvp", json({ eventId: sampleEvent.id, status: "interested" }));
  assert.equal(sampleRsvp.status, 404);

  const rsvp = await guest.fetch("/api/rsvp", json({ eventId: meetWithRsvp.id, status: "interested" }));
  assert.equal(rsvp.status, 200, await rsvp.clone().text());
  const accountAfter = await guest.fetch("/account");
  const accountAfterHtml = await accountAfter.text();
  assert.match(accountAfterHtml, new RegExp(meetWithRsvp.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(accountAfterHtml, /Interested/);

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

  const publicEvent = await fetch(`${base}/events/${meetWithRsvp.slug}`);
  const publicEventHtml = await publicEvent.text();
  assert.doesNotMatch(publicEventHtml, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const adminPage = await admin.fetch("/admin");
  assert.equal(adminPage.status, 200);
  const adminHtml = await adminPage.text();
  assert.match(adminHtml, /Events manager/);
  assert.match(adminHtml, /Owner dashboard/);
  assert.match(adminHtml, /Attendees/);
  assert.match(adminHtml, /Subscriber list/);
  assert.match(adminHtml, new RegExp(notifyEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(adminHtml, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const subscribersApi = await admin.fetch("/api/admin/event-notifications");
  assert.equal(subscribersApi.status, 200, await subscribersApi.clone().text());
  const subscribersBody = await subscribersApi.json();
  assert.ok(subscribersBody.count >= 1);
  assert.ok(subscribersBody.subscribers.some((row) => row.email === notifyEmail));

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
  assert.ok(publicEvents().length >= 2);

  console.log("smoke ok", { email });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
