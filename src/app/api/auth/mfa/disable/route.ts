import { getMfaSecret, getSessionUserUncached, setMfaSecret } from "@/lib/auth";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { verifyTotp } from "@/lib/security/totp";
import { notify } from "@/modules/notifications/service";
import { z } from "zod";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    await checkRateLimit(`mfa-disable:${user.id}`, 8, 15 * 60 * 1000);
    const { code } = schema.parse(await readJson(req));
    const secret = await getMfaSecret(user.id);
    if (!secret || !verifyTotp(secret, code)) throw new ApiError("Code de vérification invalide.", 422);

    await setMfaSecret(user.id, null, false);
    await notify({
      userId: user.id,
      type: "mfa.disabled",
      title: "Authentification à deux facteurs désactivée",
      body: "Les opérations sensibles ne nécessitent plus de code TOTP.",
      metadata: { event: "mfa_disabled" },
    });
    await recordAudit({
      actorUserId: user.id,
      action: "auth.mfa.disabled",
      targetType: "user",
      targetId: user.id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return ok({ mfaEnabled: false });
  } catch (error) {
    return handleApiError(error);
  }
}
