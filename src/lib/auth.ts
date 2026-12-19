import "server-only";

import bcrypt from "bcryptjs";
import { StoreError, createSession, deleteSession, findAuthUser, getUserBySession, insertUser } from "./db";
import type { PublicUser } from "./types";

export async function registerUser(name: string, email: string, password: string): Promise<PublicUser> {
  const existing = await findAuthUser(email);
  if (existing) throw new StoreError(409, "An account with that email already exists. Log in instead.");
  const hash = bcrypt.hashSync(password, 10);
  return insertUser(name, email, hash);
}

export async function authenticate(email: string, password: string): Promise<PublicUser | null> {
  const user = await findAuthUser(email);
  if (!user) return null;
  if (!bcrypt.compareSync(password, user.password_hash)) return null;
  return { id: user.id, name: user.name, email: user.email };
}

export { createSession, deleteSession, getUserBySession };
