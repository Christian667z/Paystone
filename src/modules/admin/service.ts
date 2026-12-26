import crypto from "node:crypto";
import { getDb, getSystemWalletId } from "@/lib/db";
import { ApiError } from "@/lib/api-errors";
import { recordAudit } from "@/lib/security/audit";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { postTransfer, reconcileLedger } from "@/modules/ledger/ledger";
import { listFeeConfigs } from "@/modules/pricing/pricing";
import { getUserWalletByCurrency } from "@/modules/wallet/wallet";

export async function getAdminOverview() {
  const db = await getDb();
  const usersRow = await db.prepare("SELECT COUNT(*) AS n FROM users").get<{ n: number }>();
  const wallets = await db
    .prepare(
      `SELECT code, owner_type, currency, available_balance
         FROM wallets WHERE owner_type = 'system' OR currency = 'USD'
        ORDER BY owner_type DESC, code`,
    )
    .all<{ code: string; owner_type: string; currency: string; available_balance: number }>();
  const audit = await db
    .prepare(
      `SELECT id, actor_user_id, action, target_type, target_id, ip_hash, metadata, created_at
         FROM audit_logs ORDER BY created_at DESC LIMIT 50`,
    )
    .all<{
      id: string;
      actor_user_id: string | null;
      action: string;
      target_type: string | null;
      target_id: string | null;
      ip_hash: string | null;
      metadata: string;
      created_at: number;
    }>();
  const deposits = await db
    .prepare("SELECT id, user_id, provider, amount_minor, status, created_at FROM deposit_requests ORDER BY created_at DESC LIMIT 50")
    .all();
  const kycCases = await db
    .prepare("SELECT id, user_id, status, rejection_reason, submitted_at FROM kyc_cases ORDER BY submitted_at DESC LIMIT 50")
    .all<{ id: string; user_id: string; status: string; rejection_reason: string | null; submitted_at: number }>();
  const supportTickets = await db
    .prepare("SELECT id, user_id, email, subject, body, status, created_at FROM support_tickets ORDER BY created_at DESC LIMIT 50")
    .all<{ id: string; user_id: string | null; email: string; subject: string; body: string; status: string; created_at: number }>();
  const notifRow = await db.prepare("SELECT COUNT(*) AS n FROM notifications").get<{ n: number }>();
  const jobs = await db.prepare("SELECT id, type, status, attempts, last_error, created_at FROM jobs ORDER BY created_at DESC LIMIT 20").all<{
    id: string; type: string; status: string; attempts: number; last_error: string | null; created_at: number;
  }>();
  const usersList = await db
    .prepare("SELECT id, email, name, role, status, mfa_enabled, created_at FROM users ORDER BY created_at DESC LIMIT 20")
    .all<{ id: string; email: string; name: string; role: string; status: string; mfa_enabled: number; created_at: number }>();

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
    users: Number(usersRow?.n ?? 0),
    wallets,
    reconciliation: await reconcileLedger(),
    activeFxRate: await getActiveFxRate(),
    fees: await listFeeConfigs(),
    audit: audit.map((row) => ({ ...row, createdAt: new Date(row.created_at).toISOString() })),
    deposits,
    kycCases: kycCases.map((k) => ({ ...k, submittedAt: new Date(k.submitted_at).toISOString() })),
    supportTickets: supportTickets.map((t) => ({ ...t, createdAt: new Date(t.created_at).toISOString() })),
    notificationsCount: Number(notifRow?.n ?? 0),
    jobs: jobs.map((j) => ({ ...j, createdAt: new Date(j.created_at).toISOString() })),
    usersList: usersList.map((u) => ({ ...u, mfaEnabled: u.mfa_enabled === 1, createdAt: new Date(u.created_at).toISOString() })),
    compliance,
  };
}

/** Ajustement administratif contrôlé : toujours écrit dans le ledger, jamais de modification directe de solde. */
export async function postAdminAdjustment(input: {
  adminId: string;
  userId: string;
  currency: "HTG" | "USD";
  amountMinor: number;
  direction: "CREDIT_USER" | "DEBIT_USER";
  reason: string;
}): Promise<{ transactionId: string }> {
  if (!input.reason.trim() || input.reason.trim().length < 5) {
    throw new ApiError("Un motif d'ajustement détaillé (5 caractères minimum) est obligatoire.", 422);
  }
  const db = await getDb();
  const userExists = await db.prepare("SELECT id FROM users WHERE id = ?").get(input.userId);
  if (!userExists) throw new ApiError("Utilisateur introuvable.", 404);
  const wallet = await getUserWalletByCurrency(input.userId, input.currency);
  const clearing = await getSystemWalletId(`SYSTEM_CLEARING_${input.currency}`);
  const credit = input.direction === "CREDIT_USER";

  const result = await postTransfer({
    idempotencyKey: `admin-adjust:${crypto.randomUUID()}`,
    type: "ADMIN_ADJUSTMENT",
    userId: input.userId,
    fromWalletId: credit ? clearing : wallet.id,
    toWalletId: credit ? wallet.id : clearing,
    amountMinor: input.amountMinor,
    currency: input.currency,
    metadata: { adminId: input.adminId, reason: input.reason.trim() },
  });
  await recordAudit({
    actorUserId: input.adminId,
    action: "ledger.posted",
    targetType: "financial_transaction",
    targetId: result.transactionId,
    metadata: { type: "ADMIN_ADJUSTMENT", userId: input.userId, direction: input.direction, reason: input.reason.trim() },
  });
  return { transactionId: result.transactionId };
}
