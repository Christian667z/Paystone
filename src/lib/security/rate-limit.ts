import { withTransaction } from "../db";
import { hmacHex } from "./crypto";

export class RateLimitError extends Error {
  retryAfterSeconds: number;

  constructor(retryAfterSeconds: number, message = "Trop de tentatives. Veuillez patienter avant de réessayer.") {
    super(message);
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Limitation persistante par fenêtre fixe, atomique (`BEGIN IMMEDIATE`).
 * La clé est hachée pour ne pas conserver d'adresse IP ni d'e-mail en clair.
 */
export function checkRateLimit(
  rawKey: string,
  maxRequests: number,
  windowMs: number,
  now: number = Date.now(),
): void {
  const key = hmacHex(`ratelimit:${rawKey}`);
  const windowStart = Math.floor(now / windowMs) * windowMs;

  withTransaction((db) => {
    db.prepare("DELETE FROM rate_limits WHERE key = ? AND window_start < ?").run(key, windowStart - windowMs);
    const row = db
      .prepare("SELECT count FROM rate_limits WHERE key = ? AND window_start = ?")
      .get(key, windowStart) as unknown as { count: number } | undefined;
    const count = row?.count ?? 0;
    if (count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
      throw new RateLimitError(retryAfter);
    }
    if (row) {
      db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ? AND window_start = ?").run(key, windowStart);
    } else {
      db.prepare("INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)").run(key, windowStart);
    }
  });
}

export function clientIp(req: Request): string {
  // En production, ne faire confiance à X-Forwarded-For que derrière un proxy configuré.
  const trustedProxy = process.env.PAYSTONE_TRUST_PROXY === "1";
  const forwarded = trustedProxy ? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() : undefined;
  return forwarded || req.headers.get("x-real-ip")?.trim() || "local";
}
