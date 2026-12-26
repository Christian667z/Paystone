import { getSessionUserUncached, setMfaSecret } from "@/lib/auth";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { verifyTotp } from "@/lib/security/totp";
import { notify } from "@/modules/notifications/service";
import { z } from "zod";

const schema = z.object({ secret: z.string().min(16).max(64), code: z.string().regex(/^\d{6}$/) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    await checkRateLimit(`mfa-enable:${user.id}`, 8, 15 * 60 * 1000);
    const { secret, code } = schema.parse(await readJson(req));
    if (!verifyTotp(secret, code)) throw new ApiError("Code de vérification invalide.", 422, { code: "invalid_totp" });

    await setMfaSecret(user.id, secret, true);
    await notify({
      userId: user.id,
      type: "mfa.enabled",
      title: "Authentification à deux facteurs activée",
      body: "Un code TOTP est désormais requis pour les opérations sensibles.",
      metadata: { event: "mfa_enabled" },
    });
    await recordAudit({
      actorUserId: user.id,
      action: "auth.mfa.enabled",
      targetType: "user",
      targetId: user.id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return ok({ mfaEnabled: true });
  } catch (error) {
    return handleApiError(error);
  }
}
