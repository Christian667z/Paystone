import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Base SQLite locale (module natif `node:sqlite`, Node.js >= 22.13).
 *
 * Elle stocke :
 *  - les comptes Paystone et leurs sessions
 *  - le profil d'émetteur (cardholder Stripe ou simulé)
 *  - les métadonnées des cartes (jamais le numéro complet ni le CVC en mode Stripe)
 *  - en mode démo uniquement : les secrets simulés et les transactions fictives
 */

const SCHEMA = `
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

-- Un profil émetteur par utilisateur et par mode (« demo » ou « stripe ») :
-- les données de démo et Stripe restent séparées même avec la même base SQLite.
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

-- Mode démo uniquement : coordonnées simulées des cartes
CREATE TABLE IF NOT EXISTS demo_card_secrets (
  card_id TEXT PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  cvc TEXT NOT NULL
);

-- Mode démo uniquement : paiements simulés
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

type GlobalWithDb = typeof globalThis & {
  __paystoneDb?: DatabaseSync;
};

const globalForDb = globalThis as GlobalWithDb;

export function getDbPath(): string {
  const custom = process.env.PAYSTONE_DB_PATH?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "paystone.db");
}

export function getDb(): DatabaseSync {
  if (globalForDb.__paystoneDb) return globalForDb.__paystoneDb;

  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);

  globalForDb.__paystoneDb = db;
  return db;
}
