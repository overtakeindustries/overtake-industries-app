# Overtake Industries

Mobile-first shop and events app for Overtake Industries LLC. Shoppers can browse merch, save a bag, create an account, RSVP to sample events, and place an order summary. No card is charged.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

A sample shopper is already in the database so you can click through without signing up:

- Email: `shopper@overtake.test`
- Password: `overtake-demo`

Or create your own account. The bag is saved on the phone before login, then moves onto the account.

To wipe orders, accounts, and start over:

```bash
npm run db:reset
```

Restart the app after that. Products and sample events load again automatically.

## What’s real, and what is a sample

Real, pulled from the public shop at [overtakeindustries.store](https://overtakeindustries.store) on December 16, 2026:

- The wings-and-script logo
- Product names, descriptions, sizes, colors, prices, and photos
- Taglines from that shop: “Fuel the Movement. Rock the Culture.”, “Streetwear & gear for the bold. Built for the car scene.”, and “Pull Up. Be Seen.”
- Social links: Instagram [@overtake__industries](https://www.instagram.com/overtake__industries/), YouTube, TikTok, and X
- Founding facts you provided: Overtake Industries LLC, May 1, 2025, Victorville, California, founder and CEO Gregory Winston

The company site [overtake-industries.com](https://overtake-industries.com) responded as an expired Squarespace site, so colors were not published there. This app uses a black field (close to the shop’s dark theme) and an orange accent taken from the orange car in the shop’s lineup photo. That orange is an assumption, not an official brand hex. Body type is Assistant, the same font as the Shopify theme. Buttons are square, matching that theme.

Sample, and labeled that way in the app:

- All three events, flyers, dates, and addresses. They are not real OTI events.
- The sample shopper account
- Checkout. It saves an order and stops. It does not take payment.

## Payments later

Orders are saved with a payment provider and status so Stripe or Shopify can be added without redesigning checkout. Edit `src/lib/payments.ts`:

- Return a `{ url }` from `createStripeCheckoutSession` when `STRIPE_SECRET_KEY` is set. The shopper is sent to that URL after the order is saved.
- Or return a `{ url }` from `createShopifyDraftOrder` when `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_ADMIN_TOKEN` are set.

Leave the secrets blank and checkout still completes. Copy `.env.example` to `.env.local` when you have keys. Nothing in the app reads a key at startup.

## Stack

Next.js (App Router), React, Tailwind CSS, and SQLite through `better-sqlite3`. The database file is `data/oti.db` and is created on first launch. Accounts use email and a password hash. Sessions live in the database, not in a third-party login service.
