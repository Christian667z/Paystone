import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { simulatePayment } from "@/lib/issuing/service";
import { recordAudit } from "@/lib/security/audit";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { simulateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    checkRateLimit(`simulate:${user.id}`, 30, 15 * 60 * 1000);
    const data = simulateSchema.parse(await readJson(req));

    const result = await simulatePayment(user.id, {
      cardId: data.cardId,
      merchant: data.merchant,
      category: data.category?.trim() || "general",
      // Le formulaire saisit un montant en euros → conversion en centimes.
      amount: Math.round(data.amount * 100),
    });

    recordAudit({
      actorUserId: user.id,
      action: "payment.simulated",
      targetType: "card",
      targetId: data.cardId,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
      metadata: { status: result.transaction.status, merchant: result.transaction.merchant },
    });
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
