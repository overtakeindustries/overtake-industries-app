import "server-only";

import bcrypt from "bcryptjs";
import { StoreError, createSession, deleteSession, findAuthUser, getUserBySession, insertUser } from "./db";
import type { PublicUser } from "./types";

export function registerUser(name: string, email: string, password: string): PublicUser {
  const existing = findAuthUser(email);
  if (existing) throw new StoreError(409, "An account with that email already exists. Log in instead.");
  const hash = bcrypt.hashSync(password, 10);
  return insertUser(name, email, hash);
}

export function authenticate(email: string, password: string): PublicUser | null {
  const user = findAuthUser(email);
  if (!user) return null;
  if (!bcrypt.compareSync(password, user.password_hash)) return null;
  return { id: user.id, name: user.name, email: user.email };
}

export { createSession, deleteSession, getUserBySession };
