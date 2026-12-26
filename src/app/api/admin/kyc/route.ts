import { getDb } from "@/lib/db";
import { handleApiError, readJson, requireApiUser, requireRole } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { requireAdminStepUp, assertAdminDualControl } from "@/lib/security/dual-control";
import { notify } from "@/modules/notifications/service";
import { z } from "zod";

const schema = z.object({
  id: z.string().uuid(),
  status: z.enum(["rejected", "awaiting_provider", "verified"]),
  reason: z.string().trim().min(3).max(240).optional(),
});

/** Décision sur un dossier KYC. Le statut « verified » exige une vérification externe réelle. */
export async function PATCH(req: Request) {
  try {
    const admin = await requireApiUser(req);
    requireRole(admin, ["admin"]);
    await requireAdminStepUp(admin, req);
    await assertAdminDualControl(admin, req);
    const { id, status, reason } = schema.parse(await readJson(req));
    if (status === "verified" && process.env.PAYSTONE_KYC_PROVIDER_VERIFIED !== "1") {
      return Response.json(
        { ok: false, error: "Aucun prestataire KYC agréé n'est connecté : le statut « vérifié » ne peut pas être posé.", code: "kyc_provider_required" },
        { status: 503 },
      );
    }
    const db = await getDb();
    const row = await db.prepare("SELECT user_id FROM kyc_cases WHERE id = ?").get<{ user_id: string }>(id);
    if (!row) return Response.json({ ok: false, error: "Dossier KYC introuvable." }, { status: 404 });
    await db
      .prepare("UPDATE kyc_cases SET status = ?, rejection_reason = ?, reviewed_by = ?, updated_at = ? WHERE id = ?")
      .run(status, reason ?? null, admin.id, Date.now(), id);
    await recordAudit({
      actorUserId: admin.id,
      action: "kyc.decision",
      targetType: "kyc_case",
      targetId: id,
      metadata: { status, reason },
    });
    await notify({
      userId: row.user_id,
      type: "security.alert",
      title: "Mise à jour de votre dossier d'identité",
      body: `Statut : ${status}${reason ? ` · ${reason}` : ""}`,
      metadata: { kycCaseId: id },
    });
    return Response.json({ ok: true, data: { status } });
  } catch (error) {
    return handleApiError(error);
  }
}
