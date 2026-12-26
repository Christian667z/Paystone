import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, createTestUser } from "./helpers";

let cleanup = async () => {};
const USER_ID = "11111111-1111-4111-8111-111111111111";

beforeAll(async () => {
  cleanup = createTestDb().cleanup;
  await createTestUser(USER_ID);
});

afterAll(async () => cleanup());

describe("Limitation de débit", () => {
  it("autorise N requêtes puis lève RateLimitError", async () => {
    const { checkRateLimit, RateLimitError } = await import("@/lib/security/rate-limit");
    const key = `test-window-${Date.now()}`;
    for (let i = 0; i < 3; i++) await expect(checkRateLimit(key, 3, 60_000)).resolves.toBeUndefined();
    await expect(checkRateLimit(key, 3, 60_000)).rejects.toThrow(RateLimitError);
  });
});

describe("Secrets de carte de démonstration", () => {
  it("dérive un numéro valide (Luhn) et stable sans stocker PAN/CVC en base", async () => {
    const { deriveDemoCardSecret, isValidLuhn } = await import("@/lib/issuing/service");
    const { getDb } = await import("@/lib/db");
    const first = await deriveDemoCardSecret("card-123", 12, 2029);
    const second = await deriveDemoCardSecret("card-123", 12, 2029);
    expect(first).toEqual(second);
    expect(first.number).toHaveLength(16);
    expect(isValidLuhn(first.number)).toBe(true);
    expect(first.cvc).toMatch(/^\d{3}$/);
    const db = await getDb();
    expect(await db.prepare("SELECT name FROM sqlite_master WHERE name = 'demo_card_secrets'").get()).toBeUndefined();
  });
});

describe("Authentification et RBAC", () => {
  it("hache et vérifie les mots de passe avec sel aléatoire", async () => {
    const { hashPassword, verifyPassword } = await import("@/lib/auth");
    const a = await hashPassword("motdepasse123");
    const b = await hashPassword("motdepasse123");
    expect(a).not.toBe(b);
    expect(await verifyPassword("motdepasse123", a)).toBe(true);
    expect(await verifyPassword("autre", a)).toBe(false);
  });

  it("verrouille le compte après trop d'échecs", async () => {
    const { authenticate } = await import("@/lib/auth");
    const { getDb } = await import("@/lib/db");
    await expect(authenticate("inconnu@paystone.local", "wrongpass", { ip: "10.0.0.1", userAgent: "vitest" })).rejects.toThrow(
      /incorrect/,
    );
    for (let i = 0; i < 5; i++) {
      await expect(authenticate("test@paystone.local", "wrongpass", { ip: "10.0.0.2", userAgent: "vitest" })).rejects.toThrow(
        /incorrect/,
      );
    }
    const db = await getDb();
    const row = await db.prepare("SELECT locked_until FROM users WHERE id = ?").get<{ locked_until: number | null }>(USER_ID);
    expect(row?.locked_until).not.toBeNull();
    await expect(authenticate("test@paystone.local", "motdepasse123", { ip: "10.0.0.3", userAgent: "vitest" })).rejects.toThrow(
      /verrouillé/,
    );
  });

  it("applique le contrôle d'accès par rôle", async () => {
    const { requireRole } = await import("@/lib/http");
    const { ApiError } = await import("@/lib/api-errors");
    const user = {
      id: USER_ID,
      email: "test@paystone.local",
      name: "Test",
      createdAt: new Date().toISOString(),
      role: "user" as const,
      emailVerifiedAt: null,
      mfaEnabled: false,
    };
    expect(() => requireRole(user, ["user"])).not.toThrow();
    expect(() => requireRole(user, ["admin"])).toThrow(ApiError);
  });
});
