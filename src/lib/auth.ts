import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { ApiError } from "./api-errors";
import { getDb } from "./db";
import { checkRateLimit } from "./security/rate-limit";
import { decryptText, encryptText, hashIp, safeEqualHex } from "./security/crypto";
import { verifyTotp } from "./security/totp";
import { notify } from "@/modules/notifications/service";
import type { UserDTO, UserRole } from "./types";

const SESSION_COOKIE = "paystone_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const SCRYPT_KEYLEN = 64;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 10;

/** Hash scrypt factice pour éviter l'oracle de timing lors d'un e-mail inconnu. */
const DUMMY_PASSWORD_HASH =
  "paystone-dummy-salt-0001:6654daf95358767bc9ae1e1431cf486cde3aedbc1a6f038fed0cde85c92b1af2084dfea871667543d173d4857b5aa04962b0e9df121f5f1da9d08c30c5d601cd";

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

/** Vérifie les identifiants avec limitation de débit et verrouillage progressif. */
export async function authenticate(
  email: string,
  password: string,
  meta: { ip: string; userAgent: string },
): Promise<UserDTO> {
  checkRateLimit(`login:${meta.ip}:${email}`, 8, 15 * 60 * 1000);
  checkRateLimit(`login-ip:${meta.ip}`, 40, 15 * 60 * 1000);

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, email, name, password_hash, created_at, role, email_verified_at, mfa_enabled, status,
              failed_login_count, locked_until
         FROM users WHERE email = ?`,
    )
    .get(email) as unknown as UserRow | undefined;

  const now = Date.now();

  // Toujours exécuter un scrypt, même si le compte n'existe pas (anti-énumération par timing).
  const valid = await verifyPassword(password, row?.password_hash || DUMMY_PASSWORD_HASH);

  if (!row) {
    throw new ApiError("Adresse e-mail ou mot de passe incorrect.", 401);
  }
  if (row.locked_until && row.locked_until > now) {
    const minutes = Math.ceil((row.locked_until - now) / 60_000);
    throw new ApiError(`Compte temporairement verrouillé (réessayez dans ${minutes} min).`, 429, undefined);
  }
  if (row.status !== "active") {
    throw new ApiError("Ce compte est désactivé.", 403);
  }
  if (!valid) {
    const failures = row.failed_login_count + 1;
    db.prepare("UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?").run(
      failures,
      failures >= MAX_FAILED_LOGINS ? now + LOCKOUT_MS : null,
      row.id,
    );
    if (failures >= MAX_FAILED_LOGINS) {
      notify({
        userId: row.id,
        type: "security.alert",
        title: "Compte verrouillé",
        body: `${failures} tentatives de connexion infructueuses : le compte est verrouillé pour 15 minutes.`,
        metadata: { event: "login_lockout" },
      });
    }
    throw new ApiError("Adresse e-mail ou mot de passe incorrect.", 401);
  }

  db.prepare("UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = ?").run(row.id);
  return rowToUser(row);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.PAYSTONE_SECURE_COOKIES === "1" || (process.env.NODE_ENV === "production" && process.env.PAYSTONE_INSECURE_HTTP !== "1"),
  path: "/",
};

export async function createSession(userId: string, meta?: { ip?: string; userAgent?: string }): Promise<void> {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const now = Date.now();
  const db = getDb();

  db.prepare("DELETE FROM sessions WHERE expires_at < ? OR revoked_at IS NOT NULL").run(now);

  // Limite le nombre de sessions actives par compte (révocation des plus anciennes).
  const active = db
    .prepare("SELECT token_hash FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC")
    .all(userId) as unknown as Array<{ token_hash: string }>;
  if (active.length >= MAX_ACTIVE_SESSIONS) {
    const stmt = db.prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ?");
    for (const old of active.slice(MAX_ACTIVE_SESSIONS - 1)) stmt.run(now, old.token_hash);
  }

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at, ip_hash, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    tokenHash,
    userId,
    now + SESSION_TTL_MS,
    now,
    meta?.ip ? hashIp(meta.ip) : null,
    meta?.userAgent?.slice(0, 240) ?? null,
  );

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
    getDb()
      .prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL")
      .run(Date.now(), hashToken(token));
  }
  store.set(SESSION_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

export function revokeAllSessions(userId: string): void {
  getDb()
    .prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
    .run(Date.now(), userId);
}

export interface SessionDeviceDTO {
  id: string;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  userAgent: string | null;
  current: boolean;
}

export function listUserSessions(userId: string, currentTokenHash?: string): SessionDeviceDTO[] {
  const rows = getDb()
    .prepare(
      `SELECT token_hash, created_at, last_seen_at, expires_at, user_agent
         FROM sessions
        WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
        ORDER BY created_at DESC`,
    )
    .all(userId, Date.now()) as unknown as Array<{
    token_hash: string;
    created_at: number;
    last_seen_at: number | null;
    expires_at: number;
    user_agent: string | null;
  }>;

  return rows.map((r) => ({
    id: r.token_hash.slice(0, 12),
    createdAt: new Date(r.created_at).toISOString(),
    lastSeenAt: r.last_seen_at ? new Date(r.last_seen_at).toISOString() : null,
    expiresAt: new Date(r.expires_at).toISOString(),
    userAgent: r.user_agent,
    current: currentTokenHash === r.token_hash,
  }));
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: number;
  role: UserRole;
  email_verified_at: number | null;
  mfa_enabled: number;
  status: string;
  failed_login_count: number;
  locked_until: number | null;
}

function rowToUser(row: Omit<UserRow, "password_hash" | "status" | "failed_login_count" | "locked_until">): UserDTO {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: new Date(row.created_at).toISOString(),
    role: row.role === "admin" ? "admin" : "user",
    emailVerifiedAt: row.email_verified_at ? new Date(row.email_verified_at).toISOString() : null,
    mfaEnabled: row.mfa_enabled === 1,
  };
}

/** Lit l'utilisateur connecté (sans mémoïsation — utilisable partout). */
export async function getSessionUserUncached(): Promise<UserDTO | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = getDb()
    .prepare(
      `SELECT u.id, u.email, u.name, u.created_at, u.role, u.email_verified_at, u.mfa_enabled
         FROM sessions s
         JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND u.status = 'active'`,
    )
    .get(hashToken(token), Date.now()) as unknown as Omit<
    UserRow,
    "password_hash" | "status" | "failed_login_count" | "locked_until"
  > | undefined;

  return row ? rowToUser(row) : null;
}

/** Version mémoïsée par requête pour les Server Components. */
export const getSessionUser = cache(getSessionUserUncached);

/* -------------------------------------------------------------------------- */
/*                          MFA (TOTP) & e-mail vérifié                         */
/* -------------------------------------------------------------------------- */

export function getMfaSecret(userId: string): string | null {
  const row = getDb()
    .prepare("SELECT mfa_secret_enc FROM users WHERE id = ?")
    .get(userId) as unknown as { mfa_secret_enc: string | null } | undefined;
  if (!row?.mfa_secret_enc) return null;
  try {
    return decryptText(row.mfa_secret_enc);
  } catch {
    return null;
  }
}

export function setMfaSecret(userId: string, secret: string | null, enabled: boolean): void {
  getDb()
    .prepare("UPDATE users SET mfa_secret_enc = ?, mfa_enabled = ? WHERE id = ?")
    .run(secret ? encryptText(secret) : null, enabled ? 1 : 0, userId);
}

/** Exige un code TOTP valide si le compte a activé le MFA (step-up sur actions sensibles). */
export function assertMfaIfEnabled(user: UserDTO, code: string | undefined): void {
  if (!user.mfaEnabled) return;
  const secret = getMfaSecret(user.id);
  if (!secret || !code || !verifyTotp(secret, code)) {
    throw new ApiError("Un code d'authentification à deux facteurs valide est requis.", 403, undefined, "mfa_required");
  }
}

export function createEmailVerificationToken(userId: string): string {
  const token = crypto.randomBytes(24).toString("base64url");
  const db = getDb();
  db.prepare("DELETE FROM email_verification_tokens WHERE user_id = ? AND used_at IS NULL").run(userId);
  db.prepare(
    "INSERT INTO email_verification_tokens (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).run(hashToken(token), userId, Date.now() + 24 * 60 * 60 * 1000, Date.now());
  return token;
}

export function consumeEmailVerificationToken(token: string): string | null {
  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db
    .prepare("SELECT user_id FROM email_verification_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(tokenHash, Date.now()) as unknown as { user_id: string } | undefined;
  if (!row) return null;
  db.prepare("UPDATE email_verification_tokens SET used_at = ? WHERE token_hash = ?").run(Date.now(), tokenHash);
  db.prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").run(Date.now(), row.user_id);
  return row.user_id;
}

export function safeEqual(a: string, b: string): boolean {
  return safeEqualHex(a, b);
}
