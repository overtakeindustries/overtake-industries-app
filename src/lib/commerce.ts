import "server-only";

import { asNumber } from "./sql";
import { StoreError, getDb } from "./db";
import { decodeProductHandle } from "./shopify-handles";
import type { BackInStockRequest, ProductReview, WishlistItem } from "./types";

function now() {
  return new Date().toISOString();
}

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

function handleOf(raw: string) {
  const handle = decodeProductHandle(raw).slice(0, 180);
  if (!handle) throw new StoreError(400, "That product could not be found.");
  return handle;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function listApprovedReviews(productHandle: string): Promise<ProductReview[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    product_handle: string;
    product_id: string | null;
    user_id: number | string;
    author_name: string;
    rating: number | string;
    body: string;
    status: string;
    created_at: string;
  }>(
    `SELECT r.id, r.product_handle, r.product_id, r.user_id, u.name AS author_name, r.rating, r.body, r.status, r.created_at
     FROM product_reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.product_handle = ? AND r.status = 'approved'
     ORDER BY r.created_at DESC`,
    [handleOf(productHandle)],
  );
  return rows.map(mapReview);
}

export async function listAdminReviews(): Promise<ProductReview[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    product_handle: string;
    product_id: string | null;
    user_id: number | string;
    author_name: string;
    rating: number | string;
    body: string;
    status: string;
    created_at: string;
  }>(
    `SELECT r.id, r.product_handle, r.product_id, r.user_id, u.name AS author_name, r.rating, r.body, r.status, r.created_at
     FROM product_reviews r
     JOIN users u ON u.id = r.user_id
     ORDER BY r.created_at DESC`,
  );
  return rows.map(mapReview);
}

function mapReview(row: {
  id: number | string;
  product_handle: string;
  product_id: string | null;
  user_id: number | string;
  author_name: string;
  rating: number | string;
  body: string;
  status: string;
  created_at: string;
}): ProductReview {
  return {
    id: num(row.id),
    productHandle: row.product_handle,
    productId: row.product_id,
    userId: num(row.user_id),
    authorName: row.author_name,
    rating: num(row.rating),
    body: row.body,
    status: row.status === "hidden" ? "hidden" : "approved",
    createdAt: row.created_at,
  };
}

export async function createReview(input: {
  userId: number;
  productHandle: string;
  productId: string | null;
  rating: number;
  body: string;
}) {
  const rating = Math.round(input.rating);
  const body = input.body.trim();
  if (rating < 1 || rating > 5) throw new StoreError(400, "Choose a rating from 1 to 5 stars.");
  if (body.length < 8 || body.length > 1200) throw new StoreError(400, "Write a review between 8 and 1200 characters.");
  const sql = await getDb();
  const handle = handleOf(input.productHandle);
  const existing = await sql.one<{ id: number | string }>(
    `SELECT id FROM product_reviews WHERE user_id = ? AND product_handle = ?`,
    [input.userId, handle],
  );
  if (existing) throw new StoreError(409, "You already reviewed this product.");
  const id = await sql.insert(
    `INSERT INTO product_reviews (product_handle, product_id, user_id, rating, body, status, created_at) VALUES (?, ?, ?, ?, ?, 'approved', ?)`,
    [handle, input.productId, input.userId, rating, body, now()],
  );
  return id;
}

export async function updateReviewStatus(id: number, status: "approved" | "hidden") {
  const sql = await getDb();
  const result = await sql.run(`UPDATE product_reviews SET status = ? WHERE id = ?`, [status, id]);
  if (!result.changes) throw new StoreError(404, "That review could not be found.");
}

export async function deleteReview(id: number) {
  const sql = await getDb();
  const result = await sql.run(`DELETE FROM product_reviews WHERE id = ?`, [id]);
  if (!result.changes) throw new StoreError(404, "That review could not be found.");
}

export async function listWishlist(userId: number): Promise<WishlistItem[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    product_handle: string;
    product_id: string | null;
    product_name: string;
    image: string;
    created_at: string;
  }>(`SELECT id, product_handle, product_id, product_name, image, created_at FROM wishlist_items WHERE user_id = ? ORDER BY created_at DESC`, [
    userId,
  ]);
  return rows.map((row) => ({
    id: num(row.id),
    productHandle: row.product_handle,
    productId: row.product_id,
    productName: row.product_name,
    image: row.image,
    createdAt: row.created_at,
  }));
}

export async function wishlistHandles(userId: number) {
  const items = await listWishlist(userId);
  return new Set(items.map((item) => item.productHandle));
}

export async function isWishlisted(userId: number, productHandle: string) {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string }>(`SELECT id FROM wishlist_items WHERE user_id = ? AND product_handle = ?`, [
    userId,
    handleOf(productHandle),
  ]);
  return Boolean(row);
}

export async function addWishlistItem(input: {
  userId: number;
  productHandle: string;
  productId: string | null;
  productName: string;
  image: string;
}) {
  const sql = await getDb();
  const handle = handleOf(input.productHandle);
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM wishlist_items WHERE user_id = ? AND product_handle = ?`, [
    input.userId,
    handle,
  ]);
  if (existing) return num(existing.id);
  return sql.insert(
    `INSERT INTO wishlist_items (user_id, product_handle, product_id, product_name, image, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [input.userId, handle, input.productId, input.productName.slice(0, 180), input.image.slice(0, 500), now()],
  );
}

export async function removeWishlistItem(userId: number, productHandle: string) {
  const sql = await getDb();
  await sql.run(`DELETE FROM wishlist_items WHERE user_id = ? AND product_handle = ?`, [userId, handleOf(productHandle)]);
}

export async function createBackInStockRequest(input: {
  productHandle: string;
  productId: string | null;
  variantId: string;
  variantTitle: string;
  email: string;
  userId: number | null;
}) {
  const email = input.email.trim().toLowerCase();
  if (!emailPattern.test(email) || email.length > 120) throw new StoreError(400, "Enter a valid email.");
  const variantId = input.variantId.trim();
  if (!variantId) throw new StoreError(400, "Pick the sold-out style you want.");
  const sql = await getDb();
  const handle = handleOf(input.productHandle);
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM back_in_stock_requests WHERE email = ? AND variant_id = ?`, [
    email,
    variantId,
  ]);
  if (existing) return num(existing.id);
  return sql.insert(
    `INSERT INTO back_in_stock_requests (product_handle, product_id, variant_id, variant_title, email, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [handle, input.productId, variantId, input.variantTitle.slice(0, 180), email, input.userId, now()],
  );
}

export async function listBackInStockRequests(): Promise<BackInStockRequest[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    product_handle: string;
    product_id: string | null;
    variant_id: string;
    variant_title: string;
    email: string;
    user_id: number | string | null;
    created_at: string;
  }>(
    `SELECT id, product_handle, product_id, variant_id, variant_title, email, user_id, created_at
     FROM back_in_stock_requests
     ORDER BY created_at DESC`,
  );
  return rows.map((row) => ({
    id: num(row.id),
    productHandle: row.product_handle,
    productId: row.product_id,
    variantId: row.variant_id,
    variantTitle: row.variant_title,
    email: row.email,
    userId: row.user_id == null ? null : num(row.user_id),
    createdAt: row.created_at,
  }));
}

export async function deleteBackInStockRequest(id: number) {
  const sql = await getDb();
  const result = await sql.run(`DELETE FROM back_in_stock_requests WHERE id = ?`, [id]);
  if (!result.changes) throw new StoreError(404, "That request could not be found.");
}
