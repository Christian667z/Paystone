import { ApiError, handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { createCard } from "@/lib/issuing/service";
import { recordAudit } from "@/lib/security/audit";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createCardSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    if (process.env.PAYSTONE_REQUIRE_EMAIL_VERIFICATION === "1" && !user.emailVerifiedAt) {
      throw new ApiError("Vérifiez votre adresse e-mail avant d'émettre une carte.", 403);
    }
    await checkRateLimit(`card-create:${user.id}`, 20, 60 * 60 * 1000);
    const input = createCardSchema.parse(await readJson(req));
    const card = await createCard(user.id, input);
    await recordAudit({
      actorUserId: user.id,
      action: "card.created",
      targetType: "card",
      targetId: card.id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
      metadata: { kind: card.kind, label: card.label },
    });
    return ok(card, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
