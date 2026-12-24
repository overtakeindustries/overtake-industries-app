import "server-only";

import { StoreError, getDb } from "./db";
import { detectNsfw, NSFW_BLOCK_ERROR, nsfwSnippet } from "./nsfw-filter";

export type NsfwSurface = "lounge_post" | "lounge_reply" | "comment" | "dm" | "profile";

function now() {
  return new Date().toISOString();
}

export async function recordNsfwFilterEvent(userId: number, surface: NsfwSurface, text: string, matchKind: string, match: string) {
  const sql = await getDb();
  await sql.insert(
    `INSERT INTO nsfw_filter_events (user_id, surface, snippet, match_kind, match_value, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`,
    [userId, surface, nsfwSnippet(text), matchKind, match.slice(0, 80), now()],
  );
}

export async function rejectIfNsfw(userId: number, surface: NsfwSurface, texts: Array<string | null | undefined>) {
  const combined = texts
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join("\n");
  if (!combined) return;
  const detection = detectNsfw(combined);
  if (!detection.blocked) return;
  try {
    await recordNsfwFilterEvent(userId, surface, combined, detection.kind, detection.match);
  } catch (error) {
    console.error(error);
  }
  throw new StoreError(400, NSFW_BLOCK_ERROR);
}

export { NSFW_BLOCK_ERROR };
