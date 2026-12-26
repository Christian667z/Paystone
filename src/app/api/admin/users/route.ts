import { getDb } from "@/lib/db";
import { handleApiError, readJson, requireApiUser, requireRole } from "@/lib/http";
import { revokeAllSessions } from "@/lib/auth";
import { recordAudit } from "@/lib/security/audit";
import { requireAdminStepUp, assertAdminDualControl } from "@/lib/security/dual-control";
import { z } from "zod";

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const db = await getDb();
    const rows = await db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.status, u.email_verified_at, u.mfa_enabled, u.created_at,
                (SELECT COUNT(*) FROM wallets w WHERE w.user_id = u.id AND w.owner_type = 'user') AS wallets_count
           FROM users u
          WHERE ? = '' OR lower(u.email) LIKE ? OR lower(u.name) LIKE ?
          ORDER BY u.created_at DESC LIMIT 100`,
      )
      .all(q, `%${q}%`, `%${q}%`);
    return Response.json({ ok: true, data: { users: rows } });
  } catch (error) {
    return handleApiError(error);
  }
}

const patchSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["user", "admin"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export async function PATCH(req: Request) {
  try {
    const admin = await requireApiUser(req);
    requireRole(admin, ["admin"]);
    await requireAdminStepUp(admin, req);
    await assertAdminDualControl(admin, req);
    const { userId, role, status } = patchSchema.parse(await readJson(req));
    if (userId === admin.id && (role === "user" || status === "disabled")) {
      return Response.json({ ok: false, error: "Vous ne pouvez pas désactiver votre propre compte administrateur." }, { status: 400 });
    }
    const db = await getDb();
    const current = await db.prepare("SELECT id, role, status FROM users WHERE id = ?").get<{ id: string; role: string; status: string }>(userId);
    if (!current) return Response.json({ ok: false, error: "Utilisateur introuvable." }, { status: 404 });
    await db
      .prepare("UPDATE users SET role = ?, status = ? WHERE id = ?")
      .run(role ?? current.role, status ?? current.status, userId);
    if (status === "disabled") await revokeAllSessions(userId);
    await recordAudit({
      actorUserId: admin.id,
      action: "admin.access",
      targetType: "user",
      targetId: userId,
      metadata: { role, status },
    });
    return Response.json({ ok: true, data: { updated: true } });
  } catch (error) {
    return handleApiError(error);
  }
}
