import crypto from "node:crypto";
import { ApiError } from "../api-errors";
import { getDb } from "../db";
import { assertMfaIfEnabled } from "../auth";
import type { UserDTO } from "../types";
import { recordAudit } from "./audit";

/** Exige le MFA pour tout accès admin si PAYSTONE_REQUIRE_ADMIN_MFA=1. */
export async function requireAdminStepUp(user: UserDTO, req: Request): Promise<void> {
  if (process.env.PAYSTONE_REQUIRE_ADMIN_MFA === "1" && !user.mfaEnabled) {
    throw new ApiError("Le MFA est obligatoire pour les administrateurs.", 403, undefined, "admin_mfa_required");
  }
  await assertMfaIfEnabled(user, req.headers.get("x-mfa-code") ?? undefined);
}

/**
 * Règle des quatre yeux (maker/checker) : si PAYSTONE_ADMIN_DUAL_CONTROL=1,
 * une seconde session administrateur distincte doit approuver l'opération via
 * l'en-tête `X-Paystone-Approver-Session`.
 */
export async function assertAdminDualControl(actor: UserDTO, req: Request): Promise<void> {
  if (process.env.PAYSTONE_ADMIN_DUAL_CONTROL !== "1") return;
  const token = req.headers.get("x-paystone-approver-session")?.trim();
  if (!token) {
    throw new ApiError("Une seconde approbation administrateur est requise.", 403, undefined, "dual_control_required");
  }
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const db = await getDb();
  const approver = await db
    .prepare(
      `SELECT u.id FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND u.role = 'admin' AND u.status = 'active'`,
    )
    .get<{ id: string }>(hash, Date.now());
  if (!approver || approver.id === actor.id) {
    throw new ApiError("L'approbation doit provenir d'un second administrateur distinct.", 403, undefined, "dual_control_invalid");
  }
  await recordAudit({
    actorUserId: approver.id,
    action: "admin.access",
    targetType: "approval",
    metadata: { approvedFor: actor.id },
  });
}
