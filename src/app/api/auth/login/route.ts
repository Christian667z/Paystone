import { authenticate, createSession } from "@/lib/auth";
import { handleApiError, ok, readJson } from "@/lib/http";
import { clientIp } from "@/lib/security/rate-limit";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = clientIp(req);
    const userAgent = req.headers.get("user-agent")?.trim() || "Paystone";
    const { email, password } = loginSchema.parse(await readJson(req));

    const user = await authenticate(email, password, { ip, userAgent });
    await createSession(user.id, { ip, userAgent });
    await recordAudit({
      actorUserId: user.id,
      action: "auth.login.success",
      targetType: "user",
      targetId: user.id,
      ip,
      userAgent,
    });
    return ok(user);
  } catch (error) {
    return handleApiError(error);
  }
}
