import crypto from "node:crypto";
import { getDb } from "../db";
import { hashIp, redactMetadata } from "./crypto";

export type AuditAction =
  | "auth.register"
  | "auth.login.success"
  | "auth.login.failed"
  | "auth.logout"
  | "auth.email_verification"
  | "auth.mfa.enabled"
  | "auth.mfa.disabled"
  | "auth.session.revoked"
  | "auth.session.revoked_all"
  | "auth.password_changed"
  | "kyc.submitted"
  | "kyc.decision"
  | "cardholder.created"
  | "card.created"
  | "card.revealed"
  | "card.status_changed"
  | "card.limits_updated"
  | "card.canceled"
  | "payment.simulated"
  | "wallet.created"
  | "ledger.posted"
  | "fx.quote.created"
  | "fx.rate.updated"
  | "fee.updated"
  | "deposit.requested"
  | "webhook.received"
  | "admin.access";

export async function recordAudit(params: {
  actorUserId?: string | null;
  action: AuditAction;
  targetType?: string | null;
  targetId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: unknown;
}): Promise<void> {
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, ip_hash, user_agent, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      crypto.randomUUID(),
      params.actorUserId ?? null,
      params.action,
      params.targetType ?? null,
      params.targetId ?? null,
      await hashIp(params.ip),
      params.userAgent?.slice(0, 240) ?? null,
      redactMetadata(params.metadata ?? {}),
      Date.now(),
    );
}
