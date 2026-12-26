import crypto from "node:crypto";
import { getDb, withTransaction } from "@/lib/db";
import { getNotificationPreferences, notify } from "@/modules/notifications/service";

export type LedgerTransactionType =
  | "DEPOSIT"
  | "FX_CONVERSION"
  | "CARD_TOPUP"
  | "REFUND"
  | "FEE"
  | "ADMIN_ADJUSTMENT";

export interface LedgerTransferInput {
  idempotencyKey: string;
  type: LedgerTransactionType;
  userId: string;
  fromWalletId: string;
  toWalletId: string;
  amountMinor: number;
  currency: string;
  fxQuoteId?: string | null;
  provider?: string | null;
  providerRef?: string | null;
  metadata?: Record<string, unknown>;
}

export interface LedgerTransferResult {
  transactionId: string;
  alreadyPosted: boolean;
  debitBalanceAfter: number;
  creditBalanceAfter: number;
}

interface WalletRow {
  id: string;
  user_id: string | null;
  owner_type: "user" | "system";
  code: string;
  currency: string;
  available_balance: number;
  reserved_balance: number;
  status: string;
}

export class LedgerError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = "LedgerError";
  }
}

/**
 * Écrit une opération à double entrée de façon atomique :
 * 1 ligne `financial_transactions` + 2 lignes immuables `ledger_entries` (DEBIT/CREDIT)
 * + mise à jour des deux soldes, dans la même transaction SQL.
 */
export async function postTransfer(input: LedgerTransferInput): Promise<LedgerTransferResult> {
  if (!input.idempotencyKey || input.idempotencyKey.length < 8) {
    throw new LedgerError("Clé d'idempotence invalide.", "invalid_idempotency_key");
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new LedgerError("Le montant doit être un entier positif en unité minimale.", "invalid_amount");
  }
  if (input.fromWalletId === input.toWalletId) {
    throw new LedgerError("Les comptes débiteur et créditeur doivent être distincts.", "same_wallet");
  }

  return withTransaction(async (db) => {
    const existing = await db
      .prepare("SELECT id FROM financial_transactions WHERE idempotency_key = ?")
      .get<{ id: string }>(input.idempotencyKey);
    if (existing) {
      const entries = await db
        .prepare("SELECT direction, balance_after FROM ledger_entries WHERE transaction_id = ?")
        .all<{ direction: string; balance_after: number }>(existing.id);
      return {
        transactionId: existing.id,
        alreadyPosted: true,
        debitBalanceAfter: entries.find((e) => e.direction === "DEBIT")?.balance_after ?? 0,
        creditBalanceAfter: entries.find((e) => e.direction === "CREDIT")?.balance_after ?? 0,
      };
    }

    const getWallet = db.prepare("SELECT * FROM wallets WHERE id = ?");
    const from = await getWallet.get<WalletRow>(input.fromWalletId);
    const to = await getWallet.get<WalletRow>(input.toWalletId);
    if (!from || !to) throw new LedgerError("Compte introuvable.", "wallet_not_found");
    if (from.status !== "active" || to.status !== "active") {
      throw new LedgerError("Un des comptes n'est pas actif.", "wallet_inactive");
    }
    if (from.currency !== input.currency || to.currency !== input.currency) {
      throw new LedgerError("Les comptes et l'opération doivent avoir la même devise.", "currency_mismatch");
    }
    if (from.owner_type === "user" && from.available_balance < input.amountMinor) {
      throw new LedgerError("Solde disponible insuffisant.", "insufficient_funds");
    }

    const now = Date.now();
    const transactionId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO financial_transactions
           (id, idempotency_key, type, status, user_id, from_wallet_id, to_wallet_id,
            amount_minor, currency, fx_quote_id, provider, provider_ref, metadata, created_at)
         VALUES (?, ?, ?, 'posted', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        transactionId,
        input.idempotencyKey,
        input.type,
        input.userId,
        from.id,
        to.id,
        input.amountMinor,
        input.currency,
        input.fxQuoteId ?? null,
        input.provider ?? null,
        input.providerRef ?? null,
        JSON.stringify(input.metadata ?? {}),
        now,
      );

    await db
      .prepare("UPDATE wallets SET available_balance = available_balance - ?, updated_at = ? WHERE id = ?")
      .run(input.amountMinor, now, from.id);
    const debitBalanceAfter = (
      await db.prepare("SELECT available_balance FROM wallets WHERE id = ?").get<{ available_balance: number }>(from.id)
    )!.available_balance;
    await db
      .prepare(
        `INSERT INTO ledger_entries (id, transaction_id, wallet_id, direction, amount_minor, currency, balance_after, created_at)
         VALUES (?, ?, ?, 'DEBIT', ?, ?, ?, ?)`,
      )
      .run(crypto.randomUUID(), transactionId, from.id, input.amountMinor, input.currency, debitBalanceAfter, now);

    await db
      .prepare("UPDATE wallets SET available_balance = available_balance + ?, updated_at = ? WHERE id = ?")
      .run(input.amountMinor, now, to.id);
    const creditBalanceAfter = (
      await db.prepare("SELECT available_balance FROM wallets WHERE id = ?").get<{ available_balance: number }>(to.id)
    )!.available_balance;
    await db
      .prepare(
        `INSERT INTO ledger_entries (id, transaction_id, wallet_id, direction, amount_minor, currency, balance_after, created_at)
         VALUES (?, ?, ?, 'CREDIT', ?, ?, ?, ?)`,
      )
      .run(crypto.randomUUID(), transactionId, to.id, input.amountMinor, input.currency, creditBalanceAfter, now);

    if (from.owner_type === "user" && from.user_id) {
      const prefs = await getNotificationPreferences(from.user_id);
      if (prefs.lowBalance && debitBalanceAfter < prefs.lowBalanceThresholdMinor) {
        await notify({
          userId: from.user_id,
          type: "balance.low",
          title: "Solde faible",
          body: `Votre portefeuille ${from.currency} est descendu à ${(debitBalanceAfter / 100).toFixed(2)} ${from.currency}.`,
          metadata: { walletId: from.id, balanceAfter: debitBalanceAfter },
        });
      }
    }

    const balance = await db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN direction = 'DEBIT' THEN -amount_minor ELSE amount_minor END), 0) AS total
           FROM ledger_entries WHERE transaction_id = ?`,
      )
      .get<{ total: number }>(transactionId);
    if (Number(balance?.total ?? 0) !== 0) {
      throw new LedgerError("Écriture comptable déséquilibrée.", "unbalanced_transaction");
    }

    return { transactionId, alreadyPosted: false, debitBalanceAfter, creditBalanceAfter };
  });
}

/** Conversion HTG → USD : transaction à deux jambes de devises différentes, liée à un devis figé. */
export async function postFxConversion(input: {
  quoteId: string;
  userId: string;
  fromWalletId: string;
  toWalletId: string;
  amountInMinor: number;
  amountOutMinor: number;
  rateMicro: number;
  source: string;
  marginBps: number;
  feeMinor: number;
}): Promise<{ transactionId: string; alreadyPosted: boolean }> {
  return withTransaction(async (db) => {
    const quote = await db
      .prepare("SELECT accepted_transaction_id FROM fx_quotes WHERE id = ? AND user_id = ?")
      .get<{ accepted_transaction_id: string | null }>(input.quoteId, input.userId);
    if (!quote) throw new LedgerError("Devis de change introuvable.", "quote_not_found");
    if (quote.accepted_transaction_id) return { transactionId: quote.accepted_transaction_id, alreadyPosted: true };

    const getWallet = db.prepare("SELECT * FROM wallets WHERE id = ?");
    const from = await getWallet.get<WalletRow>(input.fromWalletId);
    const to = await getWallet.get<WalletRow>(input.toWalletId);
    if (!from || !to || from.user_id !== input.userId || to.user_id !== input.userId) {
      throw new LedgerError("Portefeuilles invalides.", "wallet_not_found");
    }
    if (from.currency !== "HTG" || to.currency !== "USD") {
      throw new LedgerError("Conversion attendue : HTG → USD.", "currency_mismatch");
    }
    if (from.available_balance < input.amountInMinor) {
      throw new LedgerError("Solde HTG insuffisant pour la conversion.", "insufficient_funds");
    }

    const now = Date.now();
    const transactionId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO financial_transactions
           (id, idempotency_key, type, status, user_id, from_wallet_id, to_wallet_id,
            amount_minor, currency, fx_quote_id, metadata, created_at)
         VALUES (?, ?, 'FX_CONVERSION', 'posted', ?, ?, ?, ?, 'HTG', ?, ?, ?)`,
      )
      .run(
        transactionId,
        `fx:${input.quoteId}`,
        input.userId,
        from.id,
        to.id,
        input.amountInMinor,
        input.quoteId,
        JSON.stringify({
          amountOutMinor: input.amountOutMinor,
          rateMicro: input.rateMicro,
          source: input.source,
          marginBps: input.marginBps,
          feeMinor: input.feeMinor,
        }),
        now,
      );

    await db
      .prepare("UPDATE wallets SET available_balance = available_balance - ?, updated_at = ? WHERE id = ?")
      .run(input.amountInMinor, now, from.id);
    const debitBalanceAfter = (
      await db.prepare("SELECT available_balance FROM wallets WHERE id = ?").get<{ available_balance: number }>(from.id)
    )!.available_balance;
    await db
      .prepare(
        `INSERT INTO ledger_entries (id, transaction_id, wallet_id, direction, amount_minor, currency, balance_after, created_at)
         VALUES (?, ?, ?, 'DEBIT', ?, 'HTG', ?, ?)`,
      )
      .run(crypto.randomUUID(), transactionId, from.id, input.amountInMinor, debitBalanceAfter, now);

    await db
      .prepare("UPDATE wallets SET available_balance = available_balance + ?, updated_at = ? WHERE id = ?")
      .run(input.amountOutMinor, now, to.id);
    const creditBalanceAfter = (
      await db.prepare("SELECT available_balance FROM wallets WHERE id = ?").get<{ available_balance: number }>(to.id)
    )!.available_balance;
    await db
      .prepare(
        `INSERT INTO ledger_entries (id, transaction_id, wallet_id, direction, amount_minor, currency, balance_after, created_at)
         VALUES (?, ?, ?, 'CREDIT', ?, 'USD', ?, ?)`,
      )
      .run(crypto.randomUUID(), transactionId, to.id, input.amountOutMinor, creditBalanceAfter, now);

    await db.prepare("UPDATE fx_quotes SET accepted_transaction_id = ? WHERE id = ?").run(transactionId, input.quoteId);
    return { transactionId, alreadyPosted: false };
  });
}

export interface LedgerEntryDTO {
  id: string;
  transactionId: string;
  walletId: string;
  direction: "DEBIT" | "CREDIT";
  amountMinor: number;
  currency: string;
  balanceAfter: number;
  createdAt: string;
  type?: string;
  metadata?: string;
}

export async function listWalletEntries(walletId: string, limit = 100): Promise<LedgerEntryDTO[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT e.*, t.type, t.metadata
         FROM ledger_entries e
         JOIN financial_transactions t ON t.id = e.transaction_id
        WHERE e.wallet_id = ?
        ORDER BY e.created_at DESC, e.id DESC
        LIMIT ?`,
    )
    .all<{
      id: string;
      transaction_id: string;
      wallet_id: string;
      direction: "DEBIT" | "CREDIT";
      amount_minor: number;
      currency: string;
      balance_after: number;
      created_at: number;
      type: string;
      metadata: string;
    }>(walletId, Math.min(Math.max(1, limit), 500));
  return rows.map((r) => ({
    id: r.id,
    transactionId: r.transaction_id,
    walletId: r.wallet_id,
    direction: r.direction,
    amountMinor: r.amount_minor,
    currency: r.currency,
    balanceAfter: r.balance_after,
    createdAt: new Date(r.created_at).toISOString(),
    type: r.type,
    metadata: r.metadata,
  }));
}

/** Contrôle de réconciliation : équilibre par transaction et concordance des soldes. */
export async function reconcileLedger(): Promise<{
  ok: boolean;
  checkedTransactions: number;
  checkedWallets: number;
  mismatches: string[];
}> {
  const db = await getDb();
  const mismatches: string[] = [];

  const transactions = await db
    .prepare(
      `SELECT t.id, t.type,
              COALESCE(SUM(CASE WHEN e.direction = 'DEBIT' THEN -e.amount_minor ELSE e.amount_minor END), 0) AS delta,
              COUNT(e.id) AS legs
         FROM financial_transactions t
         LEFT JOIN ledger_entries e ON e.transaction_id = t.id
        GROUP BY t.id, t.type`,
    )
    .all<{ id: string; type: string; delta: number; legs: number }>();
  for (const row of transactions) {
    if (row.type === "FX_CONVERSION") {
      if (Number(row.legs) !== 2) mismatches.push(`Conversion ${row.id} incomplète (${row.legs} écritures).`);
    } else if (Number(row.delta) !== 0 || Number(row.legs) !== 2) {
      mismatches.push(`Transaction ${row.id} déséquilibrée (${row.delta}, ${row.legs} écritures).`);
    }
  }

  const wallets = await db.prepare("SELECT id, code, currency, available_balance FROM wallets").all<{
    id: string;
    code: string;
    currency: string;
    available_balance: number;
  }>();
  const computed = await db
    .prepare(
      `SELECT wallet_id,
              COALESCE(SUM(CASE WHEN direction = 'DEBIT' THEN -amount_minor ELSE amount_minor END), 0) AS balance
         FROM ledger_entries GROUP BY wallet_id`,
    )
    .all<{ wallet_id: string; balance: number }>();
  const byWallet = new Map(computed.map((r) => [r.wallet_id, Number(r.balance)]));
  for (const wallet of wallets) {
    const expected = byWallet.get(wallet.id) ?? 0;
    if (Number(wallet.available_balance) !== expected) {
      mismatches.push(`Compte ${wallet.code} : solde ${wallet.available_balance} ≠ ledger ${expected}.`);
    }
  }

  const txCount = await db.prepare("SELECT COUNT(*) AS n FROM financial_transactions").get<{ n: number }>();
  return {
    ok: mismatches.length === 0,
    checkedTransactions: Number(txCount?.n ?? 0),
    checkedWallets: wallets.length,
    mismatches,
  };
}
