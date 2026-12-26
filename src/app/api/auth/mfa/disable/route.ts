import { getMfaSecret, getSessionUserUncached, setMfaSecret } from "@/lib/auth";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { verifyTotp } from "@/lib/security/totp";
import { z } from "zod";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    checkRateLimit(`mfa-disable:${user.id}`, 8, 15 * 60 * 1000);
    const { code } = schema.parse(await readJson(req));
    const secret = getMfaSecret(user.id);
    if (!secret || !verifyTotp(secret, code)) throw new ApiError("Code de vérification invalide.", 422);

    setMfaSecret(user.id, null, false);
    recordAudit({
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
