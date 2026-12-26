import "server-only";

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { variantLabel } from "./format";
import {
  asNumber,
  getSql,
  isUniqueViolation,
  pingStore,
  usingPostgres,
  withTransaction,
  type SqlClient,
  type SqlParam,
} from "./sql";
import type {
  AdminAttendee,
  AdminEvent,
  AdmissionType,
  CartLine,
  CartSnapshot,
  ContactInput,
  DueEventReminder,
  EventInput,
  EventItem,
  EventNotificationSubscriber,
  EventReminderStats,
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
const DEFAULT_FLYER = "/brand/hero.jpg";
const SEEDED_SAMPLE_SLUGS = [
  "sample-victorville-night-meet",
  "sample-high-desert-cars-and-coffee",
  "sample-oti-night-session",
];

export class StoreError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "StoreError";
    this.status = status;
  }
}

type AuthUser = PublicUser & { password_hash: string };

const globalReady = globalThis as unknown as { __otiReady?: Promise<void> };

function now() {
  return new Date().toISOString();
}

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

function flag(value: unknown) {
  return num(value) === 1;
}

function asIso(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  const text = String(value ?? "").trim();
  if (!text) return "";
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  return text;
}

const SQLITE_SCHEMA = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      event_reminders_opt_out INTEGER NOT NULL DEFAULT 0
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
      is_sample INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      capacity INTEGER,
      admission_type TEXT NOT NULL DEFAULT 'free',
      ga_price_cents INTEGER,
      vip_price_cents INTEGER,
      ga_label TEXT,
      vip_label TEXT,
      vendor_registration_open INTEGER NOT NULL DEFAULT 0,
      rules TEXT,
      canceled_at TEXT,
      cancel_message TEXT
    );
    CREATE TABLE IF NOT EXISTS rsvps (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('going', 'interested')),
      created_at TEXT NOT NULL,
      reminder_sent_at TEXT,
      checkin_token TEXT UNIQUE,
      checked_in_at TEXT,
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
    CREATE TABLE IF NOT EXISTS event_notification_subscribers (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_rsvps_user ON rsvps(user_id);
    CREATE INDEX IF NOT EXISTS idx_rsvps_event ON rsvps(event_id);
`;

const POSTGRES_SCHEMA = `
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      event_reminders_opt_out INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      image TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      source_url TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS variants (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL UNIQUE,
      color TEXT,
      size TEXT,
      size_name TEXT,
      price_cents INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS carts (
      id SERIAL PRIMARY KEY,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      guest_token TEXT UNIQUE,
      updated_at TEXT NOT NULL,
      CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      id SERIAL PRIMARY KEY,
      cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES variants(id),
      qty INTEGER NOT NULL CHECK (qty >= 1 AND qty <= 10),
      UNIQUE (cart_id, variant_id)
    );
    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      location_name TEXT NOT NULL,
      location_detail TEXT NOT NULL,
      flyer TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      capacity INTEGER,
      admission_type TEXT NOT NULL DEFAULT 'free',
      ga_price_cents INTEGER,
      vip_price_cents INTEGER,
      ga_label TEXT,
      vip_label TEXT,
      vendor_registration_open INTEGER NOT NULL DEFAULT 0,
      rules TEXT,
      canceled_at TEXT,
      cancel_message TEXT
    );
    CREATE TABLE IF NOT EXISTS rsvps (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('going', 'interested')),
      created_at TEXT NOT NULL,
      reminder_sent_at TEXT,
      checkin_token TEXT UNIQUE,
      checked_in_at TEXT,
      UNIQUE (user_id, event_id)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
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
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      variant_id INTEGER,
      product_name TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      image TEXT,
      unit_price_cents INTEGER NOT NULL,
      qty INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS event_notification_subscribers (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_rsvps_user ON rsvps(user_id);
    CREATE INDEX IF NOT EXISTS idx_rsvps_event ON rsvps(event_id);
`;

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

async function sqliteHasColumn(sql: SqlClient, table: string, column: string) {
  const columns = await sql.all<{ name: string }>(`PRAGMA table_info(${table})`);
  return columns.some((entry) => entry.name === column);
}

async function sqliteAddColumn(sql: SqlClient, table: string, column: string, definition: string) {
  if (!(await sqliteHasColumn(sql, table, column))) {
    await sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

const PHASE3_TABLES_SQLITE = `
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      user_id INTEGER,
      ip_hash TEXT,
      created_at TEXT NOT NULL,
      read_at TEXT,
      resolved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS event_waitlist (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id INTEGER,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (event_id, email)
    );
    CREATE TABLE IF NOT EXISTS event_vendor_applications (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      business_name TEXT NOT NULL,
      phone TEXT,
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS event_gallery_images (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      image TEXT NOT NULL,
      caption TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_totp (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      secret TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0,
      recovery_hashes TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_2fa_challenges (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_submissions(created_at);
    CREATE INDEX IF NOT EXISTS idx_waitlist_event ON event_waitlist(event_id);
    CREATE INDEX IF NOT EXISTS idx_vendor_event ON event_vendor_applications(event_id);
    CREATE INDEX IF NOT EXISTS idx_gallery_event ON event_gallery_images(event_id);
`;

const PHASE3_TABLES_POSTGRES = `
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      user_id INTEGER,
      ip_hash TEXT,
      created_at TEXT NOT NULL,
      read_at TEXT,
      resolved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS event_waitlist (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id INTEGER,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (event_id, email)
    );
    CREATE TABLE IF NOT EXISTS event_vendor_applications (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      business_name TEXT NOT NULL,
      phone TEXT,
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS event_gallery_images (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      image TEXT NOT NULL,
      caption TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_totp (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      secret TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0,
      recovery_hashes TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_2fa_challenges (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_submissions(created_at);
    CREATE INDEX IF NOT EXISTS idx_waitlist_event ON event_waitlist(event_id);
    CREATE INDEX IF NOT EXISTS idx_vendor_event ON event_vendor_applications(event_id);
    CREATE INDEX IF NOT EXISTS idx_gallery_event ON event_gallery_images(event_id);
`;

const PHASE2_TABLES_SQLITE = `
    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY,
      product_handle TEXT NOT NULL,
      product_id TEXT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_handle TEXT NOT NULL,
      product_id TEXT,
      product_name TEXT NOT NULL,
      image TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, product_handle)
    );
    CREATE TABLE IF NOT EXISTS back_in_stock_requests (
      id INTEGER PRIMARY KEY,
      product_handle TEXT NOT NULL,
      product_id TEXT,
      variant_id TEXT NOT NULL,
      variant_title TEXT NOT NULL,
      email TEXT NOT NULL,
      user_id INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE (email, variant_id)
    );
    CREATE INDEX IF NOT EXISTS idx_reviews_handle ON product_reviews(product_handle);
    CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_back_in_stock_created ON back_in_stock_requests(created_at);
`;

const PHASE2_TABLES_POSTGRES = `
    CREATE TABLE IF NOT EXISTS product_reviews (
      id SERIAL PRIMARY KEY,
      product_handle TEXT NOT NULL,
      product_id TEXT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_handle TEXT NOT NULL,
      product_id TEXT,
      product_name TEXT NOT NULL,
      image TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, product_handle)
    );
    CREATE TABLE IF NOT EXISTS back_in_stock_requests (
      id SERIAL PRIMARY KEY,
      product_handle TEXT NOT NULL,
      product_id TEXT,
      variant_id TEXT NOT NULL,
      variant_title TEXT NOT NULL,
      email TEXT NOT NULL,
      user_id INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE (email, variant_id)
    );
    CREATE INDEX IF NOT EXISTS idx_reviews_handle ON product_reviews(product_handle);
    CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_back_in_stock_created ON back_in_stock_requests(created_at);
`;

const PHASE4_TABLES_SQLITE = `
    CREATE TABLE IF NOT EXISTS stored_images (
      id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,
      owner_user_id INTEGER,
      mime TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS garage_vehicles (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      year INTEGER,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      trim TEXT,
      horsepower INTEGER,
      specs TEXT,
      modifications TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS garage_vehicle_photos (
      id INTEGER PRIMARY KEY,
      vehicle_id INTEGER NOT NULL REFERENCES garage_vehicles(id) ON DELETE CASCADE,
      image_id INTEGER NOT NULL REFERENCES stored_images(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS garage_build_logs (
      id INTEGER PRIMARY KEY,
      vehicle_id INTEGER NOT NULL REFERENCES garage_vehicles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      logged_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS build_submissions (
      id INTEGER PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      owner_name TEXT NOT NULL,
      instagram TEXT,
      year INTEGER,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      horsepower INTEGER,
      engine_mods TEXT NOT NULL,
      suspension TEXT NOT NULL,
      wheels_tires TEXT NOT NULL,
      build_story TEXT NOT NULL,
      future_plans TEXT NOT NULL,
      featured_date TEXT,
      publishing_permission INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS build_submission_photos (
      id INTEGER PRIMARY KEY,
      submission_id INTEGER NOT NULL REFERENCES build_submissions(id) ON DELETE CASCADE,
      image_id INTEGER NOT NULL REFERENCES stored_images(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_items (
      id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      caption TEXT,
      image_id INTEGER REFERENCES stored_images(id) ON DELETE SET NULL,
      video_url TEXT,
      published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS staff_roles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor')),
      created_at TEXT NOT NULL,
      created_by INTEGER
    );
    CREATE TABLE IF NOT EXISTS feature_flags (
      key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_garage_user ON garage_vehicles(user_id);
    CREATE INDEX IF NOT EXISTS idx_garage_photos_vehicle ON garage_vehicle_photos(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_garage_logs_vehicle ON garage_build_logs(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_build_status ON build_submissions(status);
    CREATE INDEX IF NOT EXISTS idx_build_photos_submission ON build_submission_photos(submission_id);
    CREATE INDEX IF NOT EXISTS idx_media_published ON media_items(published);
    CREATE INDEX IF NOT EXISTS idx_stored_images_owner ON stored_images(owner_user_id);
`;

const PHASE4_TABLES_POSTGRES = `
    CREATE TABLE IF NOT EXISTS stored_images (
      id SERIAL PRIMARY KEY,
      kind TEXT NOT NULL,
      owner_user_id INTEGER,
      mime TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS garage_vehicles (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      year INTEGER,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      trim TEXT,
      horsepower INTEGER,
      specs TEXT,
      modifications TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS garage_vehicle_photos (
      id SERIAL PRIMARY KEY,
      vehicle_id INTEGER NOT NULL REFERENCES garage_vehicles(id) ON DELETE CASCADE,
      image_id INTEGER NOT NULL REFERENCES stored_images(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS garage_build_logs (
      id SERIAL PRIMARY KEY,
      vehicle_id INTEGER NOT NULL REFERENCES garage_vehicles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      logged_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS build_submissions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      owner_name TEXT NOT NULL,
      instagram TEXT,
      year INTEGER,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      horsepower INTEGER,
      engine_mods TEXT NOT NULL,
      suspension TEXT NOT NULL,
      wheels_tires TEXT NOT NULL,
      build_story TEXT NOT NULL,
      future_plans TEXT NOT NULL,
      featured_date TEXT,
      publishing_permission INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS build_submission_photos (
      id SERIAL PRIMARY KEY,
      submission_id INTEGER NOT NULL REFERENCES build_submissions(id) ON DELETE CASCADE,
      image_id INTEGER NOT NULL REFERENCES stored_images(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_items (
      id SERIAL PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      caption TEXT,
      image_id INTEGER REFERENCES stored_images(id) ON DELETE SET NULL,
      video_url TEXT,
      published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS staff_roles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor')),
      created_at TEXT NOT NULL,
      created_by INTEGER
    );
    CREATE TABLE IF NOT EXISTS feature_flags (
      key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_garage_user ON garage_vehicles(user_id);
    CREATE INDEX IF NOT EXISTS idx_garage_photos_vehicle ON garage_vehicle_photos(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_garage_logs_vehicle ON garage_build_logs(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_build_status ON build_submissions(status);
    CREATE INDEX IF NOT EXISTS idx_build_photos_submission ON build_submission_photos(submission_id);
    CREATE INDEX IF NOT EXISTS idx_media_published ON media_items(published);
    CREATE INDEX IF NOT EXISTS idx_stored_images_owner ON stored_images(owner_user_id);
`;

const PHASE5_TABLES_SQLITE = `
    CREATE TABLE IF NOT EXISTS lounge_posts (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      image_id INTEGER REFERENCES stored_images(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS lounge_replies (
      id INTEGER PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES lounge_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS community_comments (
      id INTEGER PRIMARY KEY,
      target_kind TEXT NOT NULL CHECK (target_kind IN ('garage', 'spotlight')),
      target_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS dm_threads (
      id INTEGER PRIMARY KEY,
      user_low INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_high INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (user_low, user_high)
    );
    CREATE TABLE IF NOT EXISTS dm_messages (
      id INTEGER PRIMARY KEY,
      thread_id INTEGER NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read_at TEXT
    );
    CREATE TABLE IF NOT EXISTS dm_blocks (
      blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id)
    );
    CREATE TABLE IF NOT EXISTS community_reports (
      id INTEGER PRIMARY KEY,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_kind TEXT NOT NULL CHECK (target_kind IN ('lounge_post', 'lounge_reply', 'comment', 'dm_thread')),
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_lounge_posts_created ON lounge_posts(created_at);
    CREATE INDEX IF NOT EXISTS idx_lounge_replies_post ON lounge_replies(post_id);
    CREATE INDEX IF NOT EXISTS idx_comments_target ON community_comments(target_kind, target_id);
    CREATE INDEX IF NOT EXISTS idx_dm_messages_thread ON dm_messages(thread_id);
    CREATE INDEX IF NOT EXISTS idx_dm_threads_low ON dm_threads(user_low);
    CREATE INDEX IF NOT EXISTS idx_dm_threads_high ON dm_threads(user_high);
    CREATE INDEX IF NOT EXISTS idx_reports_status ON community_reports(status);
    CREATE TABLE IF NOT EXISTS nsfw_filter_events (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      surface TEXT NOT NULL,
      snippet TEXT NOT NULL,
      match_kind TEXT NOT NULL,
      match_value TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_nsfw_filter_events_status ON nsfw_filter_events(status);
    CREATE INDEX IF NOT EXISTS idx_nsfw_filter_events_user ON nsfw_filter_events(user_id);
`;

const PHASE5_TABLES_POSTGRES = `
    CREATE TABLE IF NOT EXISTS lounge_posts (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      image_id INTEGER REFERENCES stored_images(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS lounge_replies (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES lounge_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS community_comments (
      id SERIAL PRIMARY KEY,
      target_kind TEXT NOT NULL CHECK (target_kind IN ('garage', 'spotlight')),
      target_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS dm_threads (
      id SERIAL PRIMARY KEY,
      user_low INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_high INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (user_low, user_high)
    );
    CREATE TABLE IF NOT EXISTS dm_messages (
      id SERIAL PRIMARY KEY,
      thread_id INTEGER NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read_at TEXT
    );
    CREATE TABLE IF NOT EXISTS dm_blocks (
      blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id)
    );
    CREATE TABLE IF NOT EXISTS community_reports (
      id SERIAL PRIMARY KEY,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_kind TEXT NOT NULL CHECK (target_kind IN ('lounge_post', 'lounge_reply', 'comment', 'dm_thread')),
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_lounge_posts_created ON lounge_posts(created_at);
    CREATE INDEX IF NOT EXISTS idx_lounge_replies_post ON lounge_replies(post_id);
    CREATE INDEX IF NOT EXISTS idx_comments_target ON community_comments(target_kind, target_id);
    CREATE INDEX IF NOT EXISTS idx_dm_messages_thread ON dm_messages(thread_id);
    CREATE INDEX IF NOT EXISTS idx_dm_threads_low ON dm_threads(user_low);
    CREATE INDEX IF NOT EXISTS idx_dm_threads_high ON dm_threads(user_high);
    CREATE INDEX IF NOT EXISTS idx_reports_status ON community_reports(status);
    CREATE TABLE IF NOT EXISTS nsfw_filter_events (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      surface TEXT NOT NULL,
      snippet TEXT NOT NULL,
      match_kind TEXT NOT NULL,
      match_value TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_nsfw_filter_events_status ON nsfw_filter_events(status);
    CREATE INDEX IF NOT EXISTS idx_nsfw_filter_events_user ON nsfw_filter_events(user_id);
`;

const SPONSORSHIP_TABLES_SQLITE = `
    CREATE TABLE IF NOT EXISTS sponsorship_applications (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      tier TEXT NOT NULL CHECK (tier IN ('ambassador', 'product', 'event')),
      instagram TEXT,
      tiktok TEXT,
      youtube TEXT,
      location TEXT NOT NULL,
      details TEXT NOT NULL,
      pitch TEXT NOT NULL,
      conduct_agreed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'approved', 'declined')),
      admin_notes TEXT,
      user_id INTEGER,
      ip_hash TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sponsorship_status ON sponsorship_applications(status);
    CREATE INDEX IF NOT EXISTS idx_sponsorship_created ON sponsorship_applications(created_at);
    CREATE INDEX IF NOT EXISTS idx_sponsorship_email ON sponsorship_applications(email);
`;

const SPONSORSHIP_TABLES_POSTGRES = `
    CREATE TABLE IF NOT EXISTS sponsorship_applications (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      tier TEXT NOT NULL CHECK (tier IN ('ambassador', 'product', 'event')),
      instagram TEXT,
      tiktok TEXT,
      youtube TEXT,
      location TEXT NOT NULL,
      details TEXT NOT NULL,
      pitch TEXT NOT NULL,
      conduct_agreed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'approved', 'declined')),
      admin_notes TEXT,
      user_id INTEGER,
      ip_hash TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sponsorship_status ON sponsorship_applications(status);
    CREATE INDEX IF NOT EXISTS idx_sponsorship_created ON sponsorship_applications(created_at);
    CREATE INDEX IF NOT EXISTS idx_sponsorship_email ON sponsorship_applications(email);
`;

const FEATURE_FLAG_SEED: Array<[string, string]> = [
  ["oti_media_bookings", "OTI Media Bookings"],
  ["oti_angels", "OTI Angels"],
  ["sfbs_performance", "SFBS Performance"],
  ["oti_vip_memberships", "OTI VIP Memberships"],
  ["brand_ambassadors", "Brand Ambassadors"],
  ["sponsorship_applications", "Sponsorship Applications"],
  ["vendor_portals", "Vendor Portals"],
  ["automotive_detailing", "Automotive Detailing"],
  ["exclusive_collections", "Exclusive Collections"],
  ["customer_loyalty_rewards", "Customer Loyalty Rewards"],
];

async function seedFeatureFlags(sql: SqlClient) {
  for (const [key, label] of FEATURE_FLAG_SEED) {
    await sql.run(
      `INSERT INTO feature_flags (key, label, enabled) VALUES (?, ?, 0)
       ON CONFLICT(key) DO UPDATE SET label = excluded.label`,
      [key, label],
    );
  }
}

async function migrate(sql: SqlClient) {
  if (usingPostgres()) {
    await sql.exec(POSTGRES_SCHEMA);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS featured INTEGER NOT NULL DEFAULT 0`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS published INTEGER NOT NULL DEFAULT 1`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS capacity INTEGER`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS admission_type TEXT NOT NULL DEFAULT 'free'`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS ga_price_cents INTEGER`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS vip_price_cents INTEGER`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS ga_label TEXT`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS vip_label TEXT`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS vendor_registration_open INTEGER NOT NULL DEFAULT 0`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS rules TEXT`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS canceled_at TEXT`);
    await sql.exec(`ALTER TABLE events ADD COLUMN IF NOT EXISTS cancel_message TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS event_reminders_opt_out INTEGER NOT NULL DEFAULT 0`);
    await sql.exec(`ALTER TABLE rsvps ADD COLUMN IF NOT EXISTS reminder_sent_at TEXT`);
    await sql.exec(`ALTER TABLE rsvps ADD COLUMN IF NOT EXISTS checkin_token TEXT`);
    await sql.exec(`ALTER TABLE rsvps ADD COLUMN IF NOT EXISTS checked_in_at TEXT`);
    await sql.exec(`
      CREATE TABLE IF NOT EXISTS event_notification_subscribers (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL
      )
    `);
    await sql.exec(PHASE3_TABLES_POSTGRES);
    await sql.exec(PHASE2_TABLES_POSTGRES);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_image_id INTEGER`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS instagram TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS tiktok TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS youtube TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS website TEXT`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_public INTEGER NOT NULL DEFAULT 0`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS notify_products INTEGER NOT NULL DEFAULT 1`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TEXT`);
    await sql.exec(PHASE4_TABLES_POSTGRES);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS accepts_dms INTEGER NOT NULL DEFAULT 1`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS community_muted INTEGER NOT NULL DEFAULT 0`);
    await sql.exec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS affiliation_badge TEXT`);
    await sql.exec(PHASE5_TABLES_POSTGRES);
    await sql.exec(SPONSORSHIP_TABLES_POSTGRES);
    await sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)`);
    await sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_rsvps_checkin_token ON rsvps(checkin_token)`);
    await seedFeatureFlags(sql);
    return;
  }
  await sql.exec(SQLITE_SCHEMA);
  await sqliteAddColumn(sql, "events", "featured", "INTEGER NOT NULL DEFAULT 0");
  await sqliteAddColumn(sql, "events", "published", "INTEGER NOT NULL DEFAULT 1");
  await sqliteAddColumn(sql, "events", "capacity", "INTEGER");
  await sqliteAddColumn(sql, "events", "admission_type", "TEXT NOT NULL DEFAULT 'free'");
  await sqliteAddColumn(sql, "events", "ga_price_cents", "INTEGER");
  await sqliteAddColumn(sql, "events", "vip_price_cents", "INTEGER");
  await sqliteAddColumn(sql, "events", "ga_label", "TEXT");
  await sqliteAddColumn(sql, "events", "vip_label", "TEXT");
  await sqliteAddColumn(sql, "events", "vendor_registration_open", "INTEGER NOT NULL DEFAULT 0");
  await sqliteAddColumn(sql, "events", "rules", "TEXT");
  await sqliteAddColumn(sql, "events", "canceled_at", "TEXT");
  await sqliteAddColumn(sql, "events", "cancel_message", "TEXT");
  await sqliteAddColumn(sql, "users", "event_reminders_opt_out", "INTEGER NOT NULL DEFAULT 0");
  await sqliteAddColumn(sql, "rsvps", "reminder_sent_at", "TEXT");
  await sqliteAddColumn(sql, "rsvps", "checkin_token", "TEXT");
  await sqliteAddColumn(sql, "rsvps", "checked_in_at", "TEXT");
  await sql.exec(`
    CREATE TABLE IF NOT EXISTS event_notification_subscribers (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    )
  `);
  await sql.exec(PHASE3_TABLES_SQLITE);
  await sql.exec(PHASE2_TABLES_SQLITE);
  await sqliteAddColumn(sql, "users", "username", "TEXT");
  await sqliteAddColumn(sql, "users", "display_name", "TEXT");
  await sqliteAddColumn(sql, "users", "bio", "TEXT");
  await sqliteAddColumn(sql, "users", "avatar_image_id", "INTEGER");
  await sqliteAddColumn(sql, "users", "instagram", "TEXT");
  await sqliteAddColumn(sql, "users", "tiktok", "TEXT");
  await sqliteAddColumn(sql, "users", "youtube", "TEXT");
  await sqliteAddColumn(sql, "users", "website", "TEXT");
  await sqliteAddColumn(sql, "users", "profile_public", "INTEGER NOT NULL DEFAULT 0");
  await sqliteAddColumn(sql, "users", "notify_products", "INTEGER NOT NULL DEFAULT 1");
  await sqliteAddColumn(sql, "users", "deleted_at", "TEXT");
  await sql.exec(PHASE4_TABLES_SQLITE);
  await sqliteAddColumn(sql, "users", "accepts_dms", "INTEGER NOT NULL DEFAULT 1");
  await sqliteAddColumn(sql, "users", "community_muted", "INTEGER NOT NULL DEFAULT 0");
  await sqliteAddColumn(sql, "users", "affiliation_badge", "TEXT");
  await sql.exec(PHASE5_TABLES_SQLITE);
  await sql.exec(SPONSORSHIP_TABLES_SQLITE);
  await sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)`);
  await sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_rsvps_checkin_token ON rsvps(checkin_token)`);
  await seedFeatureFlags(sql);
}

async function seedProductsIfEmpty(sql: SqlClient) {
  const count = await sql.one<{ n: number | string }>(`SELECT COUNT(*) AS n FROM products`);
  if (num(count?.n) > 0) return;
  const catalog = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "catalog.json"), "utf8")) as CatalogProduct[];
  const usedSkus = new Set<string>();
  await withTransaction(async (tx) => {
    for (const product of catalog) {
      const productId = await tx.insert(
        `INSERT INTO products (slug, name, description, category, image, featured, source_url) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [product.slug, product.name, product.description, product.category, product.image, product.featured ? 1 : 0, product.sourceUrl],
      );
      for (const [index, variant] of product.variants.entries()) {
        let sku = variant.sku || `${product.slug}-${index + 1}`;
        while (usedSkus.has(sku)) sku = `${sku}-${index + 1}`;
        usedSkus.add(sku);
        await tx.run(`INSERT INTO variants (product_id, sku, color, size, size_name, price_cents) VALUES (?, ?, ?, ?, ?, ?)`, [
          productId,
          sku,
          variant.color,
          variant.size,
          variant.sizeName,
          variant.priceCents,
        ]);
      }
    }
  });
}

async function retireSeededSampleEvents(sql: SqlClient) {
  const placeholders = SEEDED_SAMPLE_SLUGS.map(() => "?").join(", ");
  const rows = await sql.all<{ id: number | string }>(`SELECT id FROM events WHERE slug IN (${placeholders})`, SEEDED_SAMPLE_SLUGS);
  if (rows.length === 0) return;
  await withTransaction(async (tx) => {
    for (const row of rows) {
      await tx.run(`DELETE FROM rsvps WHERE event_id = ?`, [num(row.id)]);
      await tx.run(`DELETE FROM events WHERE id = ?`, [num(row.id)]);
    }
  });
}

async function retireDemoShopper(sql: SqlClient) {
  const user = await sql.one<{ id: number }>(`SELECT id FROM users WHERE email = ?`, [RETIRED_DEMO_EMAIL]);
  if (!user) return;
  const userId = num(user.id);
  await withTransaction(async (tx) => {
    await tx.run(`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ?)`, [userId]);
    await tx.run(`DELETE FROM orders WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM rsvps WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = ?)`, [userId]);
    await tx.run(`DELETE FROM carts WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM sessions WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM users WHERE id = ?`, [userId]);
  });
}

async function initStore() {
  const sql = getSql();
  await migrate(sql);
  await seedProductsIfEmpty(sql);
  await retireSeededSampleEvents(sql);
  await retireDemoShopper(sql);
  await sql.run(`UPDATE products SET source_url = REPLACE(source_url, '™', '%E2%84%A2') WHERE source_url LIKE ?`, ["%™%"]);
}

export async function ensureStore() {
  if (!globalReady.__otiReady) {
    globalReady.__otiReady = initStore().catch((error) => {
      globalReady.__otiReady = undefined;
      throw error;
    });
  }
  await globalReady.__otiReady;
}

export async function getDb() {
  await ensureStore();
  return getSql();
}

export async function storeHealth() {
  await ensureStore();
  await pingStore();
  return { ok: true, engine: usingPostgres() ? "postgres" : "sqlite" };
}

type ProductRow = {
  id: number | string;
  slug: string;
  name: string;
  category: string;
  image: string;
  featured: number | string;
  min_price: number | string;
  max_price: number | string;
};

type VariantRow = {
  id: number | string;
  color: string | null;
  size: string | null;
  size_name: string | null;
  price_cents: number | string;
};

type EventRow = {
  id: number | string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  location_name: string;
  location_detail: string;
  flyer: string;
  is_sample: number | string;
  featured: number | string;
  published?: number | string | null;
  capacity?: number | string | null;
  admission_type?: string | null;
  ga_price_cents?: number | string | null;
  vip_price_cents?: number | string | null;
  ga_label?: string | null;
  vip_label?: string | null;
  vendor_registration_open?: number | string | null;
  rules?: string | null;
  canceled_at?: string | null;
  cancel_message?: string | null;
  going_count?: number | string | null;
};

function optionalInt(value: unknown) {
  if (value == null || value === "") return null;
  const parsed = num(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
}

function admissionType(value: unknown): AdmissionType {
  return value === "paid" ? "paid" : "free";
}

function mapEvent(row: EventRow): EventItem {
  const capacity = optionalInt(row.capacity);
  const goingCount = num(row.going_count);
  return {
    id: num(row.id),
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    description: row.description,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    locationName: row.location_name,
    locationDetail: row.location_detail,
    flyer: row.flyer,
    isSample: flag(row.is_sample),
    featured: flag(row.featured),
    published: row.published == null ? true : flag(row.published),
    capacity,
    admissionType: admissionType(row.admission_type),
    gaPriceCents: optionalInt(row.ga_price_cents),
    vipPriceCents: optionalInt(row.vip_price_cents),
    gaLabel: row.ga_label?.trim() || null,
    vipLabel: row.vip_label?.trim() || null,
    vendorRegistrationOpen: flag(row.vendor_registration_open),
    rules: row.rules?.trim() || null,
    canceledAt: row.canceled_at ? asIso(row.canceled_at) || row.canceled_at : null,
    cancelMessage: row.cancel_message?.trim() || null,
    goingCount,
    remainingSpots: capacity == null ? null : Math.max(0, capacity - goingCount),
  };
}

const EVENT_SELECT = `
  SELECT e.*,
         (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.status = 'going') AS going_count
  FROM events e
`;

const PUBLIC_EVENT_WHERE = `e.is_sample = 0 AND COALESCE(e.published, 1) = 1`;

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
  item_id: number | string;
  qty: number | string;
  variant_id: number | string;
  price_cents: number | string;
  color: string | null;
  size: string | null;
  name: string;
  slug: string;
  image: string;
};

function mapLine(row: CartRow): CartLine {
  return {
    itemId: num(row.item_id),
    variantId: num(row.variant_id),
    qty: num(row.qty),
    priceCents: num(row.price_cents),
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

export async function listProducts(): Promise<ProductSummary[]> {
  const sql = await getDb();
  const rows = await sql.all<ProductRow>(
    `SELECT p.id, p.slug, p.name, p.category, p.image, p.featured,
            MIN(v.price_cents) AS min_price, MAX(v.price_cents) AS max_price
     FROM products p
     JOIN variants v ON v.product_id = p.id
     GROUP BY p.id
     ORDER BY p.id`,
  );
  return rows.map((row) => ({
    id: num(row.id),
    slug: row.slug,
    name: row.name,
    category: row.category,
    image: row.image,
    featured: flag(row.featured),
    minPriceCents: num(row.min_price),
    maxPriceCents: num(row.max_price),
  }));
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  const sql = await getDb();
  const product = await sql.one<{
    id: number | string;
    slug: string;
    name: string;
    description: string;
    category: string;
    image: string;
    source_url: string;
  }>(`SELECT id, slug, name, description, category, image, source_url FROM products WHERE slug = ?`, [slug]);
  if (!product) return null;
  const variants = (
    await sql.all<VariantRow>(`SELECT id, color, size, size_name, price_cents FROM variants WHERE product_id = ? ORDER BY id`, [num(product.id)])
  ).map(
    (variant): ProductVariant => ({
      id: num(variant.id),
      color: variant.color,
      size: variant.size,
      sizeName: variant.size_name,
      priceCents: num(variant.price_cents),
    }),
  );
  return {
    id: num(product.id),
    slug: product.slug,
    name: product.name,
    description: product.description,
    category: product.category,
    image: product.image,
    sourceUrl: product.source_url,
    variants,
  };
}

export async function listEvents(): Promise<EventItem[]> {
  const sql = await getDb();
  return (await sql.all<EventRow>(`${EVENT_SELECT} WHERE ${PUBLIC_EVENT_WHERE} ORDER BY e.featured DESC, e.starts_at ASC`)).map(mapEvent);
}

export async function listUpcomingEvents(): Promise<EventItem[]> {
  const sql = await getDb();
  return (
    await sql.all<EventRow>(
      `${EVENT_SELECT} WHERE ${PUBLIC_EVENT_WHERE} AND e.canceled_at IS NULL AND e.starts_at > ? ORDER BY e.featured DESC, e.starts_at ASC`,
      [now()],
    )
  ).map(mapEvent);
}

export async function listPastEvents(): Promise<EventItem[]> {
  const sql = await getDb();
  return (
    await sql.all<EventRow>(
      `${EVENT_SELECT} WHERE ${PUBLIC_EVENT_WHERE} AND (e.starts_at <= ? OR e.canceled_at IS NOT NULL) ORDER BY e.starts_at DESC`,
      [now()],
    )
  ).map(mapEvent);
}

export async function hasUpcomingPublishedEvent(): Promise<boolean> {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string }>(
    `SELECT id FROM events WHERE is_sample = 0 AND COALESCE(published, 1) = 1 AND canceled_at IS NULL AND starts_at > ? LIMIT 1`,
    [now()],
  );
  return Boolean(row);
}

export async function getEventBySlug(slug: string): Promise<EventItem | null> {
  const sql = await getDb();
  const row = await sql.one<EventRow>(`${EVENT_SELECT} WHERE e.slug = ? AND ${PUBLIC_EVENT_WHERE}`, [slug]);
  return row ? mapEvent(row) : null;
}

export async function getNextEvent(): Promise<EventItem | null> {
  const sql = await getDb();
  const upcomingReal = await sql.one<EventRow>(
    `${EVENT_SELECT} WHERE e.starts_at > ? AND ${PUBLIC_EVENT_WHERE} AND e.canceled_at IS NULL ORDER BY e.featured DESC, e.starts_at ASC LIMIT 1`,
    [now()],
  );
  return upcomingReal ? mapEvent(upcomingReal) : null;
}

export async function findAuthUser(email: string): Promise<AuthUser | null> {
  const sql = await getDb();
  const row = await sql.one<AuthUser & { id: number | string; deleted_at?: string | null }>(
    `SELECT id, name, email, password_hash, deleted_at FROM users WHERE email = ?`,
    [email],
  );
  if (!row || row.deleted_at) return null;
  return { id: num(row.id), name: row.name, email: row.email, password_hash: row.password_hash };
}

export async function insertUser(name: string, email: string, passwordHash: string): Promise<PublicUser> {
  const sql = await getDb();
  try {
    const id = await sql.insert(`INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)`, [
      name,
      email,
      passwordHash,
      now(),
    ]);
    return { id, name, email };
  } catch (error) {
    if (isUniqueViolation(error)) throw new StoreError(409, "An account with that email already exists. Log in instead.");
    throw error;
  }
}

export async function createSession(userId: number) {
  const sql = await getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 30 * 86400000).toISOString();
  await sql.run(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`, [token, userId, expires]);
  return token;
}

export async function getUserBySession(token: string): Promise<PublicUser | null> {
  const sql = await getDb();
  const row = await sql.one<PublicUser & { expires_at: string; id: number | string; deleted_at?: string | null }>(
    `SELECT u.id, u.name, u.email, s.expires_at, u.deleted_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token],
  );
  if (!row || row.deleted_at) return null;
  if (row.expires_at < now()) {
    await sql.run(`DELETE FROM sessions WHERE token = ?`, [token]);
    return null;
  }
  return { id: num(row.id), name: row.name, email: row.email };
}

export async function deleteSession(token: string) {
  const sql = await getDb();
  await sql.run(`DELETE FROM sessions WHERE token = ?`, [token]);
}

async function findCartId(sql: SqlClient, owner: Owner) {
  if (owner.userId) return num((await sql.one<{ id: number | string }>(`SELECT id FROM carts WHERE user_id = ?`, [owner.userId]))?.id, 0) || null;
  if (owner.guestToken) {
    return num((await sql.one<{ id: number | string }>(`SELECT id FROM carts WHERE guest_token = ?`, [owner.guestToken]))?.id, 0) || null;
  }
  return null;
}

async function snapshot(sql: SqlClient, cartId: number | null): Promise<CartSnapshot> {
  if (!cartId) return emptyCart();
  const items = (await sql.all<CartRow>(CART_SQL, [cartId])).map(mapLine);
  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  return { items, subtotalCents, count };
}

export async function readCart(owner: Owner): Promise<CartSnapshot> {
  const sql = await getDb();
  return snapshot(sql, await findCartId(sql, owner));
}

async function ensureCart(sql: SqlClient, owner: Owner) {
  const existing = await findCartId(sql, owner);
  if (existing) return existing;
  if (!owner.userId && !owner.guestToken) throw new StoreError(400, "Refresh the page and try the bag again.");
  return sql.insert(`INSERT INTO carts (user_id, guest_token, updated_at) VALUES (?, ?, ?)`, [
    owner.userId,
    owner.userId ? null : owner.guestToken,
    now(),
  ]);
}

export async function addToCart(owner: Owner, variantId: number, qty: number) {
  const sql = await getDb();
  const variant = await sql.one<{ id: number }>(`SELECT id FROM variants WHERE id = ?`, [variantId]);
  if (!variant) throw new StoreError(404, "That style is no longer in the shop.");
  const cartId = await ensureCart(sql, owner);
  const existing = await sql.one<{ id: number | string; qty: number | string }>(
    `SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?`,
    [cartId, variantId],
  );
  let notice: string | undefined;
  if (existing) {
    const next = num(existing.qty) + qty;
    const capped = Math.min(10, next);
    if (next > 10) notice = "You can hold 10 of each style in the bag.";
    await sql.run(`UPDATE cart_items SET qty = ? WHERE id = ?`, [capped, num(existing.id)]);
  } else {
    const capped = Math.min(10, qty);
    if (qty > 10) notice = "You can hold 10 of each style in the bag.";
    await sql.run(`INSERT INTO cart_items (cart_id, variant_id, qty) VALUES (?, ?, ?)`, [cartId, variantId, capped]);
  }
  await sql.run(`UPDATE carts SET updated_at = ? WHERE id = ?`, [now(), cartId]);
  return { cart: await snapshot(sql, cartId), notice };
}

async function ownedItem(sql: SqlClient, owner: Owner, itemId: number) {
  if (owner.userId) {
    return sql.one<{ id: number | string; cart_id: number | string }>(
      `SELECT ci.id, ci.cart_id FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.user_id = ?`,
      [itemId, owner.userId],
    );
  }
  if (!owner.guestToken) return undefined;
  return sql.one<{ id: number | string; cart_id: number | string }>(
    `SELECT ci.id, ci.cart_id FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.guest_token = ?`,
    [itemId, owner.guestToken],
  );
}

export async function updateCartItem(owner: Owner, itemId: number, qty: number) {
  const sql = await getDb();
  const item = await ownedItem(sql, owner, itemId);
  if (!item) throw new StoreError(404, "That item isn't in your bag.");
  await sql.run(`UPDATE cart_items SET qty = ? WHERE id = ?`, [qty, itemId]);
  await sql.run(`UPDATE carts SET updated_at = ? WHERE id = ?`, [now(), num(item.cart_id)]);
  return snapshot(sql, num(item.cart_id));
}

export async function removeCartItem(owner: Owner, itemId: number) {
  const sql = await getDb();
  const item = await ownedItem(sql, owner, itemId);
  if (!item) throw new StoreError(404, "That item isn't in your bag.");
  await sql.run(`DELETE FROM cart_items WHERE id = ?`, [itemId]);
  await sql.run(`UPDATE carts SET updated_at = ? WHERE id = ?`, [now(), num(item.cart_id)]);
  return snapshot(sql, num(item.cart_id));
}

export async function mergeGuestCart(userId: number, guestToken: string | null) {
  if (!guestToken) return;
  const sql = await getDb();
  const guest = await sql.one<{ id: number | string }>(`SELECT id FROM carts WHERE guest_token = ?`, [guestToken]);
  if (!guest) return;
  const userCartId = await ensureCart(sql, { userId, guestToken: null });
  const items = await sql.all<{ variant_id: number | string; qty: number | string }>(`SELECT variant_id, qty FROM cart_items WHERE cart_id = ?`, [
    num(guest.id),
  ]);
  await withTransaction(async (tx) => {
    for (const item of items) {
      const existing = await tx.one<{ id: number | string; qty: number | string }>(
        `SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?`,
        [userCartId, num(item.variant_id)],
      );
      if (existing) {
        await tx.run(`UPDATE cart_items SET qty = ? WHERE id = ?`, [Math.min(10, num(existing.qty) + num(item.qty)), num(existing.id)]);
      } else {
        await tx.run(`INSERT INTO cart_items (cart_id, variant_id, qty) VALUES (?, ?, ?)`, [userCartId, num(item.variant_id), Math.min(10, num(item.qty))]);
      }
    }
    await tx.run(`DELETE FROM carts WHERE id = ?`, [num(guest.id)]);
  });
}

export async function getRsvp(userId: number, eventId: number): Promise<RsvpStatus | null> {
  const sql = await getDb();
  const row = await sql.one<{ status: RsvpStatus }>(`SELECT status FROM rsvps WHERE user_id = ? AND event_id = ?`, [userId, eventId]);
  return row?.status ?? null;
}

export async function getRsvpPass(userId: number, eventId: number) {
  const sql = await getDb();
  return sql.one<{ status: RsvpStatus; checkin_token: string | null; checked_in_at: string | null }>(
    `SELECT status, checkin_token, checked_in_at FROM rsvps WHERE user_id = ? AND event_id = ?`,
    [userId, eventId],
  );
}

export async function listUserRsvps(userId: number): Promise<SavedRsvp[]> {
  const sql = await getDb();
  const rows = await sql.all<EventRow & { status: RsvpStatus; checkin_token: string | null; checked_in_at: string | null }>(
    `SELECT e.*, r.status, r.checkin_token, r.checked_in_at,
            (SELECT COUNT(*) FROM rsvps going WHERE going.event_id = e.id AND going.status = 'going') AS going_count
     FROM rsvps r JOIN events e ON e.id = r.event_id
     WHERE r.user_id = ? AND e.is_sample = 0
     ORDER BY e.starts_at ASC`,
    [userId],
  );
  return rows.map((row) => ({
    status: row.status,
    event: mapEvent(row),
    checkinToken: row.checkin_token,
    checkedInAt: row.checked_in_at ? asIso(row.checked_in_at) || row.checked_in_at : null,
  }));
}

async function goingCount(sql: SqlClient, eventId: number) {
  const row = await sql.one<{ n: number | string }>(`SELECT COUNT(*) AS n FROM rsvps WHERE event_id = ? AND status = 'going'`, [eventId]);
  return num(row?.n);
}

async function ensureCheckinToken(sql: SqlClient, userId: number, eventId: number) {
  const existing = await sql.one<{ checkin_token: string | null }>(
    `SELECT checkin_token FROM rsvps WHERE user_id = ? AND event_id = ?`,
    [userId, eventId],
  );
  if (existing?.checkin_token) return existing.checkin_token;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const token = `OTI-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
    try {
      await sql.run(`UPDATE rsvps SET checkin_token = ? WHERE user_id = ? AND event_id = ? AND checkin_token IS NULL`, [token, userId, eventId]);
      const saved = await sql.one<{ checkin_token: string | null }>(
        `SELECT checkin_token FROM rsvps WHERE user_id = ? AND event_id = ?`,
        [userId, eventId],
      );
      if (saved?.checkin_token) return saved.checkin_token;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new StoreError(500, "Could not create a check-in pass. Try again.");
}

export async function setRsvp(userId: number, eventId: number, status: RsvpStatus | "none") {
  const sql = await getDb();
  const event = await sql.one<{
    id: number;
    is_sample: number | string;
    published: number | string | null;
    canceled_at: string | null;
    capacity: number | string | null;
  }>(`SELECT id, is_sample, published, canceled_at, capacity FROM events WHERE id = ?`, [eventId]);
  if (!event || flag(event.is_sample) || (event.published != null && !flag(event.published))) {
    throw new StoreError(404, "That event could not be found.");
  }
  if (event.canceled_at) throw new StoreError(409, "This event was canceled.");
  if (status === "none") {
    await sql.run(`DELETE FROM rsvps WHERE user_id = ? AND event_id = ?`, [userId, eventId]);
    return null;
  }
  const current = await sql.one<{ status: RsvpStatus }>(`SELECT status FROM rsvps WHERE user_id = ? AND event_id = ?`, [userId, eventId]);
  if (status === "going") {
    const capacity = optionalInt(event.capacity);
    if (capacity != null && current?.status !== "going") {
      const going = await goingCount(sql, eventId);
      if (going >= capacity) {
        throw new StoreError(409, "This event is full. Join the waitlist and we will keep your name on file.");
      }
    }
  }
  await sql.run(
    `INSERT INTO rsvps (user_id, event_id, status, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, event_id) DO UPDATE SET status = excluded.status, created_at = excluded.created_at`,
    [userId, eventId, status, now()],
  );
  if (status === "going") await ensureCheckinToken(sql, userId, eventId);
  return status;
}

async function makePublicId(sql: SqlClient) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let id = "OTI-";
    for (const byte of bytes) id += alphabet[byte % alphabet.length];
    const existing = await sql.one<{ id: number }>(`SELECT id FROM orders WHERE public_id = ?`, [id]);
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
  subtotal_cents: number | string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  ship_line1: string;
  ship_city: string;
  ship_state: string;
  ship_zip: string;
  id: number | string;
};

async function mapOrder(sql: SqlClient, row: OrderRow): Promise<OrderDetail> {
  const items = (
    await sql.all<{
      product_name: string;
      variant_label: string;
      image: string | null;
      unit_price_cents: number | string;
      qty: number | string;
    }>(`SELECT product_name, variant_label, image, unit_price_cents, qty FROM order_items WHERE order_id = ? ORDER BY id`, [num(row.id)])
  ).map(
    (item): OrderItem => ({
      productName: item.product_name,
      variantLabel: item.variant_label,
      image: item.image,
      unitPriceCents: num(item.unit_price_cents),
      qty: num(item.qty),
    }),
  );
  return {
    publicId: row.public_id,
    createdAt: row.created_at,
    status: row.status,
    paymentProvider: row.payment_provider,
    paymentStatus: row.payment_status,
    paymentNote: row.payment_note,
    subtotalCents: num(row.subtotal_cents),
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

export async function placeOrder(userId: number, contact: ContactInput, payment: PaymentSnapshot): Promise<OrderDetail> {
  const sql = await getDb();
  const cartId = await findCartId(sql, { userId, guestToken: null });
  const lines = cartId ? await sql.all<CartRow>(CART_SQL, [cartId]) : [];
  if (!cartId || lines.length === 0) throw new StoreError(400, "Your bag is empty.");
  const subtotal = lines.reduce((sum, line) => sum + num(line.price_cents) * num(line.qty), 0);
  const publicId = await makePublicId(sql);
  const created = now();
  const orderId = await withTransaction(async (tx) => {
    const id = await tx.insert(
      `INSERT INTO orders (
          public_id, user_id, status, payment_provider, payment_status, payment_note, subtotal_cents,
          contact_name, contact_email, contact_phone, ship_line1, ship_city, ship_state, ship_zip, created_at
        ) VALUES (?, ?, 'placed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
      ],
    );
    for (const line of lines) {
      await tx.run(
        `INSERT INTO order_items (order_id, variant_id, product_name, variant_label, image, unit_price_cents, qty)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, num(line.variant_id), line.name, variantLabel(line), line.image, num(line.price_cents), num(line.qty)],
      );
    }
    await tx.run(`DELETE FROM cart_items WHERE cart_id = ?`, [cartId]);
    return id;
  });
  const row = await sql.one<OrderRow>(`SELECT * FROM orders WHERE id = ?`, [orderId]);
  if (!row) throw new StoreError(500, "Could not place the order. Try again.");
  return mapOrder(sql, row);
}

export async function listOrders(userId: number): Promise<OrderSummary[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    public_id: string;
    created_at: string;
    subtotal_cents: number | string;
    payment_status: string;
    payment_provider: string;
    item_count: number | string | null;
  }>(
    `SELECT o.public_id, o.created_at, o.subtotal_cents, o.payment_status, o.payment_provider,
            (SELECT SUM(qty) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
     FROM orders o WHERE o.user_id = ? ORDER BY o.id DESC`,
    [userId],
  );
  return rows.map((row) => ({
    publicId: row.public_id,
    createdAt: row.created_at,
    subtotalCents: num(row.subtotal_cents),
    paymentStatus: row.payment_status,
    paymentProvider: row.payment_provider,
    itemCount: num(row.item_count),
  }));
}

export async function getOrderForUser(userId: number, publicId: string): Promise<OrderDetail | null> {
  const sql = await getDb();
  const row = await sql.one<OrderRow>(`SELECT * FROM orders WHERE user_id = ? AND public_id = ?`, [userId, publicId]);
  return row ? mapOrder(sql, row) : null;
}

function slugify(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "event";
}

async function uniqueSlug(sql: SqlClient, title: string, ignoreId?: number) {
  const base = slugify(title);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const existing = await sql.one<{ id: number | string }>(`SELECT id FROM events WHERE slug = ?`, [slug]);
    if (!existing || (ignoreId && num(existing.id) === ignoreId)) return slug;
  }
  return `${base}-${crypto.randomBytes(3).toString("hex")}`;
}

function eventParams(input: EventInput, slug: string): SqlParam[] {
  return [
    slug,
    input.title,
    input.summary,
    input.description,
    input.startsAt,
    input.endsAt,
    input.locationName,
    input.locationDetail,
    input.flyer || DEFAULT_FLYER,
    input.isSample ? 1 : 0,
    input.featured ? 1 : 0,
    input.published ? 1 : 0,
    input.capacity,
    input.admissionType,
    input.gaPriceCents,
    input.vipPriceCents,
    input.gaLabel,
    input.vipLabel,
    input.vendorRegistrationOpen ? 1 : 0,
    input.rules,
  ];
}

export async function listEventAttendees(eventId: number): Promise<AdminAttendee[]> {
  const sql = await getDb();
  const event = await sql.one<{ id: number | string }>(`SELECT id FROM events WHERE id = ?`, [eventId]);
  if (!event) throw new StoreError(404, "That event could not be found.");
  const rows = await sql.all<{
    user_id: number | string;
    name: string;
    email: string;
    status: RsvpStatus;
    created_at: string | Date;
    checkin_token: string | null;
    checked_in_at: string | null;
  }>(
    `SELECT u.id AS user_id, u.name, u.email, r.status, r.created_at, r.checkin_token, r.checked_in_at
     FROM rsvps r
     JOIN users u ON u.id = r.user_id
     WHERE r.event_id = ?
     ORDER BY CASE r.status WHEN 'going' THEN 0 ELSE 1 END, r.created_at ASC, u.name ASC`,
    [eventId],
  );
  return rows.map((row) => ({
    userId: num(row.user_id),
    name: row.name,
    email: row.email,
    status: row.status,
    rsvpedAt: asIso(row.created_at),
    checkinToken: row.checkin_token,
    checkedInAt: row.checked_in_at ? asIso(row.checked_in_at) || String(row.checked_in_at) : null,
  }));
}

export async function listAdminEvents(): Promise<AdminEvent[]> {
  const sql = await getDb();
  const rows = await sql.all<
    EventRow & {
      going_count: number | string | null;
      interested_count: number | string | null;
      waitlist_count: number | string | null;
      vendor_count: number | string | null;
      gallery_count: number | string | null;
      checked_in_count: number | string | null;
    }
  >(
    `SELECT e.*,
            (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.status = 'going') AS going_count,
            (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.status = 'interested') AS interested_count,
            (SELECT COUNT(*) FROM event_waitlist w WHERE w.event_id = e.id) AS waitlist_count,
            (SELECT COUNT(*) FROM event_vendor_applications v WHERE v.event_id = e.id) AS vendor_count,
            (SELECT COUNT(*) FROM event_gallery_images g WHERE g.event_id = e.id) AS gallery_count,
            (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.checked_in_at IS NOT NULL) AS checked_in_count
     FROM events e
     ORDER BY e.starts_at ASC`,
  );
  return rows.map((row) => ({
    ...mapEvent(row),
    goingCount: num(row.going_count),
    interestedCount: num(row.interested_count),
    waitlistCount: num(row.waitlist_count),
    vendorCount: num(row.vendor_count),
    galleryCount: num(row.gallery_count),
    checkedInCount: num(row.checked_in_count),
  }));
}

export async function createEvent(input: EventInput): Promise<AdminEvent> {
  const sql = await getDb();
  const slug = await uniqueSlug(sql, input.title);
  try {
    const id = await sql.insert(
      `INSERT INTO events (
          slug, title, summary, description, starts_at, ends_at, location_name, location_detail, flyer, is_sample, featured,
          published, capacity, admission_type, ga_price_cents, vip_price_cents, ga_label, vip_label, vendor_registration_open, rules
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      eventParams(input, slug),
    );
    const created = (await listAdminEvents()).find((event) => event.id === id);
    if (!created) throw new StoreError(500, "Could not save that event.");
    return created;
  } catch (error) {
    if (isUniqueViolation(error)) throw new StoreError(409, "An event with that title already exists.");
    throw error;
  }
}

export async function updateEvent(id: number, input: EventInput): Promise<AdminEvent> {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string; slug: string }>(`SELECT id, slug FROM events WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That event could not be found.");
  await sql.run(
    `UPDATE events
     SET title = ?, summary = ?, description = ?, starts_at = ?, ends_at = ?, location_name = ?, location_detail = ?, flyer = ?, is_sample = ?, featured = ?,
         published = ?, capacity = ?, admission_type = ?, ga_price_cents = ?, vip_price_cents = ?, ga_label = ?, vip_label = ?, vendor_registration_open = ?, rules = ?
     WHERE id = ?`,
    [
      input.title,
      input.summary,
      input.description,
      input.startsAt,
      input.endsAt,
      input.locationName,
      input.locationDetail,
      input.flyer || DEFAULT_FLYER,
      input.isSample ? 1 : 0,
      input.featured ? 1 : 0,
      input.published ? 1 : 0,
      input.capacity,
      input.admissionType,
      input.gaPriceCents,
      input.vipPriceCents,
      input.gaLabel,
      input.vipLabel,
      input.vendorRegistrationOpen ? 1 : 0,
      input.rules,
      id,
    ],
  );
  const updated = (await listAdminEvents()).find((event) => event.id === id);
  if (!updated) throw new StoreError(500, "Could not update that event.");
  return updated;
}

export async function deleteEvent(id: number) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number }>(`SELECT id FROM events WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That event could not be found.");
  await sql.run(`DELETE FROM rsvps WHERE event_id = ?`, [id]);
  await sql.run(`DELETE FROM event_waitlist WHERE event_id = ?`, [id]);
  await sql.run(`DELETE FROM event_vendor_applications WHERE event_id = ?`, [id]);
  await sql.run(`DELETE FROM event_gallery_images WHERE event_id = ?`, [id]);
  await sql.run(`DELETE FROM events WHERE id = ?`, [id]);
}

export async function cancelEvent(id: number, message: string | null) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string; title: string; canceled_at: string | null }>(
    `SELECT id, title, canceled_at FROM events WHERE id = ?`,
    [id],
  );
  if (!existing) throw new StoreError(404, "That event could not be found.");
  await sql.run(`UPDATE events SET canceled_at = ?, cancel_message = ? WHERE id = ?`, [now(), message, id]);
  const attendees = await sql.all<{ name: string; email: string; status: RsvpStatus }>(
    `SELECT u.name, u.email, r.status
     FROM rsvps r JOIN users u ON u.id = r.user_id
     WHERE r.event_id = ?`,
    [id],
  );
  return {
    title: existing.title,
    alreadyCanceled: Boolean(existing.canceled_at),
    attendees: attendees.map((row) => ({ name: row.name, email: row.email, status: row.status })),
  };
}

const DUE_REMINDER_SQL = `
  SELECT r.id AS rsvp_id, r.user_id, r.event_id, u.name, u.email,
         e.slug, e.title, e.starts_at, e.location_name, e.location_detail
  FROM rsvps r
  JOIN users u ON u.id = r.user_id
  JOIN events e ON e.id = r.event_id
  WHERE r.status = 'interested'
    AND r.reminder_sent_at IS NULL
    AND COALESCE(u.event_reminders_opt_out, 0) = 0
    AND e.is_sample = 0
    AND e.starts_at > ?
    AND e.starts_at <= ?
  ORDER BY e.starts_at ASC, r.id ASC
`;

type DueReminderRow = {
  rsvp_id: number | string;
  user_id: number | string;
  event_id: number | string;
  name: string;
  email: string;
  slug: string;
  title: string;
  starts_at: string;
  location_name: string;
  location_detail: string;
};

function mapDueReminder(row: DueReminderRow): DueEventReminder {
  return {
    rsvpId: num(row.rsvp_id),
    userId: num(row.user_id),
    eventId: num(row.event_id),
    name: row.name,
    email: row.email,
    slug: row.slug,
    title: row.title,
    startsAt: asIso(row.starts_at) || row.starts_at,
    locationName: row.location_name,
    locationDetail: row.location_detail,
  };
}

export async function listDueEventReminders(nowIso: string, windowEndIso: string): Promise<DueEventReminder[]> {
  const sql = await getDb();
  const rows = await sql.all<DueReminderRow>(DUE_REMINDER_SQL, [nowIso, windowEndIso]);
  return rows.map(mapDueReminder);
}

export async function getEventReminderStats(nowIso: string, windowEndIso: string): Promise<EventReminderStats> {
  const sql = await getDb();
  const due = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n
     FROM rsvps r
     JOIN users u ON u.id = r.user_id
     JOIN events e ON e.id = r.event_id
     WHERE r.status = 'interested'
       AND r.reminder_sent_at IS NULL
       AND COALESCE(u.event_reminders_opt_out, 0) = 0
       AND e.is_sample = 0
       AND e.starts_at > ?
       AND e.starts_at <= ?`,
    [nowIso, windowEndIso],
  );
  const reminded = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n
     FROM rsvps r
     JOIN events e ON e.id = r.event_id
     WHERE r.reminder_sent_at IS NOT NULL
       AND e.is_sample = 0
       AND e.starts_at > ?
       AND e.starts_at <= ?`,
    [nowIso, windowEndIso],
  );
  const optedOut = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n
     FROM rsvps r
     JOIN users u ON u.id = r.user_id
     JOIN events e ON e.id = r.event_id
     WHERE r.status = 'interested'
       AND COALESCE(u.event_reminders_opt_out, 0) = 1
       AND e.is_sample = 0
       AND e.starts_at > ?
       AND e.starts_at <= ?`,
    [nowIso, windowEndIso],
  );
  return { due: num(due?.n), reminded: num(reminded?.n), optedOut: num(optedOut?.n) };
}

export async function claimEventReminder(rsvpId: number, sentAt: string) {
  const sql = await getDb();
  const result = await sql.run(
    `UPDATE rsvps
     SET reminder_sent_at = ?
     WHERE id = ?
       AND status = 'interested'
       AND reminder_sent_at IS NULL
       AND user_id IN (SELECT id FROM users WHERE COALESCE(event_reminders_opt_out, 0) = 0)`,
    [sentAt, rsvpId],
  );
  return result.changes > 0;
}

export async function releaseEventReminder(rsvpId: number) {
  const sql = await getDb();
  await sql.run(`UPDATE rsvps SET reminder_sent_at = NULL WHERE id = ?`, [rsvpId]);
}

export async function userOptedOutOfEventReminders(userId: number) {
  const sql = await getDb();
  const row = await sql.one<{ event_reminders_opt_out: number | string | null }>(
    `SELECT event_reminders_opt_out FROM users WHERE id = ?`,
    [userId],
  );
  return flag(row?.event_reminders_opt_out);
}

export async function optOutOfEventReminders(userId: number) {
  const sql = await getDb();
  const user = await sql.one<{ id: number | string }>(`SELECT id FROM users WHERE id = ?`, [userId]);
  if (!user) throw new StoreError(404, "That account could not be found.");
  await sql.run(`UPDATE users SET event_reminders_opt_out = 1 WHERE id = ?`, [userId]);
}

export async function subscribeToEventNotifications(email: string): Promise<{ alreadySubscribed: boolean }> {
  const sql = await getDb();
  try {
    await sql.insert(`INSERT INTO event_notification_subscribers (email, created_at) VALUES (?, ?)`, [email, now()]);
    return { alreadySubscribed: false };
  } catch (error) {
    if (isUniqueViolation(error)) return { alreadySubscribed: true };
    throw error;
  }
}

export async function listEventNotificationSubscribers(): Promise<EventNotificationSubscriber[]> {
  const sql = await getDb();
  const rows = await sql.all<{ id: number | string; email: string; created_at: string | Date }>(
    `SELECT id, email, created_at FROM event_notification_subscribers ORDER BY created_at DESC, id DESC`,
  );
  return rows.map((row) => ({
    id: num(row.id),
    email: row.email,
    createdAt: asIso(row.created_at) || String(row.created_at),
  }));
}

export async function countEventNotificationSubscribers(): Promise<number> {
  const sql = await getDb();
  const row = await sql.one<{ n: number | string }>(`SELECT COUNT(*) AS n FROM event_notification_subscribers`);
  return num(row?.n);
}

export async function deleteEventNotificationSubscriber(id: number) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM event_notification_subscribers WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That subscriber could not be found.");
  await sql.run(`DELETE FROM event_notification_subscribers WHERE id = ?`, [id]);
}

export async function confirmInterestedRsvp(userId: number, eventId: number) {
  const sql = await getDb();
  const event = await sql.one<{ id: number | string; title: string; slug: string; starts_at: string }>(
    `SELECT id, title, slug, starts_at FROM events WHERE id = ?`,
    [eventId],
  );
  if (!event) throw new StoreError(404, "That event could not be found.");
  const rsvp = await sql.one<{ status: RsvpStatus }>(`SELECT status FROM rsvps WHERE user_id = ? AND event_id = ?`, [userId, eventId]);
  if (!rsvp) throw new StoreError(404, "That RSVP could not be found.");
  if (rsvp.status === "interested") {
    await setRsvp(userId, eventId, "going");
  } else {
    await ensureCheckinToken(sql, userId, eventId);
  }
  return {
    status: "going" as const,
    alreadyGoing: rsvp.status === "going",
    event: { id: num(event.id), title: event.title, slug: event.slug, startsAt: asIso(event.starts_at) || event.starts_at },
  };
}
