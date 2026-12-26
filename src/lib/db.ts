import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Base locale `node:sqlite` (Node.js >= 22.13) avec migrations versionnées.
 *
 * En production, définir `DATABASE_URL` bascule la couche financière vers PostgreSQL
 * (voir `src/modules/platform/db-postgres.ts` et `db/migrations/001_init.sql`).
 * La base locale conserve : comptes, sessions, métadonnées de cartes, et — en mode
 * démo uniquement — des transactions fictives. Aucun PAN/CVC n'est stocké en clair.
 */

const BASE_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS cardholders (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  status TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, mode)
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'demo',
  provider_card_id TEXT NOT NULL,
  label TEXT NOT NULL,
  kind TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'eur',
  last4 TEXT NOT NULL,
  exp_month INTEGER NOT NULL,
  exp_year INTEGER NOT NULL,
  brand TEXT NOT NULL DEFAULT 'Visa',
  status TEXT NOT NULL DEFAULT 'active',
  limit_per_tx INTEGER,
  limit_monthly INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cards_user ON cards(user_id, mode);
CREATE INDEX IF NOT EXISTS idx_cards_provider ON cards(provider_card_id);

CREATE TABLE IF NOT EXISTS demo_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'eur',
  merchant TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  city TEXT,
  country TEXT,
  status TEXT NOT NULL DEFAULT 'captured',
  decline_reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_demo_tx_user ON demo_transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_demo_tx_card ON demo_transactions(card_id);
`;

const FINTECH_SCHEMA = `
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  ip_hash TEXT,
  user_agent TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_user_id);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS wallets (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL DEFAULT 'user' CHECK (owner_type IN ('user', 'system')),
  code TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL,
  -- Les comptes système de compensation peuvent être débiteurs (créances fournisseurs) ;
  -- les portefeuilles utilisateurs ne peuvent jamais l'être.
  available_balance INTEGER NOT NULL DEFAULT 0 CHECK (owner_type = 'system' OR available_balance >= 0),
  reserved_balance INTEGER NOT NULL DEFAULT 0 CHECK (reserved_balance >= 0),
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (user_id, currency)
);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  from_wallet_id TEXT REFERENCES wallets(id),
  to_wallet_id TEXT REFERENCES wallets(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  fx_quote_id TEXT,
  provider TEXT,
  provider_ref TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fin_tx_user ON financial_transactions(user_id, created_at);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES financial_transactions(id),
  wallet_id TEXT NOT NULL REFERENCES wallets(id),
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  balance_after INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_tx_wallet_dir ON ledger_entries(transaction_id, wallet_id, direction);
CREATE INDEX IF NOT EXISTS idx_ledger_wallet ON ledger_entries(wallet_id, created_at);

CREATE TRIGGER IF NOT EXISTS trg_ledger_entries_no_update
BEFORE UPDATE ON ledger_entries BEGIN SELECT RAISE(ABORT, 'ledger_entries is append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_entries_no_delete
BEFORE DELETE ON ledger_entries BEGIN SELECT RAISE(ABORT, 'ledger_entries is append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;

CREATE TABLE IF NOT EXISTS fx_rates (
  id TEXT PRIMARY KEY,
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  rate_micro INTEGER NOT NULL CHECK (rate_micro > 0),
  source TEXT NOT NULL,
  margin_bps INTEGER NOT NULL DEFAULT 0 CHECK (margin_bps >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fx_quotes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  amount_in_minor INTEGER NOT NULL CHECK (amount_in_minor > 0),
  amount_out_minor INTEGER NOT NULL CHECK (amount_out_minor > 0),
  rate_micro INTEGER NOT NULL CHECK (rate_micro > 0),
  source TEXT NOT NULL,
  margin_bps INTEGER NOT NULL,
  fee_minor INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  accepted_transaction_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fee_config (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (amount_minor >= 0),
  percent_bps INTEGER NOT NULL DEFAULT 0 CHECK (percent_bps >= 0),
  currency TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT REFERENCES users(id),
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS deposit_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_ref TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  received_at INTEGER NOT NULL,
  UNIQUE (provider, event_id)
);
`;

function addColumnIfMissing(db: DatabaseSync, table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

type GlobalWithDb = typeof globalThis & {
  __paystoneDb?: DatabaseSync;
  __paystoneTxDepth?: number;
};

const globalForDb = globalThis as GlobalWithDb;

export function getDbPath(): string {
  const custom = process.env.PAYSTONE_DB_PATH?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "paystone.db");
}

function migrate(db: DatabaseSync): void {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)");
  const applied = new Set(
    (db.prepare("SELECT version FROM schema_migrations").all() as unknown as Array<{ version: number }>).map(
      (r) => r.version,
    ),
  );

  if (!applied.has(1)) {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(BASE_SCHEMA);
      db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?)").run(Date.now());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (!applied.has(2)) {
    db.exec("BEGIN IMMEDIATE");
    try {
      addColumnIfMissing(db, "users", "role", "TEXT NOT NULL DEFAULT 'user'");
      addColumnIfMissing(db, "users", "email_verified_at", "INTEGER");
      addColumnIfMissing(db, "users", "mfa_enabled", "INTEGER NOT NULL DEFAULT 0");
      addColumnIfMissing(db, "users", "mfa_secret_enc", "TEXT");
      addColumnIfMissing(db, "users", "status", "TEXT NOT NULL DEFAULT 'active'");
      addColumnIfMissing(db, "users", "failed_login_count", "INTEGER NOT NULL DEFAULT 0");
      addColumnIfMissing(db, "users", "locked_until", "INTEGER");

      addColumnIfMissing(db, "sessions", "ip_hash", "TEXT");
      addColumnIfMissing(db, "sessions", "user_agent", "TEXT");
      addColumnIfMissing(db, "sessions", "revoked_at", "INTEGER");
      addColumnIfMissing(db, "sessions", "last_seen_at", "INTEGER");

      db.exec(FINTECH_SCHEMA);
      const now = Date.now();
      // Comptes système de compensation / revenus / financement (double entrée).
      const insertSystem = db.prepare(
        `INSERT OR IGNORE INTO wallets (id, user_id, owner_type, code, currency, available_balance, reserved_balance, status, created_at, updated_at)
         VALUES (?, NULL, 'system', ?, ?, 0, 0, 'active', ?, ?)`,
      );
      for (const [code, currency] of [
        ["SYSTEM_CLEARING_HTG", "HTG"],
        ["SYSTEM_CLEARING_USD", "USD"],
        ["SYSTEM_REVENUE_USD", "USD"],
        ["SYSTEM_CARD_FUNDING_USD", "USD"],
      ] as const) {
        insertSystem.run(crypto.randomUUID(), code, currency, now, now);
      }
      // Portefeuilles HTG/USD pour les comptes déjà existants.
      const users = db.prepare("SELECT id FROM users").all() as unknown as Array<{ id: string }>;
      const insertWallet = db.prepare(
        `INSERT OR IGNORE INTO wallets (id, user_id, owner_type, code, currency, available_balance, reserved_balance, status, created_at, updated_at)
         VALUES (?, ?, 'user', ?, ?, 0, 0, 'active', ?, ?)`,
      );
      for (const user of users) {
        for (const currency of ["HTG", "USD"]) {
          insertWallet.run(crypto.randomUUID(), user.id, `USER_${user.id}_${currency}`, currency, now, now);
        }
      }
      // Les secrets de cartes de démonstration ne sont plus stockés en clair.
      db.exec("DROP TABLE IF EXISTS demo_card_secrets");
      db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (2, ?)").run(Date.now());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (!applied.has(3)) {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          type TEXT NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          metadata TEXT NOT NULL DEFAULT '{}',
          read_at INTEGER,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS notification_preferences (
          user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          payments INTEGER NOT NULL DEFAULT 1,
          security INTEGER NOT NULL DEFAULT 1,
          low_balance INTEGER NOT NULL DEFAULT 1,
          low_balance_threshold_minor INTEGER NOT NULL DEFAULT 1000,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS kyc_cases (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'pending_review',
          payload_enc TEXT NOT NULL,
          rejection_reason TEXT,
          reviewed_by TEXT,
          submitted_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_kyc_user ON kyc_cases(user_id);

        CREATE TABLE IF NOT EXISTS support_tickets (
          id TEXT PRIMARY KEY,
          user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
          email TEXT NOT NULL,
          subject TEXT NOT NULL,
          body TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'open',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_support_created ON support_tickets(created_at DESC);
      `);
      db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (3, ?)").run(Date.now());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}

/** Ferme la connexion locale (utilisé par les tests pour libérer le fichier). */
export function closeDb(): void {
  if (globalForDb.__paystoneDb) {
    globalForDb.__paystoneDb.close();
    globalForDb.__paystoneDb = undefined;
  }
}

export function getDb(): DatabaseSync {
  if (globalForDb.__paystoneDb) return globalForDb.__paystoneDb;

  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  migrate(db);

  globalForDb.__paystoneDb = db;
  return db;
}

/** Exécute `fn` dans une transaction SQLite `BEGIN IMMEDIATE` (supporte l'imbrication). */
export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  const depth = globalForDb.__paystoneTxDepth ?? 0;
  if (depth > 0) return fn(db);

  db.exec("BEGIN IMMEDIATE");
  globalForDb.__paystoneTxDepth = 1;
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    globalForDb.__paystoneTxDepth = 0;
  }
}

/**
 * Clé maîtresse locale : `PAYSTONE_MASTER_KEY` (hex ≥ 32 caractères) ou clé générée
 * et conservée dans `app_settings`. En production, une clé externe (KMS) est requise.
 */
export function getMasterKey(): Buffer {
  const fromEnv = process.env.PAYSTONE_MASTER_KEY?.trim();
  if (fromEnv) return crypto.createHash("sha256").update(fromEnv).digest();

  const db = getDb();
  const row = db.prepare("SELECT value FROM app_settings WHERE key = 'master_key'").get() as unknown as
    | { value: string }
    | undefined;
  if (row) return Buffer.from(row.value, "hex");

  const generated = crypto.randomBytes(32);
  db.prepare("INSERT INTO app_settings (key, value, created_at) VALUES ('master_key', ?, ?)").run(
    generated.toString("hex"),
    Date.now(),
  );
  if (process.env.NODE_ENV === "production") {
    console.warn("[paystone] PAYSTONE_MASTER_KEY absent : clé locale générée. Configurez un KMS en production.");
  }
  return generated;
}

/** Crée les portefeuilles HTG et USD d'un utilisateur (idempotent). */
export function ensureUserWallets(userId: string): void {
  const db = getDb();
  const now = Date.now();
  for (const currency of ["HTG", "USD"]) {
    db.prepare(
      `INSERT OR IGNORE INTO wallets (id, user_id, owner_type, code, currency, available_balance, reserved_balance, status, created_at, updated_at)
       VALUES (?, ?, 'user', ?, ?, 0, 0, 'active', ?, ?)`,
    ).run(crypto.randomUUID(), userId, `USER_${userId}_${currency}`, currency, now, now);
  }
}

/** Retourne l'identifiant d'un compte système par code. */
export function getSystemWalletId(code: string): string {
  const row = getDb().prepare("SELECT id FROM wallets WHERE owner_type = 'system' AND code = ?").get(code) as unknown as
    | { id: string }
    | undefined;
  if (!row) throw new Error(`Compte système manquant : ${code}`);
  return row.id;
}
