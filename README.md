# Overtake Industries

Mobile-first shop and events app for Overtake Industries LLC. Shoppers can browse merch, save a bag, check out through Shopify, create an account, RSVP to published events, and sign up for event notifications.

## Run it

```bash
npm install
npm run build
npm start
```

Open http://localhost:3000.

`npm start` listens on `0.0.0.0` and uses the `PORT` environment variable when a host such as Render sets it. On a fresh start the app creates the database tables and seeds the 23 shop products if that table is empty. Sample events are not seeded.

If `DATABASE_URL` is set, the app uses Postgres. If it is not set, the app keeps using SQLite at `data/oti.db`.

## Render

Use a Node web service with:

- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm start`
- Node version: `22.24.0` (`NODE_VERSION` or the repo `.node-version` file)
- Environment: `COOKIE_SECURE=1`

Optional, after you are ready to keep accounts and events across restarts:

- `DATABASE_URL` — Supabase or other Postgres connection string. Use the direct connection or the session pooler. The app creates tables and seeds products on first request.
- `ADMIN_EMAILS` — comma-separated admin emails. Defaults to `overtakeindustry@gmail.com`.
- `RESEND_API_KEY` — Resend API key for 3-day Interested reminder emails. Leave blank to keep sending off.
- `EMAIL_FROM` — From address for those emails. Defaults to `Overtake Industries <overtakeindustry@gmail.com>`.
- `CRON_SECRET` — shared secret for `POST /api/cron/event-reminders`. Also signs the one-click Going and Unsubscribe links.
- `APP_BASE_URL` — public site URL used in reminder links, sitemap, and robots, for example `https://overtake-industries-app.onrender.com`.
- `SHOPIFY_STORE_DOMAIN` — Storefront domain, for example `overtakeindustries.myshopify.com`.
- `SHOPIFY_STOREFRONT_ACCESS_TOKEN` — public Storefront API token. Keep it in the host environment, never in git.
- `SHOPIFY_STOREFRONT_API_VERSION` — optional. Defaults to `2025-01`.

The free Render disk is temporary. Until `DATABASE_URL` is set, accounts, bags, RSVPs, notification emails, and order requests reset when the service restarts. Products seed again automatically.

Admin events: log in with the admin email, open Account, then tap Admin. `/admin` can create, edit, and delete events, shows Going / Interested counts, and can open each event’s attendee list (name, email, RSVP status, and time). Attendee details stay on the admin page and the admin attendees API. Sample listings can still be created in `/admin` for private testing; they stay hidden from public pages.

Event notifications: the public site collects emails through Get Event Notifications. `/admin` shows the subscriber count and list, and can remove an address.

Event reminders: `/admin` also shows whether Resend is configured, how many Interested RSVPs are due in the next 72 hours, and how many already got a reminder. Gregory can preview the due count or send reminders from that panel. Sample listings are skipped. Each Interested RSVP gets at most one reminder. The email asks if they are still pulling up, with a signed **Yes, I'm Going** link and a signed unsubscribe link.

Hourly cron on Render (or any host that can POST):

```bash
curl -fsS -X POST "$APP_BASE_URL/api/cron/event-reminders" \
  -H "Authorization: Bearer $CRON_SECRET"
```

Add `?dryRun=1` to preview without sending. If `RESEND_API_KEY` is missing, the endpoint returns `configured: false` and does not crash.

Support pages: `/privacy`, `/terms`, `/shipping`, `/returns`, `/contact`, `/faq`, `/order-tracking`, `/event-terms`, `/community-guidelines`, and `/media-release`. They are linked in the site footer. Use `/privacy` as the App Store privacy policy URL. Contact form submissions are stored in the database. If `RESEND_API_KEY` is set, the admin inbox also gets an email.

Sponsorships: `/sponsorships` explains the Brand Ambassador, Product Sponsorship, and Event / Business Sponsor tiers and collects applications. `/admin` has a Sponsorships tab for status and internal notes.

Admin: `/admin` is a tabbed owner dashboard for live counts, events, homepage copy, Build Spotlight moderation, media, inquiries, sponsorship applications, subscribers, customers, staff roles, optional analytics, future-division flags, optional TOTP 2FA, and JSON backup export.

Community: `/community` lists approved Build Spotlight features, public member garages, and the Community Lounge. Signed-in members can post, reply, comment on public garages and published Spotlight features, and send Direct Messages from `/messages`. `/admin` includes Community Moderation for reports, removals, and mutes. `/spotlight` and the homepage show approved builds, or a Submit Your Build card when none are published. `/media` stays off the top nav until real media is published.

The owner account keeps the 1-of-1 Founder gold badge and gold avatar ring. Admins can assign official OTI affiliation badges from `/admin` Customers, or grant one while reviewing a Sponsorships application. Affiliation badges use a royal blue avatar ring and never replace Founder. Members cannot set their own affiliation badge.

Create a shopper account to save a bag, RSVPs, and order requests. The bag is saved on the phone before login, then moves onto the account.

To wipe the local SQLite file, orders, accounts, and start over:

```bash
npm run db:reset
```

Restart the app after that. Products load again automatically. Postgres data is not touched by `db:reset`.

## What’s real

Real, pulled from the public shop at [overtakeindustries.store](https://overtakeindustries.store):

- The wings-and-script logo
- A selection of product names, descriptions, sizes, colors, prices, and photos
- Taglines from that shop: “Fuel the Movement. Rock the Culture.”, “Streetwear & gear for the bold. Built for the car scene.”, and “Pull Up. Be Seen.”
- Social links: Instagram [@overtake__industries](https://www.instagram.com/overtake__industries/), YouTube, TikTok, and X
- Founding facts: Overtake Industries LLC, May 1, 2025, Victorville, California, founder and CEO Gregory Winston

The company site [overtake-industries.com](https://overtake-industries.com) currently returns an expired Squarespace page, so this app does not link visitors there. Colors were not published on that site. This app uses a black field (close to the shop’s dark theme) and a royal blue accent (`#4169E1`) with a brighter blue (`#8EAAFF`) for labels and links on the dark background. Body type is Assistant, the same font as the Shopify theme. Buttons are square, matching that theme.

When the Storefront API is configured, the shop loads live products, the bag uses the Shopify Cart API, and **Proceed to checkout** opens Shopify checkout on [overtakeindustries.store](https://overtakeindustries.store).

When no official upcoming event is published, Home and Events show **THE NEXT EXPERIENCE IS LOADING.** and a Get Event Notifications signup.

## Shopify checkout

Set `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_STOREFRONT_ACCESS_TOKEN` in the host environment. The app reads those values only from environment variables. Builds and tests still run when they are unset; the shop then falls back to the local catalog and checkout stays unavailable.

The Storefront token used here can read products, prices, variants, images, availability, recommendations, and carts. It cannot read inventory counts, so the site uses Shopify `availableForSale` for In Stock and Sold Out.

## Stack

Next.js (App Router), React, Tailwind CSS, SQLite through `better-sqlite3`, and Postgres through `pg` when `DATABASE_URL` is set. Accounts use email and a password hash. Sessions live in the database, not in a third-party login service.
