import crypto from "node:crypto";
import { getMasterKey } from "../db";

/** HMAC-SHA256 hexadécimal avec la clé maîtresse du serveur. */
export async function hmacHex(data: string, key?: Buffer): Promise<string> {
  return crypto.createHmac("sha256", key ?? (await getMasterKey())).update(data).digest("hex");
}

/** Hachage irréversible d'une adresse IP pour les journaux d'audit. */
export async function hashIp(ip: string | null | undefined): Promise<string | null> {
  if (!ip) return null;
  return await hmacHex(`ip:${ip.trim()}`);
}

async function encryptionKey(): Promise<Buffer> {
  return crypto
    .createHash("sha256")
    .update(Buffer.concat([await getMasterKey(), Buffer.from("paystone-pii-v1")]))
    .digest();
}

/** Chiffrement AES-256-GCM de données personnelles au repos. Format : `v1:<iv>:<tag>:<ct>`. */
export async function encryptText(plain: string): Promise<string> {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", await encryptionKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${ct.toString("base64url")}`;
}

export async function decryptText(payload: string): Promise<string> {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Chiffrement invalide.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", await encryptionKey(), Buffer.from(parts[1], "base64url"));
  decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8");
}

/** Comparaison en temps constant de deux chaînes hexadécimales de même longueur. */
export function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

const SENSITIVE_KEY =
  /pass(word|phrase)?|secret|token|cvc|cvv|pan|card_?number|otp|mfa|api[-_]?key|private[-_]?key|cookie/i;

/** Retire tout champ sensible avant écriture dans un journal. */
export function redactMetadata(value: unknown): string {
  const seen = new WeakSet<object>();
  const clean = (input: unknown): unknown => {
    if (input === null || typeof input !== "object") {
      return typeof input === "string" ? input.slice(0, 500) : input;
    }
    if (seen.has(input)) return "[cycle]";
    seen.add(input);
    if (Array.isArray(input)) return input.slice(0, 25).map(clean);
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(input as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : clean(child);
    }
    return out;
  };
  try {
    return JSON.stringify(clean(value)) ?? "{}";
  } catch {
    return "{}";
  }
}
