-- PAYSTONE — schéma PostgreSQL cible (ledger à double entrée, portefeuilles, sécurité)
-- À appliquer avec `psql "$DATABASE_URL" -f db/migrations/001_init.sql`
-- Les montants sont des entiers en unité minimale (centimes HTG / USD), jamais des floats.

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  email_verified_at BIGINT,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_enc TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  failed_login_count INTEGER NOT NULL DEFAULT 0,
  locked_until BIGINT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_hash TEXT,
  user_agent TEXT,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  last_seen_at BIGINT,
  revoked_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('user', 'system')),
  code TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL CHECK (currency IN ('HTG', 'USD')),
  available_balance BIGINT NOT NULL DEFAULT 0,
  reserved_balance BIGINT NOT NULL DEFAULT 0 CHECK (reserved_balance >= 0),
  status TEXT NOT NULL DEFAULT 'active',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE (user_id, currency),
  CONSTRAINT chk_user_wallet_non_negative CHECK (owner_type = 'system' OR available_balance >= 0)
);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id UUID PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('DEPOSIT','FX_CONVERSION','CARD_TOPUP','REFUND','FEE','ADMIN_ADJUSTMENT')),
  status TEXT NOT NULL DEFAULT 'posted',
  user_id UUID NOT NULL REFERENCES users(id),
  from_wallet_id UUID REFERENCES wallets(id),
  to_wallet_id UUID REFERENCES wallets(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  fx_quote_id UUID,
  provider TEXT,
  provider_ref TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);

-- Écritures immuables : une transaction = exactement 2 jambes (DEBIT/CREDIT).
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY,
  transaction_id UUID NOT NULL REFERENCES financial_transactions(id),
  wallet_id UUID NOT NULL REFERENCES wallets(id),
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  balance_after BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  UNIQUE (transaction_id, wallet_id, direction)
);
CREATE INDEX IF NOT EXISTS idx_ledger_wallet ON ledger_entries(wallet_id, created_at DESC);

CREATE OR REPLACE FUNCTION forbid_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries is append-only';
END; $$;
DROP TRIGGER IF EXISTS trg_ledger_no_update ON ledger_entries;
CREATE TRIGGER trg_ledger_no_update BEFORE UPDATE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();
DROP TRIGGER IF EXISTS trg_ledger_no_delete ON ledger_entries;
CREATE TRIGGER trg_ledger_no_delete BEFORE DELETE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  actor_user_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  ip_hash TEXT,
  user_agent TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);
DROP TRIGGER IF EXISTS trg_audit_no_update ON audit_logs;
CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON audit_logs FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();
DROP TRIGGER IF EXISTS trg_audit_no_delete ON audit_logs;
CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

CREATE TABLE IF NOT EXISTS fx_rates (
  id UUID PRIMARY KEY,
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  rate_micro BIGINT NOT NULL CHECK (rate_micro > 0),
  source TEXT NOT NULL,
  margin_bps INTEGER NOT NULL DEFAULT 0 CHECK (margin_bps >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id),
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS fx_quotes (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  amount_in_minor BIGINT NOT NULL CHECK (amount_in_minor > 0),
  amount_out_minor BIGINT NOT NULL CHECK (amount_out_minor > 0),
  rate_micro BIGINT NOT NULL CHECK (rate_micro > 0),
  source TEXT NOT NULL,
  margin_bps INTEGER NOT NULL,
  fee_minor BIGINT NOT NULL DEFAULT 0,
  expires_at BIGINT NOT NULL,
  accepted_transaction_id UUID,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS fee_config (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  amount_minor BIGINT NOT NULL DEFAULT 0 CHECK (amount_minor >= 0),
  percent_bps INTEGER NOT NULL DEFAULT 0 CHECK (percent_bps >= 0),
  currency TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id),
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS deposit_requests (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_ref TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY,
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  received_at BIGINT NOT NULL,
  UNIQUE (provider, event_id)
);

-- Comptes système de compensation et de revenus.
INSERT INTO wallets (id, owner_type, code, currency) VALUES
  ('00000000-0000-4000-8000-000000000001', 'system', 'SYSTEM_CLEARING_HTG', 'HTG'),
  ('00000000-0000-4000-8000-000000000002', 'system', 'SYSTEM_CLEARING_USD', 'USD'),
  ('00000000-0000-4000-8000-000000000003', 'system', 'SYSTEM_REVENUE_USD', 'USD'),
  ('00000000-0000-4000-8000-000000000004', 'system', 'SYSTEM_CARD_FUNDING_USD', 'USD')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  payments BOOLEAN NOT NULL DEFAULT TRUE,
  security BOOLEAN NOT NULL DEFAULT TRUE,
  low_balance BOOLEAN NOT NULL DEFAULT TRUE,
  low_balance_threshold_minor BIGINT NOT NULL DEFAULT 1000,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS kyc_cases (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending_review',
  payload_enc TEXT NOT NULL,
  rejection_reason TEXT,
  reviewed_by UUID REFERENCES users(id),
  submitted_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY,
  type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','done','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  available_at BIGINT NOT NULL,
  last_error TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_due ON jobs(status, available_at);

CREATE TABLE IF NOT EXISTS admin_approvals (
  id UUID PRIMARY KEY,
  action TEXT NOT NULL,
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  approver_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  used_at BIGINT
);
