import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { GUEST_COOKIE, SESSION_COOKIE } from "./cookies";
import { getUserBySession, readCart } from "./db";
import type { Owner } from "./types";

export const getViewer = cache(async function getViewer() {
  const jar = await cookies();
  const headerStore = await headers();
  const sessionToken = jar.get(SESSION_COOKIE)?.value;
  const user = sessionToken ? await getUserBySession(sessionToken) : null;
  const guestToken = jar.get(GUEST_COOKIE)?.value ?? headerStore.get("x-oti-guest");
  const owner: Owner = user ? { userId: user.id, guestToken } : { userId: null, guestToken };
  const cart = await readCart(user ? { userId: user.id, guestToken: null } : { userId: null, guestToken });
  return { user, guestToken, owner, cart };
});
