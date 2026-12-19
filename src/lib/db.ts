import "server-only";

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import { variantLabel } from "./format";
import type {
  CartLine,
  CartSnapshot,
  ContactInput,
  EventItem,
  OrderDetail,
  OrderItem,
  OrderSummary,
  Owner,
  PaymentSnapshot,
  ProductDetail,
  ProductSummary,
  ProductVariant,
  PublicUser,
  RsvpStatus,
  SavedRsvp,
} from "./types";

const RETIRED_DEMO_EMAIL = "shopper@overtake.test";

export class StoreError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "StoreError";
    this.status = status;
  }
}

type Bind = string | number | bigint | null;
type AuthUser = PublicUser & { password_hash: string };

const globalDb = globalThis as unknown as { __otiDb?: Database.Database };

function now() {
  return new Date().toISOString();
}

function all<T>(db: Database.Database, sql: string, params: Bind[] = []) {
  return db.prepare(sql).all(...params) as T[];
}

function one<T>(db: Database.Database, sql: string, params: Bind[] = []) {
  return db.prepare(sql).get(...params) as T | undefined;
}

function isConstraint(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && String((error as { code: string }).code).includes("SQLITE_CONSTRAINT");
}

function dataDir() {
  const preferred = process.env.OTI_DATA_DIR || path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join("/tmp", "oti-data");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export function getDb() {
  if (globalDb.__otiDb) return globalDb.__otiDb;
  const dir = dataDir();
  const db = new Database(path.join(dir, "oti.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 3000");
  migrate(db);
  seedIfEmpty(db);
  refreshSampleEvents(db);
  retireDemoShopper(db);
  db.prepare(`UPDATE products SET source_url = REPLACE(source_url, '™', '%E2%84%A2') WHERE instr(source_url, '™') > 0`).run();
  globalDb.__otiDb = db;
  return db;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      image TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      source_url TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS variants (
      id INTEGER PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL UNIQUE,
      color TEXT,
      size TEXT,
      size_name TEXT,
      price_cents INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS carts (
      id INTEGER PRIMARY KEY,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      guest_token TEXT UNIQUE,
      updated_at TEXT NOT NULL,
      CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY,
      cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES variants(id),
      qty INTEGER NOT NULL CHECK (qty >= 1 AND qty <= 10),
      UNIQUE (cart_id, variant_id)
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      location_name TEXT NOT NULL,
      location_detail TEXT NOT NULL,
      flyer TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS rsvps (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('going', 'interested')),
      created_at TEXT NOT NULL,
      UNIQUE (user_id, event_id)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY,
      public_id TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      status TEXT NOT NULL,
      payment_provider TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      payment_note TEXT NOT NULL,
      subtotal_cents INTEGER NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      contact_phone TEXT,
      ship_line1 TEXT NOT NULL,
      ship_city TEXT NOT NULL,
      ship_state TEXT NOT NULL,
      ship_zip TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      variant_id INTEGER,
      product_name TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      image TEXT,
      unit_price_cents INTEGER NOT NULL,
      qty INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_rsvps_user ON rsvps(user_id);
  `);
}

type CatalogVariant = {
  sku: string;
  color: string | null;
  size: string | null;
  sizeName: string | null;
  priceCents: number;
};

type CatalogProduct = {
  slug: string;
  name: string;
  description: string;
  category: string;
  featured: boolean;
  image: string;
  sourceUrl: string;
  variants: CatalogVariant[];
};

type CatalogEvent = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  locationName: string;
  locationDetail: string;
  flyer: string;
  isSample: boolean;
};

function seedIfEmpty(db: Database.Database) {
  const count = one<{ n: number }>(db, "SELECT COUNT(*) AS n FROM products");
  if (count && count.n > 0) return;
  const catalog = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "catalog.json"), "utf8")) as CatalogProduct[];
  const events = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "events.json"), "utf8")) as CatalogEvent[];
  const insertProduct = db.prepare(
    `INSERT INTO products (slug, name, description, category, image, featured, source_url) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertVariant = db.prepare(
    `INSERT INTO variants (product_id, sku, color, size, size_name, price_cents) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertEvent = db.prepare(
    `INSERT INTO events (slug, title, summary, description, starts_at, ends_at, location_name, location_detail, flyer, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const usedSkus = new Set<string>();
  const seed = db.transaction(() => {
    for (const product of catalog) {
      const info = insertProduct.run(
        product.slug,
        product.name,
        product.description,
        product.category,
        product.image,
        product.featured ? 1 : 0,
        product.sourceUrl,
      );
      const productId = Number(info.lastInsertRowid);
      product.variants.forEach((variant, index) => {
        let sku = variant.sku || `${product.slug}-${index + 1}`;
        while (usedSkus.has(sku)) sku = `${sku}-${index + 1}`;
        usedSkus.add(sku);
        insertVariant.run(productId, sku, variant.color, variant.size, variant.sizeName, variant.priceCents);
      });
    }
    for (const event of events) {
      insertEvent.run(
        event.slug,
        event.title,
        event.summary,
        event.description,
        event.startsAt,
        event.endsAt,
        event.locationName,
        event.locationDetail,
        event.flyer,
        event.isSample ? 1 : 0,
      );
    }
  });
  seed();
}

function refreshSampleEvents(db: Database.Database) {
  const events = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "events.json"), "utf8")) as CatalogEvent[];
  const update = db.prepare(
    `UPDATE events
     SET title = ?, summary = ?, description = ?, starts_at = ?, ends_at = ?, location_name = ?, location_detail = ?, flyer = ?, is_sample = ?
     WHERE slug = ?`,
  );
  const sync = db.transaction(() => {
    for (const event of events) {
      update.run(
        event.title,
        event.summary,
        event.description,
        event.startsAt,
        event.endsAt,
        event.locationName,
        event.locationDetail,
        event.flyer,
        event.isSample ? 1 : 0,
        event.slug,
      );
    }
  });
  sync();
}

function retireDemoShopper(db: Database.Database) {
  const user = one<{ id: number }>(db, `SELECT id FROM users WHERE email = ?`, [RETIRED_DEMO_EMAIL]);
  if (!user) return;
  const wipe = db.transaction(() => {
    db.prepare(`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ?)`).run(user.id);
    db.prepare(`DELETE FROM orders WHERE user_id = ?`).run(user.id);
    db.prepare(`DELETE FROM rsvps WHERE user_id = ?`).run(user.id);
    db.prepare(`DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = ?)`).run(user.id);
    db.prepare(`DELETE FROM carts WHERE user_id = ?`).run(user.id);
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(user.id);
    db.prepare(`DELETE FROM users WHERE id = ?`).run(user.id);
  });
  wipe();
}

type ProductRow = {
  id: number;
  slug: string;
  name: string;
  category: string;
  image: string;
  featured: number;
  min_price: number;
  max_price: number;
};

type VariantRow = {
  id: number;
  color: string | null;
  size: string | null;
  size_name: string | null;
  price_cents: number;
};

type EventRow = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  location_name: string;
  location_detail: string;
  flyer: string;
  is_sample: number;
};

function mapEvent(row: EventRow): EventItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    description: row.description,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    locationName: row.location_name,
    locationDetail: row.location_detail,
    flyer: row.flyer,
    isSample: row.is_sample === 1,
  };
}

const CART_SQL = `
  SELECT ci.id AS item_id, ci.qty, ci.variant_id, v.price_cents, v.color, v.size,
         p.name, p.slug, p.image
  FROM cart_items ci
  JOIN variants v ON v.id = ci.variant_id
  JOIN products p ON p.id = v.product_id
  WHERE ci.cart_id = ?
  ORDER BY ci.id
`;

type CartRow = {
  item_id: number;
  qty: number;
  variant_id: number;
  price_cents: number;
  color: string | null;
  size: string | null;
  name: string;
  slug: string;
  image: string;
};

function mapLine(row: CartRow): CartLine {
  return {
    itemId: row.item_id,
    variantId: row.variant_id,
    qty: row.qty,
    priceCents: row.price_cents,
    color: row.color,
    size: row.size,
    name: row.name,
    slug: row.slug,
    image: row.image,
  };
}

function emptyCart(): CartSnapshot {
  return { items: [], subtotalCents: 0, count: 0 };
}

export function listProducts(): ProductSummary[] {
  const db = getDb();
  const rows = all<ProductRow>(
    db,
    `SELECT p.id, p.slug, p.name, p.category, p.image, p.featured,
            MIN(v.price_cents) AS min_price, MAX(v.price_cents) AS max_price
     FROM products p
     JOIN variants v ON v.product_id = p.id
     GROUP BY p.id
     ORDER BY p.id`,
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    image: row.image,
    featured: row.featured === 1,
    minPriceCents: row.min_price,
    maxPriceCents: row.max_price,
  }));
}

export function getProductBySlug(slug: string): ProductDetail | null {
  const db = getDb();
  const product = one<{
    id: number;
    slug: string;
    name: string;
    description: string;
    category: string;
    image: string;
    source_url: string;
  }>(db, `SELECT id, slug, name, description, category, image, source_url FROM products WHERE slug = ?`, [slug]);
  if (!product) return null;
  const variants = all<VariantRow>(
    db,
    `SELECT id, color, size, size_name, price_cents FROM variants WHERE product_id = ? ORDER BY id`,
    [product.id],
  ).map(
    (variant): ProductVariant => ({
      id: variant.id,
      color: variant.color,
      size: variant.size,
      sizeName: variant.size_name,
      priceCents: variant.price_cents,
    }),
  );
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    category: product.category,
    image: product.image,
    sourceUrl: product.source_url,
    variants,
  };
}

export function listEvents(): EventItem[] {
  const db = getDb();
  return all<EventRow>(db, `SELECT * FROM events ORDER BY starts_at ASC`).map(mapEvent);
}

export function getEventBySlug(slug: string): EventItem | null {
  const db = getDb();
  const row = one<EventRow>(db, `SELECT * FROM events WHERE slug = ?`, [slug]);
  return row ? mapEvent(row) : null;
}

export function getNextEvent(): EventItem | null {
  const db = getDb();
  const upcoming = one<EventRow>(db, `SELECT * FROM events WHERE starts_at > ? ORDER BY starts_at ASC LIMIT 1`, [now()]);
  if (upcoming) return mapEvent(upcoming);
  const latest = one<EventRow>(db, `SELECT * FROM events ORDER BY starts_at DESC LIMIT 1`);
  return latest ? mapEvent(latest) : null;
}

export function findAuthUser(email: string): AuthUser | null {
  const db = getDb();
  return one<AuthUser>(db, `SELECT id, name, email, password_hash FROM users WHERE email = ?`, [email]) ?? null;
}

export function insertUser(name: string, email: string, passwordHash: string): PublicUser {
  const db = getDb();
  try {
    const info = db.prepare(`INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)`).run(name, email, passwordHash, now());
    return { id: Number(info.lastInsertRowid), name, email };
  } catch (error) {
    if (isConstraint(error)) throw new StoreError(409, "An account with that email already exists. Log in instead.");
    throw error;
  }
}

export function createSession(userId: number) {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 30 * 86400000).toISOString();
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`).run(token, userId, expires);
  return token;
}

export function getUserBySession(token: string): PublicUser | null {
  const db = getDb();
  const row = one<PublicUser & { expires_at: string }>(
    db,
    `SELECT u.id, u.name, u.email, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token],
  );
  if (!row) return null;
  if (row.expires_at < now()) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    return null;
  }
  return { id: row.id, name: row.name, email: row.email };
}

export function deleteSession(token: string) {
  getDb().prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}

function findCartId(db: Database.Database, owner: Owner) {
  if (owner.userId) return one<{ id: number }>(db, `SELECT id FROM carts WHERE user_id = ?`, [owner.userId])?.id ?? null;
  if (owner.guestToken) return one<{ id: number }>(db, `SELECT id FROM carts WHERE guest_token = ?`, [owner.guestToken])?.id ?? null;
  return null;
}

function snapshot(db: Database.Database, cartId: number | null): CartSnapshot {
  if (!cartId) return emptyCart();
  const items = all<CartRow>(db, CART_SQL, [cartId]).map(mapLine);
  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  return { items, subtotalCents, count };
}

export function readCart(owner: Owner): CartSnapshot {
  const db = getDb();
  return snapshot(db, findCartId(db, owner));
}

function ensureCart(db: Database.Database, owner: Owner) {
  const existing = findCartId(db, owner);
  if (existing) return existing;
  if (!owner.userId && !owner.guestToken) throw new StoreError(400, "Refresh the page and try the bag again.");
  const info = db
    .prepare(`INSERT INTO carts (user_id, guest_token, updated_at) VALUES (?, ?, ?)`)
    .run(owner.userId, owner.userId ? null : owner.guestToken, now());
  return Number(info.lastInsertRowid);
}

export function addToCart(owner: Owner, variantId: number, qty: number) {
  const db = getDb();
  const variant = one<{ id: number }>(db, `SELECT id FROM variants WHERE id = ?`, [variantId]);
  if (!variant) throw new StoreError(404, "That style is no longer in the shop.");
  const cartId = ensureCart(db, owner);
  const existing = one<{ id: number; qty: number }>(db, `SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?`, [cartId, variantId]);
  let notice: string | undefined;
  if (existing) {
    const next = existing.qty + qty;
    const capped = Math.min(10, next);
    if (next > 10) notice = "You can hold 10 of each style in the bag.";
    db.prepare(`UPDATE cart_items SET qty = ? WHERE id = ?`).run(capped, existing.id);
  } else {
    const capped = Math.min(10, qty);
    if (qty > 10) notice = "You can hold 10 of each style in the bag.";
    db.prepare(`INSERT INTO cart_items (cart_id, variant_id, qty) VALUES (?, ?, ?)`).run(cartId, variantId, capped);
  }
  db.prepare(`UPDATE carts SET updated_at = ? WHERE id = ?`).run(now(), cartId);
  return { cart: snapshot(db, cartId), notice };
}

export function updateCartItem(owner: Owner, itemId: number, qty: number) {
  const db = getDb();
  const item = ownedItem(db, owner, itemId);
  if (!item) throw new StoreError(404, "That item isn't in your bag.");
  db.prepare(`UPDATE cart_items SET qty = ? WHERE id = ?`).run(qty, itemId);
  db.prepare(`UPDATE carts SET updated_at = ? WHERE id = ?`).run(now(), item.cart_id);
  return snapshot(db, item.cart_id);
}

export function removeCartItem(owner: Owner, itemId: number) {
  const db = getDb();
  const item = ownedItem(db, owner, itemId);
  if (!item) throw new StoreError(404, "That item isn't in your bag.");
  db.prepare(`DELETE FROM cart_items WHERE id = ?`).run(itemId);
  db.prepare(`UPDATE carts SET updated_at = ? WHERE id = ?`).run(now(), item.cart_id);
  return snapshot(db, item.cart_id);
}

function ownedItem(db: Database.Database, owner: Owner, itemId: number) {
  if (owner.userId) {
    return one<{ id: number; cart_id: number }>(
      db,
      `SELECT ci.id, ci.cart_id FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.user_id = ?`,
      [itemId, owner.userId],
    );
  }
  if (!owner.guestToken) return undefined;
  return one<{ id: number; cart_id: number }>(
    db,
    `SELECT ci.id, ci.cart_id FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.guest_token = ?`,
    [itemId, owner.guestToken],
  );
}

export function mergeGuestCart(userId: number, guestToken: string | null) {
  if (!guestToken) return;
  const db = getDb();
  const guest = one<{ id: number }>(db, `SELECT id FROM carts WHERE guest_token = ?`, [guestToken]);
  if (!guest) return;
  const userCartId = ensureCart(db, { userId, guestToken: null });
  const items = all<{ variant_id: number; qty: number }>(db, `SELECT variant_id, qty FROM cart_items WHERE cart_id = ?`, [guest.id]);
  const move = db.transaction(() => {
    for (const item of items) {
      const existing = one<{ id: number; qty: number }>(db, `SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?`, [
        userCartId,
        item.variant_id,
      ]);
      if (existing) {
        db.prepare(`UPDATE cart_items SET qty = ? WHERE id = ?`).run(Math.min(10, existing.qty + item.qty), existing.id);
      } else {
        db.prepare(`INSERT INTO cart_items (cart_id, variant_id, qty) VALUES (?, ?, ?)`).run(userCartId, item.variant_id, Math.min(10, item.qty));
      }
    }
    db.prepare(`DELETE FROM carts WHERE id = ?`).run(guest.id);
  });
  move();
}

export function getRsvp(userId: number, eventId: number): RsvpStatus | null {
  const row = one<{ status: RsvpStatus }>(getDb(), `SELECT status FROM rsvps WHERE user_id = ? AND event_id = ?`, [userId, eventId]);
  return row?.status ?? null;
}

export function listUserRsvps(userId: number): SavedRsvp[] {
  const db = getDb();
  const rows = all<EventRow & { status: RsvpStatus }>(
    db,
    `SELECT e.*, r.status
     FROM rsvps r JOIN events e ON e.id = r.event_id
     WHERE r.user_id = ?
     ORDER BY e.starts_at ASC`,
    [userId],
  );
  return rows.map((row) => ({ status: row.status, event: mapEvent(row) }));
}

export function setRsvp(userId: number, eventId: number, status: RsvpStatus | "none") {
  const db = getDb();
  const event = one<{ id: number }>(db, `SELECT id FROM events WHERE id = ?`, [eventId]);
  if (!event) throw new StoreError(404, "That event could not be found.");
  if (status === "none") {
    db.prepare(`DELETE FROM rsvps WHERE user_id = ? AND event_id = ?`).run(userId, eventId);
    return null;
  }
  db.prepare(
    `INSERT INTO rsvps (user_id, event_id, status, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, event_id) DO UPDATE SET status = excluded.status, created_at = excluded.created_at`,
  ).run(userId, eventId, status, now());
  return status;
}

function makePublicId(db: Database.Database) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let id = "OTI-";
    for (const byte of bytes) id += alphabet[byte % alphabet.length];
    const existing = one<{ id: number }>(db, `SELECT id FROM orders WHERE public_id = ?`, [id]);
    if (!existing) return id;
  }
  throw new StoreError(500, "Could not place the order. Try again.");
}

type OrderRow = {
  public_id: string;
  created_at: string;
  status: string;
  payment_provider: string;
  payment_status: string;
  payment_note: string;
  subtotal_cents: number;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  ship_line1: string;
  ship_city: string;
  ship_state: string;
  ship_zip: string;
  id: number;
};

function mapOrder(db: Database.Database, row: OrderRow): OrderDetail {
  const items = all<{
    product_name: string;
    variant_label: string;
    image: string | null;
    unit_price_cents: number;
    qty: number;
  }>(
    db,
    `SELECT product_name, variant_label, image, unit_price_cents, qty FROM order_items WHERE order_id = ? ORDER BY id`,
    [row.id],
  ).map(
    (item): OrderItem => ({
      productName: item.product_name,
      variantLabel: item.variant_label,
      image: item.image,
      unitPriceCents: item.unit_price_cents,
      qty: item.qty,
    }),
  );
  return {
    publicId: row.public_id,
    createdAt: row.created_at,
    status: row.status,
    paymentProvider: row.payment_provider,
    paymentStatus: row.payment_status,
    paymentNote: row.payment_note,
    subtotalCents: row.subtotal_cents,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    shipLine1: row.ship_line1,
    shipCity: row.ship_city,
    shipState: row.ship_state,
    shipZip: row.ship_zip,
    items,
  };
}

export function placeOrder(userId: number, contact: ContactInput, payment: PaymentSnapshot): OrderDetail {
  const db = getDb();
  const cartId = findCartId(db, { userId, guestToken: null });
  const lines = cartId ? all<CartRow>(db, CART_SQL, [cartId]) : [];
  if (!cartId || lines.length === 0) throw new StoreError(400, "Your bag is empty.");
  const subtotal = lines.reduce((sum, line) => sum + line.price_cents * line.qty, 0);
  const publicId = makePublicId(db);
  const created = now();
  const place = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO orders (
          public_id, user_id, status, payment_provider, payment_status, payment_note, subtotal_cents,
          contact_name, contact_email, contact_phone, ship_line1, ship_city, ship_state, ship_zip, created_at
        ) VALUES (?, ?, 'placed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        publicId,
        userId,
        payment.provider,
        payment.status,
        payment.note,
        subtotal,
        contact.name,
        contact.email,
        contact.phone || null,
        contact.line1,
        contact.city,
        contact.state,
        contact.zip,
        created,
      );
    const orderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, variant_id, product_name, variant_label, image, unit_price_cents, qty)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const line of lines) {
      insertItem.run(orderId, line.variant_id, line.name, variantLabel(line), line.image, line.price_cents, line.qty);
    }
    db.prepare(`DELETE FROM cart_items WHERE cart_id = ?`).run(cartId);
    return orderId;
  });
  const orderId = place();
  const row = one<OrderRow>(db, `SELECT * FROM orders WHERE id = ?`, [orderId]);
  if (!row) throw new StoreError(500, "Could not place the order. Try again.");
  return mapOrder(db, row);
}

export function listOrders(userId: number): OrderSummary[] {
  const rows = all<{
    public_id: string;
    created_at: string;
    subtotal_cents: number;
    payment_status: string;
    payment_provider: string;
    item_count: number | null;
  }>(
    getDb(),
    `SELECT o.public_id, o.created_at, o.subtotal_cents, o.payment_status, o.payment_provider,
            (SELECT SUM(qty) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
     FROM orders o WHERE o.user_id = ? ORDER BY o.id DESC`,
    [userId],
  );
  return rows.map((row) => ({
    publicId: row.public_id,
    createdAt: row.created_at,
    subtotalCents: row.subtotal_cents,
    paymentStatus: row.payment_status,
    paymentProvider: row.payment_provider,
    itemCount: row.item_count ?? 0,
  }));
}

export function getOrderForUser(userId: number, publicId: string): OrderDetail | null {
  const db = getDb();
  const row = one<OrderRow>(db, `SELECT * FROM orders WHERE user_id = ? AND public_id = ?`, [userId, publicId]);
  return row ? mapOrder(db, row) : null;
}
