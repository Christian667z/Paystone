import crypto from "node:crypto";
import { ApiError } from "@/lib/api-errors";
import { getDb, getSystemWalletId, withTransaction } from "@/lib/db";
import { recordAudit } from "@/lib/security/audit";
import { postTransfer } from "@/modules/ledger/ledger";
import { getUserWalletByCurrency } from "@/modules/wallet/wallet";
import { MonCashProvider } from "./providers/moncash";
import { NatCashProvider } from "./providers/natcash";
import type { PaymentProvider, PaymentProviderCode } from "./providers/types";

const DEPOSIT_TTL_MS = 15 * 60 * 1000;

export function getPaymentProvider(code: string): PaymentProvider {
  if (code === "moncash") return new MonCashProvider();
  if (code === "natcash") return new NatCashProvider();
  throw new ApiError("Moyen de paiement inconnu.", 400);
}

export interface DepositRequestDTO {
  id: string;
  provider: PaymentProviderCode;
  amountMinor: number;
  currency: "HTG";
  status: string;
  providerRef: string | null;
  expiresAt: string;
  createdAt: string;
}

interface DepositRow {
  id: string;
  user_id: string;
  provider: string;
  amount_minor: number;
  currency: string;
  status: string;
  provider_ref: string | null;
  idempotency_key: string;
  expires_at: number;
  created_at: number;
}

function toDto(row: DepositRow): DepositRequestDTO {
  return {
    id: row.id,
    provider: row.provider as PaymentProviderCode,
    amountMinor: row.amount_minor,
    currency: "HTG",
    status: row.status,
    providerRef: row.provider_ref,
    expiresAt: new Date(row.expires_at).toISOString(),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Crée une demande de dépôt : le prestataire doit être configuré et authentifié. */
export async function requestDeposit(input: {
  userId: string;
  providerCode: string;
  amountHtgMinor: number;
  idempotencyKey: string;
  phone?: string;
}): Promise<DepositRequestDTO> {
  if (!Number.isSafeInteger(input.amountHtgMinor) || input.amountHtgMinor <= 0) {
    throw new ApiError("Le montant doit être un entier positif en centimes HTG.", 422);
  }
  const provider = getPaymentProvider(input.providerCode);
  const now = Date.now();
  const id = crypto.randomUUID();
  const expiresAt = now + DEPOSIT_TTL_MS;

  const existing = getDb()
    .prepare("SELECT * FROM deposit_requests WHERE idempotency_key = ? AND user_id = ?")
    .get(input.idempotencyKey, input.userId) as unknown as DepositRow | undefined;
  if (existing) return toDto(existing);

  getDb()
    .prepare(
      `INSERT INTO deposit_requests
         (id, user_id, provider, amount_minor, currency, status, provider_ref, idempotency_key, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'HTG', 'pending', NULL, ?, ?, ?, ?)`,
    )
    .run(id, input.userId, provider.code, input.amountHtgMinor, input.idempotencyKey, expiresAt, now, now);

  // Appel prestataire : lève ProviderNotConfiguredError (503) si non opérationnel.
  const remote = await provider.createDepositRequest({
    requestId: id,
    userId: input.userId,
    amountMinor: input.amountHtgMinor,
    currency: "HTG",
    idempotencyKey: input.idempotencyKey,
    expiresAt,
    phone: input.phone,
  });

  getDb()
    .prepare("UPDATE deposit_requests SET provider_ref = ?, updated_at = ? WHERE id = ?")
    .run(remote.providerRef, Date.now(), id);
  recordAudit({
    actorUserId: input.userId,
    action: "deposit.requested",
    targetType: "deposit_request",
    targetId: id,
    metadata: { provider: provider.code, amountMinor: input.amountHtgMinor },
  });
  return toDto(getDb().prepare("SELECT * FROM deposit_requests WHERE id = ?").get(id) as unknown as DepositRow);
}

/**
 * Traite une notification authentifiée : signature → anti-rejeu → vérification auprès du
 * prestataire → écriture idempotente dans le ledger → crédit du portefeuille.
 */
export async function processProviderWebhook(
  providerCode: string,
  req: Request,
): Promise<{ accepted: boolean; duplicate: boolean; transactionId?: string }> {
  const provider = getPaymentProvider(providerCode);
  const verified = await provider.verifyWebhook(req);
  if (!verified.valid || !verified.eventId || !verified.providerRef) {
    throw new ApiError("Signature de webhook invalide ou charges manquantes.", 400);
  }

  const db = getDb();
  const seen = db
    .prepare("SELECT id FROM webhook_events WHERE provider = ? AND event_id = ?")
    .get(provider.code, verified.eventId!) as unknown as { id: string } | undefined;
  if (seen) return { accepted: true, duplicate: true };

  const deposit = db
    .prepare("SELECT * FROM deposit_requests WHERE provider = ? AND provider_ref = ?")
    .get(provider.code, verified.providerRef!) as unknown as DepositRow | undefined;
  if (!deposit) {
    db.prepare(
      "INSERT INTO webhook_events (id, provider, event_id, status, error, received_at) VALUES (?, ?, ?, 'ignored', ?, ?)",
    ).run(crypto.randomUUID(), provider.code, verified.eventId!, "unknown_provider_ref", Date.now());
    return { accepted: true, duplicate: false };
  }

  // Vérification auprès du prestataire : jamais de crédit sur la seule notification.
  const confirmation = await provider.verifyWithProvider(verified.providerRef!);
  if (!confirmation.confirmed || confirmation.amountMinor !== deposit.amount_minor || confirmation.currency !== "HTG") {
    db.prepare(
      "INSERT INTO webhook_events (id, provider, event_id, status, error, received_at) VALUES (?, ?, ?, 'rejected', ?, ?)",
    ).run(crypto.randomUUID(), provider.code, verified.eventId!, "provider_verification_failed", Date.now());
    throw new ApiError("La transaction n'a pas été confirmée par le prestataire.", 400);
  }

  // Toutes les écritures financières sont atomiques et synchrones.
  return withTransaction(() => {
    const txDb = getDb();
    const duplicateEvent = txDb
      .prepare("SELECT id FROM webhook_events WHERE provider = ? AND event_id = ?")
      .get(provider.code, verified.eventId!) as unknown as { id: string } | undefined;
    if (duplicateEvent) return { accepted: true, duplicate: true };

    const wallet = getUserWalletByCurrency(deposit.user_id, "HTG");
    const result = postTransfer({
      idempotencyKey: `deposit:${provider.code}:${verified.providerRef}`,
      type: "DEPOSIT",
      userId: deposit.user_id,
      fromWalletId: getSystemWalletId("SYSTEM_CLEARING_HTG"),
      toWalletId: wallet.id,
      amountMinor: deposit.amount_minor,
      currency: "HTG",
      provider: provider.code,
      providerRef: verified.providerRef,
    });

    txDb.prepare("UPDATE deposit_requests SET status = 'completed', updated_at = ? WHERE id = ?").run(Date.now(), deposit.id);
    txDb.prepare(
      "INSERT INTO webhook_events (id, provider, event_id, status, error, received_at) VALUES (?, ?, ?, 'processed', NULL, ?)",
    ).run(crypto.randomUUID(), provider.code, verified.eventId!, Date.now());
    recordAudit({
      actorUserId: deposit.user_id,
      action: "ledger.posted",
      targetType: "financial_transaction",
      targetId: result.transactionId,
      metadata: { type: "DEPOSIT", provider: provider.code, amountMinor: deposit.amount_minor },
    });
    return { accepted: true, duplicate: false, transactionId: result.transactionId };
  });
}

export function listDepositRequests(userId: string): DepositRequestDTO[] {
  const rows = getDb()
    .prepare("SELECT * FROM deposit_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 100")
    .all(userId) as unknown as DepositRow[];
  return rows.map(toDto);
}
