import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function createTestDb(): { dbPath: string; cleanup: () => Promise<void> } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paystone-test-"));
  const dbPath = path.join(dir, "test.db");
  process.env.PAYSTONE_DB_PATH = dbPath;
  delete process.env.DATABASE_URL;
  process.env.PAYSTONE_MASTER_KEY = "test-master-key-paystone-0123456789";
  delete (globalThis as unknown as Record<string, unknown>).__paystoneSqlite;
  return {
    dbPath,
    cleanup: async () => {
      const { closeDb } = await import("@/lib/db");
      await closeDb();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function createTestUser(
  id = "11111111-1111-4111-8111-111111111111",
  email = "test@paystone.local",
): Promise<void> {
  const { getDb } = await import("@/lib/db");
  const db = await getDb();
  await db
    .prepare(
      `INSERT OR IGNORE INTO users (id, email, name, password_hash, created_at)
       VALUES (?, ?, 'Test User', 'salt:hash', ?)`,
    )
    .run(id, email, Date.now());
  const now = Date.now();
  for (const [suffix, currency] of [
    ["1", "HTG"],
    ["2", "USD"],
  ] as const) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO wallets (id, user_id, owner_type, code, currency, available_balance, reserved_balance, status, created_at, updated_at)
         VALUES (?, ?, 'user', ?, ?, 0, 0, 'active', ?, ?)`,
      )
      .run(`aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${suffix}`, id, `USER_${id}_${currency}`, currency, now, now);
  }
}
