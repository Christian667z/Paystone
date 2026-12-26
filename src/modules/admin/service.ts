import crypto from "node:crypto";
import { getDb, getSystemWalletId } from "@/lib/db";
import { ApiError } from "@/lib/api-errors";
import { recordAudit } from "@/lib/security/audit";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { postTransfer, reconcileLedger } from "@/modules/ledger/ledger";
import { listFeeConfigs } from "@/modules/pricing/pricing";
import { getUserWalletByCurrency } from "@/modules/wallet/wallet";

export function getAdminOverview() {
  const db = getDb();
  const users = (db.prepare("SELECT COUNT(*) AS n FROM users").get() as unknown as { n: number }).n;
  const wallets = db
    .prepare(
      `SELECT code, owner_type, currency, available_balance
         FROM wallets WHERE owner_type = 'system' OR currency = 'USD'
        ORDER BY owner_type DESC, code`,
    )
    .all() as unknown as Array<{ code: string; owner_type: string; currency: string; available_balance: number }>;
  const audit = db
    .prepare(
      `SELECT id, actor_user_id, action, target_type, target_id, ip_hash, metadata, created_at
         FROM audit_logs ORDER BY created_at DESC LIMIT 50`,
    )
    .all() as unknown as Array<{
    id: string;
    actor_user_id: string | null;
    action: string;
    target_type: string | null;
    target_id: string | null;
    ip_hash: string | null;
    metadata: string;
    created_at: number;
  }>;
  const deposits = db
    .prepare("SELECT id, user_id, provider, amount_minor, status, created_at FROM deposit_requests ORDER BY created_at DESC LIMIT 50")
    .all();
  const kycCases = db
    .prepare("SELECT id, user_id, status, rejection_reason, submitted_at FROM kyc_cases ORDER BY submitted_at DESC LIMIT 50")
    .all() as unknown as Array<{ id: string; user_id: string; status: string; rejection_reason: string | null; submitted_at: number }>;
  const supportTickets = db
    .prepare("SELECT id, user_id, email, subject, body, status, created_at FROM support_tickets ORDER BY created_at DESC LIMIT 50")
    .all() as unknown as Array<{ id: string; user_id: string | null; email: string; subject: string; body: string; status: string; created_at: number }>;
  const notificationsCount = (
    db.prepare("SELECT COUNT(*) AS n FROM notifications").get() as unknown as { n: number }
  ).n;

  // Liste de conformité explicite : aucune case n'est cochée par simple implémentation technique.
  const compliance = [
    { item: "Conditions générales, confidentialité et remboursements publiés", status: "documentation publiée — à valider juridiquement" },
    { item: "Vérification d'identité (KYC) documentaire par prestataire agréé", status: "non opérationnel — dossiers en attente de revue" },
    { item: "Contrôles AML / sanctions et obligations réglementaires haïtiennes", status: "non implémenté" },
    { item: "Fournisseur de dépôts MonCash / NatCash", status: "non opérationnel — accès requis" },
    { item: "Émetteur de cartes compatible marché haïtien (Freda Pay ou autre)", status: "non opérationnel — validation requise" },
    { item: "Certification PCI-DSS et audit de sécurité indépendant", status: "non obtenu" },
    { item: "Canal de support humain et SMTP transactionnel", status: "non configuré" },
  ];

  return {
    users,
    wallets,
    reconciliation: reconcileLedger(),
    activeFxRate: getActiveFxRate(),
    fees: listFeeConfigs(),
    audit: audit.map((row) => ({ ...row, createdAt: new Date(row.created_at).toISOString() })),
    deposits,
    kycCases: kycCases.map((k) => ({ ...k, submittedAt: new Date(k.submitted_at).toISOString() })),
    supportTickets: supportTickets.map((t) => ({ ...t, createdAt: new Date(t.created_at).toISOString() })),
    notificationsCount,
    compliance,
  };
}

/** Ajustement administratif contrôlé : toujours écrit dans le ledger, jamais de modification directe de solde. */
export function postAdminAdjustment(input: {
  adminId: string;
  userId: string;
  currency: "HTG" | "USD";
  amountMinor: number;
  direction: "CREDIT_USER" | "DEBIT_USER";
  reason: string;
}): { transactionId: string } {
  if (!input.reason.trim() || input.reason.trim().length < 5) {
    throw new ApiError("Un motif d'ajustement détaillé (5 caractères minimum) est obligatoire.", 422);
  }
  const userExists = getDb().prepare("SELECT id FROM users WHERE id = ?").get(input.userId);
  if (!userExists) throw new ApiError("Utilisateur introuvable.", 404);
  const wallet = getUserWalletByCurrency(input.userId, input.currency);
  const clearing = getSystemWalletId(`SYSTEM_CLEARING_${input.currency}`);
  const credit = input.direction === "CREDIT_USER";

  const result = postTransfer({
    idempotencyKey: `admin-adjust:${crypto.randomUUID()}`,
    type: "ADMIN_ADJUSTMENT",
    userId: input.userId,
    fromWalletId: credit ? clearing : wallet.id,
    toWalletId: credit ? wallet.id : clearing,
    amountMinor: input.amountMinor,
    currency: input.currency,
    metadata: { adminId: input.adminId, reason: input.reason.trim() },
  });
  recordAudit({
    actorUserId: input.adminId,
    action: "ledger.posted",
    targetType: "financial_transaction",
    targetId: result.transactionId,
    metadata: { type: "ADMIN_ADJUSTMENT", userId: input.userId, direction: input.direction, reason: input.reason.trim() },
  });
  return { transactionId: result.transactionId };
}
