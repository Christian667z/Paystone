import crypto from "node:crypto";
import { getSessionUserUncached, listUserSessions, revokeAllSessions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ApiError, handleApiError, ok } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { clientIp } from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    const cookie = (await import("next/headers")).cookies();
    const token = (await cookie).get("paystone_session")?.value;
    const currentHash = token ? crypto.createHash("sha256").update(token).digest("hex") : undefined;
    return ok({ sessions: await listUserSessions(user.id, currentHash) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    const body = (await req.json().catch(() => ({}))) as { all?: boolean; id?: string };
    const ip = clientIp(req);
    const userAgent = req.headers.get("user-agent");

    if (body.all === true) {
      await revokeAllSessions(user.id);
      await recordAudit({
        actorUserId: user.id,
        action: "auth.session.revoked_all",
        targetType: "user",
        targetId: user.id,
        ip,
        userAgent,
      });
      return ok({ revoked: "all" });
    }

    if (typeof body.id === "string" && /^[a-f0-9]{12}$/.test(body.id)) {
      const db = await getDb();
      const result = await db
        .prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND substr(token_hash, 1, 12) = ? AND revoked_at IS NULL")
        .run(Date.now(), user.id, body.id);
      await recordAudit({
        actorUserId: user.id,
        action: "auth.session.revoked",
        targetType: "session",
        targetId: body.id,
        ip,
        userAgent,
      });
      return ok({ revoked: result.changes });
    }

    throw new ApiError("Identifiant de session invalide.", 400);
  } catch (error) {
    return handleApiError(error);
  }
}
