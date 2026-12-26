import { createSession, getSessionUserUncached, hashPassword, revokeAllSessions, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ApiError, handleApiError, readJson } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { notify } from "@/modules/notifications/service";
import { z } from "zod";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Le nouveau mot de passe doit contenir au moins 8 caractères.").max(128),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    await checkRateLimit(`password:${user.id}`, 5, 15 * 60 * 1000);
    const { currentPassword, newPassword } = schema.parse(await readJson(req));

    const db = await getDb();
    const row = await db
      .prepare("SELECT password_hash FROM users WHERE id = ?")
      .get(user.id) as unknown as { password_hash: string } | undefined;
    if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
      throw new ApiError("Mot de passe actuel incorrect.", 401);
    }
    if (currentPassword === newPassword) {
      throw new ApiError("Le nouveau mot de passe doit être différent.", 422);
    }

    const nextHash = await hashPassword(newPassword);
    await db
      .prepare("UPDATE users SET password_hash = ?, failed_login_count = 0, locked_until = NULL WHERE id = ?")
      .run(nextHash, user.id);
    await revokeAllSessions(user.id);
    await createSession(user.id, {
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
    await recordAudit({
      actorUserId: user.id,
      action: "auth.password_changed",
      targetType: "user",
      targetId: user.id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    await notify({
      userId: user.id,
      type: "security.alert",
      title: "Mot de passe modifié",
      body: "Les autres appareils ont été déconnectés.",
      metadata: { event: "password_changed" },
    });
    return Response.json({ ok: true, data: { updated: true } });
  } catch (error) {
    return handleApiError(error);
  }
}
