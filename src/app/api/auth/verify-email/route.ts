import { consumeEmailVerificationToken } from "@/lib/auth";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { z } from "zod";

const schema = z.object({ token: z.string().min(16).max(128) });

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await checkRateLimit(`verify-email-consume:${clientIp(req)}`, 20, 15 * 60 * 1000);
    const { token } = schema.parse(await readJson(req));
    const userId = await consumeEmailVerificationToken(token);
    if (!userId) throw new ApiError("Jeton de vérification invalide ou expiré.", 400);
    await recordAudit({
      actorUserId: userId,
      action: "auth.email_verification",
      targetType: "user",
      targetId: userId,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
      metadata: { event: "verified" },
    });
    return ok({ verified: true });
  } catch (error) {
    return handleApiError(error);
  }
}
