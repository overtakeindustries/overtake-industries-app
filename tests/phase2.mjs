import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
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

function decodeProductHandle(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function encodeProductHandle(handle) {
  return encodeURIComponent(decodeProductHandle(handle));
}

function shopProductPath(handle) {
  return `/shop/${encodeProductHandle(handle)}`;
}

async function runHelperChecks() {
  const handles = ["oti-magsafe®-armor-case", "oti-sculptfit™-sports-bra", "flexflow™-capri-leggings"];
  for (const handle of handles) {
    const encoded = encodeProductHandle(handle);
    assert.notEqual(encoded, handle);
    assert.equal(decodeProductHandle(encoded), handle);
    assert.equal(decodeProductHandle(handle), handle);
    assert.equal(shopProductPath(handle), `/shop/${encodeURIComponent(handle)}`);
    assert.equal(decodeProductHandle(encodeURIComponent(handle)), handle);
  }

  const querySource = fs.readFileSync(path.join(root, "src/lib/shopify-queries.ts"), "utf8");
  const clientSource = fs.readFileSync(path.join(root, "src/lib/shopify.ts"), "utf8");
  for (const source of [querySource, clientSource]) {
    assert.doesNotMatch(source, /totalInventory/);
    assert.doesNotMatch(source, /quantityAvailable/);
  }
  assert.match(querySource, /availableForSale/);
  assert.match(querySource, /cartCreate/);
  assert.match(querySource, /cartLinesAdd/);
  assert.match(querySource, /cartLinesUpdate/);
  assert.match(querySource, /cartLinesRemove/);
  assert.match(querySource, /checkoutUrl/);
  assert.match(querySource, /productRecommendations/);
  assert.match(clientSource, /SHOPIFY_STORE_DOMAIN/);
  assert.match(clientSource, /SHOPIFY_STOREFRONT_ACCESS_TOKEN/);
  assert.match(clientSource, /SHOPIFY_STOREFRONT_API_VERSION/);
  assert.doesNotMatch(clientSource, /X-Shopify-Storefront-Access-Token":\s*"[a-f0-9]{32}"/);

  const htmlSource = fs.readFileSync(path.join(root, "src/lib/shopify-html.ts"), "utf8");
  assert.match(htmlSource, /sanitizeProductHtml/);
}

async function runMigrationAndFlows() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase2-"));
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    RESEND_API_KEY: "",
    ADMIN_EMAILS: "overtakeindustry@gmail.com",
    SHOPIFY_STORE_DOMAIN: "",
    SHOPIFY_STOREFRONT_ACCESS_TOKEN: "",
  });
  try {
    const store = new Database(path.join(dataDir, "oti.db"));
    const tables = store.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((row) => row.name);
    for (const table of ["product_reviews", "wishlist_items", "back_in_stock_requests"]) {
      assert.ok(tables.includes(table), `missing table ${table}`);
    }
    store.close();

    const shop = await fetch(`${app.base}/shop`);
    const shopHtml = await shop.text();
    assert.equal(shop.status, 200);
    assert.doesNotMatch(shopHtml, /Buy on the live shop/i);
    assert.doesNotMatch(shopHtml, /order request/i);

    const product = await fetch(`${app.base}/shop/oti-blackline-tee`);
    assert.equal(product.status, 200);
    const productHtml = await product.text();
    assert.match(productHtml, /Add to bag/);
    assert.doesNotMatch(productHtml, /Buy on the live shop/i);
    assert.match(productHtml, /Size guide/);
    assert.match(productHtml, /Shipping &amp; returns|Shipping & returns/);
    assert.match(productHtml, /No reviews yet/);

    const unicode = await fetch(`${app.base}${shopProductPath("oti-magsafe®-armor-case")}`);
    assert.notEqual(unicode.status, 500, "unicode product routes should not crash");

    const cartPage = await fetch(`${app.base}/cart`);
    const cartHtml = await cartPage.text();
    assert.equal(cartPage.status, 200);
    assert.doesNotMatch(cartHtml, /Buy on the live shop/i);
    assert.doesNotMatch(cartHtml, /Request order/i);
    assert.doesNotMatch(cartHtml, /order request/i);

    const checkout = await fetch(`${app.base}/checkout`, { redirect: "manual" });
    assert.ok([307, 308, 302].includes(checkout.status), `checkout status ${checkout.status}`);
    assert.match(checkout.headers.get("location") || "", /\/cart/);

    const cartApi = await fetch(`${app.base}/api/cart`, json({ merchandiseId: "gid://shopify/ProductVariant/1", qty: 1 }));
    assert.equal(cartApi.status, 503);

    const guestReview = await fetch(
      `${app.base}/api/reviews`,
      json({ handle: "oti-blackline-tee", productId: "1", rating: 5, body: "Great heavy tee for night meets." }),
    );
    assert.equal(guestReview.status, 401);

    const guestWish = await fetch(
      `${app.base}/api/wishlist`,
      json({ handle: "oti-blackline-tee", productId: "1", name: "OTI Blackline Tee", image: "/products/oti-blackline-tee.png" }),
    );
    assert.equal(guestWish.status, 401);

    const restock = await fetch(
      `${app.base}/api/back-in-stock`,
      json({
        handle: "lil-rider-onesie",
        productId: "1",
        variantId: "gid://shopify/ProductVariant/sold-out",
        variantTitle: "Vintage Indigo / 6M",
        email: "restock-phase2@overtake.test",
      }),
    );
    assert.equal(restock.status, 200, await restock.clone().text());

    const shopper = new Jar(app.base);
    const signup = await shopper.fetch("/api/auth/signup", json({ name: "Phase Two", email: `phase2-${Date.now()}@overtake.test`, password: "wide-open-1" }));
    assert.equal(signup.status, 200, await signup.clone().text());

    const review = await shopper.fetch(
      "/api/reviews",
      json({ handle: "oti-blackline-tee", productId: "1", rating: 5, body: "Heavy cotton and the fit stayed true after a wash." }),
    );
    assert.equal(review.status, 200, await review.clone().text());

    const reviews = await fetch(`${app.base}/api/reviews?handle=oti-blackline-tee`);
    const reviewBody = await reviews.json();
    assert.equal(reviewBody.reviews.length, 1);
    assert.equal(reviewBody.reviews[0].rating, 5);

    const wish = await shopper.fetch(
      "/api/wishlist",
      json({ handle: "oti-blackline-tee", productId: "1", name: "OTI Blackline Tee", image: "/products/oti-blackline-tee.png" }),
    );
    assert.equal(wish.status, 200, await wish.clone().text());
    const saved = await shopper.fetch("/api/wishlist");
    const savedBody = await saved.json();
    assert.equal(savedBody.items.length, 1);

    const account = await shopper.fetch("/account");
    assert.match(await account.text(), /Saved merchandise/);
    assert.match(await (await shopper.fetch("/account")).text(), /OTI Blackline Tee/);

    const admin = new Jar(app.base);
    const adminSignup = await admin.fetch("/api/auth/signup", json({ name: "OTI Admin", email: "overtakeindustry@gmail.com", password: "wide-open-1" }));
    assert.equal(adminSignup.status, 200, await adminSignup.clone().text());
    const adminReviews = await admin.fetch("/api/admin/reviews");
    assert.equal(adminReviews.status, 200);
    const adminReviewBody = await adminReviews.json();
    assert.equal(adminReviewBody.reviews.length, 1);
    const hide = await admin.fetch(`/api/admin/reviews/${adminReviewBody.reviews[0].id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "hidden" }),
    });
    assert.equal(hide.status, 200, await hide.clone().text());
    const publicAfterHide = await fetch(`${app.base}/api/reviews?handle=oti-blackline-tee`);
    assert.equal((await publicAfterHide.json()).reviews.length, 0);

    const restockList = await admin.fetch("/api/admin/back-in-stock");
    assert.equal(restockList.status, 200);
    const restockBody = await restockList.json();
    assert.equal(restockBody.requests.length, 1);
    assert.equal(restockBody.requests[0].email, "restock-phase2@overtake.test");
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function runLiveShopifyChecks() {
  const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
  const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
  if (!domain || !token) {
    console.log("phase2 live shopify skipped");
    return;
  }
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oti-phase2-live-"));
  const app = await startApp({
    OTI_DATA_DIR: dataDir,
    RESEND_API_KEY: "",
    SHOPIFY_STORE_DOMAIN: domain,
    SHOPIFY_STOREFRONT_ACCESS_TOKEN: token,
    SHOPIFY_STOREFRONT_API_VERSION: process.env.SHOPIFY_STOREFRONT_API_VERSION || "2025-01",
  });
  try {
    const shop = await fetch(`${app.base}/shop`);
    const shopHtml = await shop.text();
    assert.equal(shop.status, 200);
    assert.match(shopHtml, /OTI Blackline Tee|OTI MagSafe/);
    assert.doesNotMatch(shopHtml, /Buy on the live shop/i);

    const encoded = shopProductPath("oti-magsafe®-armor-case");
    const product = await fetch(`${app.base}${encoded}`);
    assert.equal(product.status, 200, `unicode product status ${product.status}`);
    const productHtml = await product.text();
    assert.match(productHtml, /MagSafe/);
    assert.match(productHtml, /Add to bag|Notify me when available/);

    const sitemap = await fetch(`${app.base}/sitemap.xml`);
    const sitemapXml = await sitemap.text();
    assert.match(sitemapXml, /oti-magsafe/);
    assert.match(sitemapXml, /%C2%AE|®/);

    const detail = await fetch(
      `https://${domain.replace(/^https?:\/\//, "")}/api/2025-01/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Storefront-Access-Token": token,
        },
        body: JSON.stringify({
          query: `{ product(handle: "oti-blackline-tee") { variants(first: 1) { edges { node { id availableForSale } } } } }`,
        }),
      },
    );
    const detailBody = await detail.json();
    const merchandiseId = detailBody.data.product.variants.edges[0].node.id;
    const guest = new Jar(app.base);
    const added = await guest.fetch("/api/cart", json({ merchandiseId, qty: 1 }));
    assert.equal(added.status, 200, await added.clone().text());
    const addedBody = await added.json();
    assert.equal(addedBody.count, 1);
    assert.match(addedBody.checkoutUrl, /overtakeindustries\.store/);
    assert.ok(guest.cookies.has("oti_shopify_cart"));

    const lineId = addedBody.items[0].lineId;
    const updated = await guest.fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineId, qty: 2 }),
    });
    assert.equal(updated.status, 200, await updated.clone().text());
    assert.equal((await updated.json()).count, 2);

    const checkout = await guest.fetch("/checkout");
    assert.ok([307, 308, 302].includes(checkout.status));
    assert.match(checkout.headers.get("location") || "", /overtakeindustries\.store/);
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function main() {
  if (!fs.existsSync(path.join(root, ".next", "BUILD_ID"))) {
    throw new Error("Run npm run build before npm test.");
  }
  await runHelperChecks();
  await runMigrationAndFlows();
  await runLiveShopifyChecks();
  console.log("phase2 ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
