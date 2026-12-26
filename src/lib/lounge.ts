import "server-only";

import { asNumber, isUniqueViolation } from "./sql";
import { StoreError, getDb } from "./db";
import { deleteStoredImage, saveStoredImage } from "./image-store";
import { isFounderRecord } from "./founder";
import { normalizeAffiliationBadge } from "./affiliation";
import { getPublicMemberId } from "./community";
import { rejectIfNsfw } from "./nsfw-guard";
import type {
  CommunityAuthor,
  CommunityComment,
  CommunityReport,
  CommunityRole,
  DmBlock,
  DmInboxItem,
  DmMessage,
  DmThreadView,
  LoungeFeed,
  LoungePost,
  LoungeReply,
  ModerationItem,
  MutedMember,
  NsfwFilterEvent,
} from "./types";

const PAGE_SIZE = 12;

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

function textOrNull(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

type AuthorRow = {
  id: number | string;
  name: string;
  email: string;
  username: string | null;
  display_name: string | null;
  avatar_image_id: number | string | null;
  profile_public: number | string | null;
  affiliation_badge: string | null;
  deleted_at: string | null;
  staff_role: string | null;
};

function mapRole(row: AuthorRow): CommunityRole | null {
  if (row.deleted_at) return null;
  if (isFounderRecord({ email: row.email, staffRole: row.staff_role })) return "owner";
  if (row.staff_role === "admin") return "admin";
  if (row.staff_role === "editor") return "staff";
  return null;
}

function mapAuthor(row: AuthorRow | undefined): CommunityAuthor {
  if (!row || row.deleted_at) {
    return {
      displayName: "Deleted member",
      username: null,
      profilePublic: false,
      avatarImageId: null,
      role: null,
      isFounder: false,
      affiliationBadge: null,
    };
  }
  const profilePublic = flag(row.profile_public) && Boolean(row.username);
  const role = mapRole(row);
  return {
    displayName: textOrNull(row.display_name) || row.name,
    username: profilePublic ? row.username : null,
    profilePublic,
    avatarImageId: profilePublic && row.avatar_image_id != null ? num(row.avatar_image_id) : null,
    role,
    isFounder: role === "owner",
    affiliationBadge: normalizeAffiliationBadge(row.affiliation_badge),
  };
}

const AUTHOR_SELECT = `
  SELECT u.id, u.name, u.email, u.username, u.display_name, u.avatar_image_id, u.profile_public, u.affiliation_badge, u.deleted_at, s.role AS staff_role
  FROM users u
  LEFT JOIN staff_roles s ON s.user_id = u.id
`;

async function loadAuthors(ids: number[]) {
  const unique = [...new Set(ids.filter((id) => id > 0))];
  const map = new Map<number, AuthorRow>();
  if (unique.length === 0) return map;
  const sql = await getDb();
  const placeholders = unique.map(() => "?").join(", ");
  const rows = await sql.all<AuthorRow>(`${AUTHOR_SELECT} WHERE u.id IN (${placeholders})`, unique);
  for (const row of rows) map.set(num(row.id), row);
  return map;
}

async function requireMember(userId: number) {
  const sql = await getDb();
  const row = await sql.one<{
    id: number | string;
    deleted_at: string | null;
    community_muted: number | string | null;
    accepts_dms: number | string | null;
    username: string | null;
    profile_public: number | string | null;
  }>(`SELECT id, deleted_at, community_muted, accepts_dms, username, profile_public FROM users WHERE id = ?`, [userId]);
  if (!row || row.deleted_at) throw new StoreError(404, "That account could not be found.");
  return row;
}

async function assertNotMuted(userId: number) {
  const row = await requireMember(userId);
  if (flag(row.community_muted)) {
    throw new StoreError(403, "This account is muted from posting, commenting, and messaging.");
  }
}

async function recentCount(table: string, userColumn: string, userId: number, windowMs: number) {
  const sql = await getDb();
  const row = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n FROM ${table} WHERE ${userColumn} = ? AND created_at > ?`,
    [userId, new Date(Date.now() - windowMs).toISOString()],
  );
  return num(row?.n);
}

export async function listLoungePosts(viewerId: number | null, before?: number | null): Promise<LoungeFeed> {
  const sql = await getDb();
  const params: Array<number> = [];
  let where = `p.deleted_at IS NULL`;
  if (before && before > 0) {
    where += ` AND p.id < ?`;
    params.push(before);
  }
  const rows = await sql.all<{
    id: number | string;
    user_id: number | string;
    body: string;
    image_id: number | string | null;
    created_at: string;
  }>(
    `SELECT p.id, p.user_id, p.body, p.image_id, p.created_at
     FROM lounge_posts p
     JOIN users u ON u.id = p.user_id
     WHERE ${where} AND u.deleted_at IS NULL
     ORDER BY p.id DESC
     LIMIT ${PAGE_SIZE + 1}`,
    params,
  );
  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const postIds = page.map((row) => num(row.id));
  const replies =
    postIds.length === 0
      ? []
      : await sql.all<{
          id: number | string;
          post_id: number | string;
          user_id: number | string;
          body: string;
          created_at: string;
        }>(
          `SELECT r.id, r.post_id, r.user_id, r.body, r.created_at
           FROM lounge_replies r
           JOIN users u ON u.id = r.user_id
           WHERE r.deleted_at IS NULL AND u.deleted_at IS NULL AND r.post_id IN (${postIds.map(() => "?").join(", ")})
           ORDER BY r.id ASC`,
          postIds,
        );
  const authors = await loadAuthors([...page.map((row) => num(row.user_id)), ...replies.map((row) => num(row.user_id))]);
  const repliesByPost = new Map<number, LoungeReply[]>();
  for (const reply of replies) {
    const postId = num(reply.post_id);
    const list = repliesByPost.get(postId) ?? [];
    list.push({
      id: num(reply.id),
      postId,
      body: reply.body,
      createdAt: asIso(reply.created_at) || reply.created_at,
      author: mapAuthor(authors.get(num(reply.user_id))),
      mine: viewerId != null && num(reply.user_id) === viewerId,
    });
    repliesByPost.set(postId, list);
  }
  const posts: LoungePost[] = page.map((row) => ({
    id: num(row.id),
    body: row.body,
    imageId: row.image_id == null ? null : num(row.image_id),
    createdAt: asIso(row.created_at) || row.created_at,
    author: mapAuthor(authors.get(num(row.user_id))),
    mine: viewerId != null && num(row.user_id) === viewerId,
    replies: repliesByPost.get(num(row.id)) ?? [],
  }));
  return { posts, nextBefore: hasMore ? posts[posts.length - 1]?.id ?? null : null };
}

export async function createLoungePost(userId: number, input: { body: string; imageDataUrl?: string | null }) {
  await assertNotMuted(userId);
  if ((await recentCount("lounge_posts", "user_id", userId, 10 * 60 * 1000)) >= 8) {
    throw new StoreError(429, "Please wait before publishing another Lounge post.");
  }
  await rejectIfNsfw(userId, "lounge_post", [input.body]);
  let imageId: number | null = null;
  if (input.imageDataUrl) imageId = await saveStoredImage("lounge", userId, input.imageDataUrl);
  const sql = await getDb();
  const id = await sql.insert(`INSERT INTO lounge_posts (user_id, body, image_id, created_at) VALUES (?, ?, ?, ?)`, [
    userId,
    input.body,
    imageId,
    now(),
  ]);
  const feed = await listLoungePosts(userId);
  const post = feed.posts.find((entry) => entry.id === id);
  if (!post) throw new StoreError(500, "Could not publish that post.");
  return post;
}

export async function deleteLoungePost(userId: number, postId: number, staff = false) {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string; user_id: number | string; image_id: number | string | null; deleted_at: string | null }>(
    `SELECT id, user_id, image_id, deleted_at FROM lounge_posts WHERE id = ?`,
    [postId],
  );
  if (!row || row.deleted_at) throw new StoreError(404, "That post could not be found.");
  if (!staff && num(row.user_id) !== userId) throw new StoreError(403, "You can only delete your own posts.");
  await sql.run(`UPDATE lounge_posts SET deleted_at = ? WHERE id = ?`, [now(), postId]);
  await sql.run(`UPDATE lounge_replies SET deleted_at = COALESCE(deleted_at, ?) WHERE post_id = ?`, [now(), postId]);
  if (row.image_id) await deleteStoredImage(num(row.image_id));
}

export async function createLoungeReply(userId: number, postId: number, body: string) {
  await assertNotMuted(userId);
  if ((await recentCount("lounge_replies", "user_id", userId, 10 * 60 * 1000)) >= 20) {
    throw new StoreError(429, "Please wait before sending another reply.");
  }
  const sql = await getDb();
  const post = await sql.one<{ id: number | string; deleted_at: string | null }>(
    `SELECT id, deleted_at FROM lounge_posts WHERE id = ?`,
    [postId],
  );
  if (!post || post.deleted_at) throw new StoreError(404, "That post could not be found.");
  await rejectIfNsfw(userId, "lounge_reply", [body]);
  const id = await sql.insert(`INSERT INTO lounge_replies (post_id, user_id, body, created_at) VALUES (?, ?, ?, ?)`, [
    postId,
    userId,
    body,
    now(),
  ]);
  const authors = await loadAuthors([userId]);
  return {
    id,
    postId,
    body,
    createdAt: now(),
    author: mapAuthor(authors.get(userId)),
    mine: true,
  } satisfies LoungeReply;
}

export async function deleteLoungeReply(userId: number, replyId: number, staff = false) {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string; user_id: number | string; deleted_at: string | null }>(
    `SELECT id, user_id, deleted_at FROM lounge_replies WHERE id = ?`,
    [replyId],
  );
  if (!row || row.deleted_at) throw new StoreError(404, "That reply could not be found.");
  if (!staff && num(row.user_id) !== userId) throw new StoreError(403, "You can only delete your own replies.");
  await sql.run(`UPDATE lounge_replies SET deleted_at = ? WHERE id = ?`, [now(), replyId]);
}

async function resolveCommentTarget(kind: "garage" | "spotlight", target: { username?: string; spotlightId?: number }) {
  const sql = await getDb();
  if (kind === "garage") {
    const username = target.username?.trim().toLowerCase() || "";
    const userId = username ? await getPublicMemberId(username) : null;
    if (!userId) throw new StoreError(404, "That garage could not be found.");
    return userId;
  }
  const spotlightId = target.spotlightId ?? 0;
  const row = await sql.one<{ id: number | string; status: string }>(`SELECT id, status FROM build_submissions WHERE id = ?`, [spotlightId]);
  if (!row || row.status !== "approved") throw new StoreError(404, "That Build Spotlight feature could not be found.");
  return num(row.id);
}

export async function listComments(
  viewerId: number | null,
  kind: "garage" | "spotlight",
  target: { username?: string; spotlightId?: number },
): Promise<CommunityComment[]> {
  const targetId = await resolveCommentTarget(kind, target);
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    target_kind: string;
    target_id: number | string;
    user_id: number | string;
    body: string;
    created_at: string;
  }>(
    `SELECT c.id, c.target_kind, c.target_id, c.user_id, c.body, c.created_at
     FROM community_comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.deleted_at IS NULL AND u.deleted_at IS NULL AND c.target_kind = ? AND c.target_id = ?
     ORDER BY c.id ASC`,
    [kind, targetId],
  );
  const authors = await loadAuthors(rows.map((row) => num(row.user_id)));
  return rows.map((row) => ({
    id: num(row.id),
    targetKind: kind,
    targetId,
    body: row.body,
    createdAt: asIso(row.created_at) || row.created_at,
    author: mapAuthor(authors.get(num(row.user_id))),
    mine: viewerId != null && num(row.user_id) === viewerId,
  }));
}

export async function createComment(
  userId: number,
  kind: "garage" | "spotlight",
  target: { username?: string; spotlightId?: number },
  body: string,
) {
  await assertNotMuted(userId);
  if ((await recentCount("community_comments", "user_id", userId, 10 * 60 * 1000)) >= 12) {
    throw new StoreError(429, "Please wait before sending another comment.");
  }
  await rejectIfNsfw(userId, "comment", [body]);
  const targetId = await resolveCommentTarget(kind, target);
  const sql = await getDb();
  const id = await sql.insert(
    `INSERT INTO community_comments (target_kind, target_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)`,
    [kind, targetId, userId, body, now()],
  );
  const authors = await loadAuthors([userId]);
  return {
    id,
    targetKind: kind,
    targetId,
    body,
    createdAt: now(),
    author: mapAuthor(authors.get(userId)),
    mine: true,
  } satisfies CommunityComment;
}

export async function deleteComment(userId: number, commentId: number, staff = false) {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string; user_id: number | string; deleted_at: string | null }>(
    `SELECT id, user_id, deleted_at FROM community_comments WHERE id = ?`,
    [commentId],
  );
  if (!row || row.deleted_at) throw new StoreError(404, "That comment could not be found.");
  if (!staff && num(row.user_id) !== userId) throw new StoreError(403, "You can only delete your own comments.");
  await sql.run(`UPDATE community_comments SET deleted_at = ? WHERE id = ?`, [now(), commentId]);
}

async function blockedEitherWay(a: number, b: number) {
  const sql = await getDb();
  const row = await sql.one<{ blocker_id: number | string }>(
    `SELECT blocker_id FROM dm_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`,
    [a, b, b, a],
  );
  return Boolean(row);
}

function pairIds(a: number, b: number) {
  return a < b ? { low: a, high: b } : { low: b, high: a };
}

async function findThread(userId: number, otherId: number) {
  const sql = await getDb();
  const pair = pairIds(userId, otherId);
  return sql.one<{ id: number | string; user_low: number | string; user_high: number | string }>(
    `SELECT id, user_low, user_high FROM dm_threads WHERE user_low = ? AND user_high = ?`,
    [pair.low, pair.high],
  );
}

async function requireThreadAccess(userId: number, threadId: number) {
  const sql = await getDb();
  const thread = await sql.one<{ id: number | string; user_low: number | string; user_high: number | string }>(
    `SELECT id, user_low, user_high FROM dm_threads WHERE id = ?`,
    [threadId],
  );
  if (!thread) throw new StoreError(404, "That conversation could not be found.");
  const low = num(thread.user_low);
  const high = num(thread.user_high);
  if (userId !== low && userId !== high) throw new StoreError(404, "That conversation could not be found.");
  return { threadId: num(thread.id), otherId: userId === low ? high : low };
}

async function canSendDm(senderId: number, recipientId: number) {
  if (senderId === recipientId) return { ok: false as const, error: "You cannot message yourself." };
  const sender = await requireMember(senderId);
  if (flag(sender.community_muted)) return { ok: false as const, error: "This account is muted from posting, commenting, and messaging." };
  const recipient = await requireMember(recipientId);
  if (recipient.accepts_dms != null && !flag(recipient.accepts_dms)) {
    return { ok: false as const, error: "This member is not accepting Direct Messages." };
  }
  if (await blockedEitherWay(senderId, recipientId)) {
    return { ok: false as const, error: "Direct Messages are blocked between these accounts." };
  }
  return { ok: true as const };
}

export async function listInbox(userId: number): Promise<DmInboxItem[]> {
  await requireMember(userId);
  const sql = await getDb();
  const threads = await sql.all<{
    id: number | string;
    user_low: number | string;
    user_high: number | string;
    updated_at: string;
  }>(`SELECT id, user_low, user_high, updated_at FROM dm_threads WHERE user_low = ? OR user_high = ? ORDER BY updated_at DESC, id DESC`, [
    userId,
    userId,
  ]);
  const items: DmInboxItem[] = [];
  for (const thread of threads) {
    const otherId = num(thread.user_low) === userId ? num(thread.user_high) : num(thread.user_low);
    const authors = await loadAuthors([otherId]);
    const last = await sql.one<{ body: string; created_at: string }>(
      `SELECT body, created_at FROM dm_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 1`,
      [num(thread.id)],
    );
    const unread = await sql.one<{ n: number | string }>(
      `SELECT COUNT(*) AS n FROM dm_messages WHERE thread_id = ? AND sender_id != ? AND read_at IS NULL`,
      [num(thread.id), userId],
    );
    items.push({
      threadId: num(thread.id),
      other: mapAuthor(authors.get(otherId)),
      lastBody: last?.body || "",
      lastAt: last ? asIso(last.created_at) || last.created_at : asIso(thread.updated_at) || thread.updated_at,
      unreadCount: num(unread?.n),
    });
  }
  return items;
}

export async function countUnreadMessages(userId: number) {
  const sql = await getDb();
  const row = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n
     FROM dm_messages m
     JOIN dm_threads t ON t.id = m.thread_id
     WHERE (t.user_low = ? OR t.user_high = ?) AND m.sender_id != ? AND m.read_at IS NULL`,
    [userId, userId, userId],
  );
  return num(row?.n);
}

export async function getThread(userId: number, threadId: number): Promise<DmThreadView> {
  const access = await requireThreadAccess(userId, threadId);
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    thread_id: number | string;
    sender_id: number | string;
    body: string;
    created_at: string;
    read_at: string | null;
  }>(`SELECT id, thread_id, sender_id, body, created_at, read_at FROM dm_messages WHERE thread_id = ? ORDER BY id ASC`, [threadId]);
  await sql.run(`UPDATE dm_messages SET read_at = ? WHERE thread_id = ? AND sender_id != ? AND read_at IS NULL`, [now(), threadId, userId]);
  const authors = await loadAuthors([access.otherId]);
  const send = await canSendDm(userId, access.otherId);
  const blocked = await blockedEitherWay(userId, access.otherId);
  const messages: DmMessage[] = rows.map((row) => ({
    id: num(row.id),
    threadId,
    body: row.body,
    createdAt: asIso(row.created_at) || row.created_at,
    mine: num(row.sender_id) === userId,
    readAt: row.read_at ? asIso(row.read_at) || row.read_at : null,
  }));
  return {
    threadId,
    other: mapAuthor(authors.get(access.otherId)),
    messages,
    canSend: send.ok,
    blocked,
  };
}

async function ensureThread(userId: number, otherId: number) {
  const existing = await findThread(userId, otherId);
  if (existing) return num(existing.id);
  const sql = await getDb();
  const pair = pairIds(userId, otherId);
  const stamped = now();
  try {
    return await sql.insert(`INSERT INTO dm_threads (user_low, user_high, created_at, updated_at) VALUES (?, ?, ?, ?)`, [
      pair.low,
      pair.high,
      stamped,
      stamped,
    ]);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const again = await findThread(userId, otherId);
    if (!again) throw new StoreError(500, "Could not open that conversation.");
    return num(again.id);
  }
}

export async function sendDirectMessage(userId: number, input: { threadId?: number; username?: string; body: string }) {
  await assertNotMuted(userId);
  if ((await recentCount("dm_messages", "sender_id", userId, 10 * 60 * 1000)) >= 30) {
    throw new StoreError(429, "Please wait before sending another message.");
  }
  await rejectIfNsfw(userId, "dm", [input.body]);
  let otherId: number | null = null;
  let threadId = input.threadId ?? 0;
  if (threadId) {
    const access = await requireThreadAccess(userId, threadId);
    otherId = access.otherId;
  } else {
    const username = input.username?.trim().toLowerCase() || "";
    otherId = username ? await getPublicMemberId(username) : null;
    if (!otherId) throw new StoreError(404, "That member could not be found.");
    if (otherId === userId) throw new StoreError(400, "You cannot message yourself.");
    const existing = await findThread(userId, otherId);
    threadId = existing ? num(existing.id) : 0;
  }
  if (!otherId) throw new StoreError(404, "That member could not be found.");
  const send = await canSendDm(userId, otherId);
  if (!send.ok) throw new StoreError(403, send.error);
  if (!threadId) threadId = await ensureThread(userId, otherId);
  const sql = await getDb();
  const stamped = now();
  const id = await sql.insert(`INSERT INTO dm_messages (thread_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)`, [
    threadId,
    userId,
    input.body,
    stamped,
  ]);
  await sql.run(`UPDATE dm_threads SET updated_at = ? WHERE id = ?`, [stamped, threadId]);
  return { id, threadId };
}

export async function messagingStateForProfile(viewerId: number | null, username: string) {
  const otherId = await getPublicMemberId(username);
  if (!otherId) return { canMessage: false, threadId: null as number | null, blocked: false, acceptsDms: false };
  const sql = await getDb();
  const recipient = await requireMember(otherId);
  const acceptsDms = recipient.accepts_dms == null ? true : flag(recipient.accepts_dms);
  if (!viewerId || viewerId === otherId) {
    return { canMessage: false, threadId: null, blocked: false, acceptsDms };
  }
  const blocked = await blockedEitherWay(viewerId, otherId);
  const existing = await findThread(viewerId, otherId);
  const send = await canSendDm(viewerId, otherId);
  return {
    canMessage: send.ok,
    threadId: existing ? num(existing.id) : null,
    blocked,
    acceptsDms,
  };
}

export async function listBlocks(userId: number): Promise<DmBlock[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    blocked_id: number | string;
    created_at: string;
    username: string | null;
    display_name: string | null;
    name: string;
    profile_public: number | string | null;
    deleted_at: string | null;
  }>(
    `SELECT b.blocked_id, b.created_at, u.username, u.display_name, u.name, u.profile_public, u.deleted_at
     FROM dm_blocks b
     JOIN users u ON u.id = b.blocked_id
     WHERE b.blocker_id = ?
     ORDER BY b.created_at DESC`,
    [userId],
  );
  return rows.map((row) => ({
    username: textOrNull(row.username),
    displayName: row.deleted_at ? "Deleted member" : textOrNull(row.display_name) || row.name,
    createdAt: asIso(row.created_at) || row.created_at,
  }));
}

export async function blockMember(userId: number, username: string) {
  const targetId = await lookupMemberIdByUsername(username);
  if (!targetId) throw new StoreError(404, "That member could not be found.");
  if (targetId === userId) throw new StoreError(400, "You cannot block yourself.");
  const sql = await getDb();
  try {
    await sql.run(`INSERT INTO dm_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)`, [userId, targetId, now()]);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
  return listBlocks(userId);
}

export async function unblockMember(userId: number, username: string) {
  const targetId = await lookupMemberIdByUsername(username, true);
  if (!targetId) throw new StoreError(404, "That member could not be found.");
  const sql = await getDb();
  await sql.run(`DELETE FROM dm_blocks WHERE blocker_id = ? AND blocked_id = ?`, [userId, targetId]);
  return listBlocks(userId);
}

async function lookupMemberIdByUsername(username: string, includePrivate = false) {
  const sql = await getDb();
  const row = await sql.one<{
    id: number | string;
    deleted_at: string | null;
    profile_public: number | string | null;
    username: string | null;
  }>(`SELECT id, deleted_at, profile_public, username FROM users WHERE username = ?`, [username.trim().toLowerCase()]);
  if (!row || row.deleted_at || !row.username) return null;
  if (!includePrivate && !flag(row.profile_public)) return null;
  return num(row.id);
}

export async function createReport(
  reporterId: number,
  input: { targetKind: CommunityReport["targetKind"]; targetId: number; reason: string; details: string | null },
) {
  await requireMember(reporterId);
  if ((await recentCount("community_reports", "reporter_id", reporterId, 10 * 60 * 1000)) >= 8) {
    throw new StoreError(429, "Please wait before sending another report.");
  }
  const sql = await getDb();
  if (input.targetKind === "lounge_post") {
    const row = await sql.one<{ id: number | string }>(`SELECT id FROM lounge_posts WHERE id = ? AND deleted_at IS NULL`, [input.targetId]);
    if (!row) throw new StoreError(404, "That post could not be found.");
  } else if (input.targetKind === "lounge_reply") {
    const row = await sql.one<{ id: number | string }>(`SELECT id FROM lounge_replies WHERE id = ? AND deleted_at IS NULL`, [input.targetId]);
    if (!row) throw new StoreError(404, "That reply could not be found.");
  } else if (input.targetKind === "comment") {
    const row = await sql.one<{ id: number | string; target_kind: string; target_id: number | string }>(
      `SELECT id, target_kind, target_id FROM community_comments WHERE id = ? AND deleted_at IS NULL`,
      [input.targetId],
    );
    if (!row) throw new StoreError(404, "That comment could not be found.");
    if (row.target_kind === "garage") {
      const owner = await sql.one<{ profile_public: number | string | null; deleted_at: string | null }>(
        `SELECT profile_public, deleted_at FROM users WHERE id = ?`,
        [num(row.target_id)],
      );
      if (!owner || owner.deleted_at || !flag(owner.profile_public)) throw new StoreError(404, "That comment could not be found.");
    } else {
      const build = await sql.one<{ status: string }>(`SELECT status FROM build_submissions WHERE id = ?`, [num(row.target_id)]);
      if (!build || build.status !== "approved") throw new StoreError(404, "That comment could not be found.");
    }
  } else {
    await requireThreadAccess(reporterId, input.targetId);
  }
  const id = await sql.insert(
    `INSERT INTO community_reports (reporter_id, target_kind, target_id, reason, details, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`,
    [reporterId, input.targetKind, input.targetId, input.reason, input.details, now()],
  );
  return id;
}

async function reportPreview(kind: string, targetId: number) {
  const sql = await getDb();
  if (kind === "lounge_post") {
    const row = await sql.one<{ body: string }>(`SELECT body FROM lounge_posts WHERE id = ?`, [targetId]);
    return row?.body || "Post unavailable";
  }
  if (kind === "lounge_reply") {
    const row = await sql.one<{ body: string }>(`SELECT body FROM lounge_replies WHERE id = ?`, [targetId]);
    return row?.body || "Reply unavailable";
  }
  if (kind === "comment") {
    const row = await sql.one<{ body: string }>(`SELECT body FROM community_comments WHERE id = ?`, [targetId]);
    return row?.body || "Comment unavailable";
  }
  const row = await sql.one<{ body: string }>(`SELECT body FROM dm_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 1`, [targetId]);
  return row?.body || "Direct Message thread";
}

export async function listAdminModeration() {
  const sql = await getDb();
  const reports = await sql.all<{
    id: number | string;
    reporter_id: number | string;
    target_kind: CommunityReport["targetKind"];
    target_id: number | string;
    reason: string;
    details: string | null;
    status: CommunityReport["status"];
    created_at: string;
    reporter_name: string;
    reporter_display: string | null;
  }>(
    `SELECT r.*, u.name AS reporter_name, u.display_name AS reporter_display
     FROM community_reports r
     JOIN users u ON u.id = r.reporter_id
     ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.id DESC
     LIMIT 80`,
  );
  const mappedReports: CommunityReport[] = [];
  for (const row of reports) {
    mappedReports.push({
      id: num(row.id),
      reporterName: textOrNull(row.reporter_display) || row.reporter_name,
      targetKind: row.target_kind,
      targetId: num(row.target_id),
      reason: row.reason,
      details: textOrNull(row.details),
      status: row.status === "resolved" || row.status === "dismissed" ? row.status : "open",
      createdAt: asIso(row.created_at) || row.created_at,
      preview: await reportPreview(row.target_kind, num(row.target_id)),
    });
  }
  const posts = await sql.all<{
    id: number | string;
    body: string;
    created_at: string;
    user_id: number | string;
    display_name: string | null;
    name: string;
    community_muted: number | string | null;
  }>(
    `SELECT p.id, p.body, p.created_at, p.user_id, u.display_name, u.name, u.community_muted
     FROM lounge_posts p JOIN users u ON u.id = p.user_id
     WHERE p.deleted_at IS NULL
     ORDER BY p.id DESC LIMIT 30`,
  );
  const comments = await sql.all<{
    id: number | string;
    body: string;
    created_at: string;
    user_id: number | string;
    display_name: string | null;
    name: string;
    community_muted: number | string | null;
    target_kind: string;
  }>(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.display_name, u.name, u.community_muted, c.target_kind
     FROM community_comments c JOIN users u ON u.id = c.user_id
     WHERE c.deleted_at IS NULL
     ORDER BY c.id DESC LIMIT 30`,
  );
  const replies = await sql.all<{
    id: number | string;
    body: string;
    created_at: string;
    user_id: number | string;
    display_name: string | null;
    name: string;
    community_muted: number | string | null;
  }>(
    `SELECT r.id, r.body, r.created_at, r.user_id, u.display_name, u.name, u.community_muted
     FROM lounge_replies r JOIN users u ON u.id = r.user_id
     WHERE r.deleted_at IS NULL
     ORDER BY r.id DESC LIMIT 30`,
  );
  const recent: ModerationItem[] = [
    ...posts.map((row) => ({
      id: num(row.id),
      kind: "lounge_post" as const,
      body: row.body,
      createdAt: asIso(row.created_at) || row.created_at,
      authorName: textOrNull(row.display_name) || row.name,
      authorId: num(row.user_id),
      muted: flag(row.community_muted),
    })),
    ...replies.map((row) => ({
      id: num(row.id),
      kind: "lounge_reply" as const,
      body: row.body,
      createdAt: asIso(row.created_at) || row.created_at,
      authorName: textOrNull(row.display_name) || row.name,
      authorId: num(row.user_id),
      muted: flag(row.community_muted),
    })),
    ...comments.map((row) => ({
      id: num(row.id),
      kind: "comment" as const,
      body: row.body,
      createdAt: asIso(row.created_at) || row.created_at,
      authorName: textOrNull(row.display_name) || row.name,
      authorId: num(row.user_id),
      muted: flag(row.community_muted),
    })),
  ].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const mutedRows = await sql.all<{
    id: number | string;
    display_name: string | null;
    name: string;
    username: string | null;
    email: string;
  }>(`SELECT id, display_name, name, username, email FROM users WHERE community_muted = 1 AND deleted_at IS NULL ORDER BY id DESC`);
  const muted: MutedMember[] = mutedRows.map((row) => ({
    userId: num(row.id),
    displayName: textOrNull(row.display_name) || row.name,
    username: textOrNull(row.username),
    email: row.email,
  }));
  const nsfwRows = await sql.all<{
    id: number | string;
    user_id: number | string;
    surface: NsfwFilterEvent["surface"];
    snippet: string;
    match_kind: string;
    status: NsfwFilterEvent["status"];
    created_at: string;
    display_name: string | null;
    name: string;
    username: string | null;
    community_muted: number | string | null;
    attempt_count: number | string | null;
  }>(
    `SELECT e.id, e.user_id, e.surface, e.snippet, e.match_kind, e.status, e.created_at,
            u.display_name, u.name, u.username, u.community_muted,
            (SELECT COUNT(*) FROM nsfw_filter_events counted WHERE counted.user_id = e.user_id) AS attempt_count
     FROM nsfw_filter_events e
     JOIN users u ON u.id = e.user_id
     ORDER BY CASE e.status WHEN 'open' THEN 0 ELSE 1 END, e.id DESC
     LIMIT 80`,
  );
  const nsfwFlags: NsfwFilterEvent[] = nsfwRows.map((row) => ({
    id: num(row.id),
    userId: num(row.user_id),
    authorName: textOrNull(row.display_name) || row.name,
    username: textOrNull(row.username),
    surface:
      row.surface === "lounge_reply" || row.surface === "comment" || row.surface === "dm" || row.surface === "profile"
        ? row.surface
        : "lounge_post",
    snippet: row.snippet,
    matchKind: row.match_kind,
    status: row.status === "resolved" || row.status === "dismissed" ? row.status : "open",
    createdAt: asIso(row.created_at) || row.created_at,
    muted: flag(row.community_muted),
    attemptCount: num(row.attempt_count, 1),
  }));
  return { reports: mappedReports, recent, muted, nsfwFlags };
}

export async function moderateCommunity(
  actorId: number,
  input: {
    action:
      | "remove_post"
      | "remove_reply"
      | "remove_comment"
      | "dismiss_report"
      | "resolve_report"
      | "dismiss_nsfw"
      | "resolve_nsfw"
      | "mute"
      | "unmute";
    id?: number;
    userId?: number;
  },
) {
  const sql = await getDb();
  if (input.action === "remove_post") {
    if (!input.id) throw new StoreError(400, "Choose a post to remove.");
    await deleteLoungePost(actorId, input.id, true);
  } else if (input.action === "remove_reply") {
    if (!input.id) throw new StoreError(400, "Choose a reply to remove.");
    await deleteLoungeReply(actorId, input.id, true);
  } else if (input.action === "remove_comment") {
    if (!input.id) throw new StoreError(400, "Choose a comment to remove.");
    await deleteComment(actorId, input.id, true);
  } else if (input.action === "dismiss_report" || input.action === "resolve_report") {
    if (!input.id) throw new StoreError(400, "Choose a report.");
    const existing = await sql.one<{ id: number | string }>(`SELECT id FROM community_reports WHERE id = ?`, [input.id]);
    if (!existing) throw new StoreError(404, "That report could not be found.");
    await sql.run(`UPDATE community_reports SET status = ?, resolved_at = ?, resolved_by = ? WHERE id = ?`, [
      input.action === "resolve_report" ? "resolved" : "dismissed",
      now(),
      actorId,
      input.id,
    ]);
  } else if (input.action === "dismiss_nsfw" || input.action === "resolve_nsfw") {
    if (!input.id) throw new StoreError(400, "Choose an automatic NSFW flag.");
    const existing = await sql.one<{ id: number | string }>(`SELECT id FROM nsfw_filter_events WHERE id = ?`, [input.id]);
    if (!existing) throw new StoreError(404, "That NSFW flag could not be found.");
    await sql.run(`UPDATE nsfw_filter_events SET status = ?, resolved_at = ?, resolved_by = ? WHERE id = ?`, [
      input.action === "resolve_nsfw" ? "resolved" : "dismissed",
      now(),
      actorId,
      input.id,
    ]);
  } else if (input.action === "mute" || input.action === "unmute") {
    if (!input.userId) throw new StoreError(400, "Choose a member to mute or unmute.");
    const user = await sql.one<{ id: number | string; deleted_at: string | null }>(`SELECT id, deleted_at FROM users WHERE id = ?`, [input.userId]);
    if (!user || user.deleted_at) throw new StoreError(404, "That account could not be found.");
    await sql.run(`UPDATE users SET community_muted = ? WHERE id = ?`, [input.action === "mute" ? 1 : 0, input.userId]);
  }
  return listAdminModeration();
}

export async function findMemberIdForModeration(query: string) {
  const sql = await getDb();
  const value = query.trim().toLowerCase();
  if (!value) return null;
  const row = await sql.one<{ id: number | string }>(
    `SELECT id FROM users WHERE deleted_at IS NULL AND (LOWER(email) = ? OR LOWER(username) = ?) LIMIT 1`,
    [value, value],
  );
  return row ? num(row.id) : null;
}
