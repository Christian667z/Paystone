import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getDb } from "./db";
import type { UserDTO } from "./types";

const SESSION_COOKIE = "paystone_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const SCRYPT_KEYLEN = 64;

/* -------------------------------------------------------------------------- */
/*                              Mots de passe                                 */
/* -------------------------------------------------------------------------- */

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== SCRYPT_KEYLEN) return false;
  const derived = await scryptAsync(password, salt);
  return crypto.timingSafeEqual(derived, expected);
}

/* -------------------------------------------------------------------------- */
/*                                 Sessions                                   */
/* -------------------------------------------------------------------------- */

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function createSession(userId: string): Promise<void> {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const now = Date.now();
  const db = getDb();

  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).run(tokenHash, userId, now + SESSION_TTL_MS, now);

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  }
  store.set(SESSION_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

interface SessionUserRow {
  id: string;
  email: string;
  name: string;
  created_at: number;
}

/** Lit l'utilisateur connecté (sans mémoïsation — utilisable partout). */
export async function getSessionUserUncached(): Promise<UserDTO | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = getDb()
    .prepare(
      `SELECT u.id, u.email, u.name, u.created_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), Date.now()) as unknown as SessionUserRow | undefined;

  if (!row) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Version mémoïsée par requête pour les Server Components. */
export const getSessionUser = cache(getSessionUserUncached);
