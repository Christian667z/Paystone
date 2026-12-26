import { assertMfaIfEnabled } from "@/lib/auth";
import { handleApiError, ok, requireApiUser } from "@/lib/http";
import { revealCard } from "@/lib/issuing/service";
import { recordAudit } from "@/lib/security/audit";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const NO_STORE = { "Cache-Control": "no-store, max-age=0, private", "X-Content-Type-Options": "nosniff" };

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const user = await requireApiUser(req);
    const { id } = await params;
    await checkRateLimit(`reveal:${user.id}`, 10, 15 * 60 * 1000);
    await assertMfaIfEnabled(user, req.headers.get("x-mfa-code") ?? undefined);

    const secret = await revealCard(user.id, id);
    await recordAudit({
      actorUserId: user.id,
      action: "card.revealed",
      targetType: "card",
      targetId: id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return ok(secret, 200, NO_STORE);
  } catch (error) {
    return handleApiError(error);
  }
}
