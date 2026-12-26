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
 * Limitation persistante par fenêtre fixe, atomique (`BEGIN IMMEDIATE` / `SERIALIZABLE`).
 * La clé est hachée pour ne pas conserver d'adresse IP ni d'e-mail en clair.
 */
export async function checkRateLimit(
  rawKey: string,
  maxRequests: number,
  windowMs: number,
  now: number = Date.now(),
): Promise<void> {
  const key = await hmacHex(`ratelimit:${rawKey}`);
  const windowStart = Math.floor(now / windowMs) * windowMs;

  await withTransaction(async (db) => {
    await db.prepare("DELETE FROM rate_limits WHERE key = ? AND window_start < ?").run(key, windowStart - windowMs);
    const row = await db
      .prepare("SELECT count FROM rate_limits WHERE key = ? AND window_start = ?")
      .get<{ count: number }>(key, windowStart);
    const count = row?.count ?? 0;
    if (count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
      throw new RateLimitError(retryAfter);
    }
    if (row) {
      await db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ? AND window_start = ?").run(key, windowStart);
    } else {
      await db.prepare("INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)").run(key, windowStart);
    }
  });
}

export function clientIp(req: Request): string {
  const trustedProxy = process.env.PAYSTONE_TRUST_PROXY === "1";
  const forwarded = trustedProxy ? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() : undefined;
  return forwarded || req.headers.get("x-real-ip")?.trim() || "local";
}
