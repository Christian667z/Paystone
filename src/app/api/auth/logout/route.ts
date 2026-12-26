import { destroySession, getSessionUserUncached } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { clientIp } from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    await destroySession();
    if (user) {
      await recordAudit({
        actorUserId: user.id,
        action: "auth.logout",
        targetType: "user",
        targetId: user.id,
        ip: clientIp(req),
        userAgent: req.headers.get("user-agent"),
      });
    }
    return ok({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
