import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { simulatePayment } from "@/lib/issuing/service";
import { recordAudit } from "@/lib/security/audit";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { notify } from "@/modules/notifications/service";
import { simulateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    await checkRateLimit(`simulate:${user.id}`, 30, 15 * 60 * 1000);
    const data = simulateSchema.parse(await readJson(req));

    const result = await simulatePayment(user.id, {
      cardId: data.cardId,
      merchant: data.merchant,
      category: data.category?.trim() || "general",
      // Le formulaire saisit un montant en euros → conversion en centimes.
      amount: Math.round(data.amount * 100),
    });

    const accepted = result.transaction.status === "captured" || result.transaction.status === "pending";
    await notify({
      userId: user.id,
      type: accepted ? "payment.accepted" : "payment.declined",
      title: accepted ? "Paiement accepté" : "Paiement refusé",
      body: `${result.transaction.merchant} · ${(result.transaction.amount / 100).toFixed(2)} ${result.transaction.currency.toUpperCase()}${result.transaction.declineReason ? ` · ${result.transaction.declineReason}` : ""}`,
      metadata: { cardId: data.cardId, transactionId: result.transaction.id },
    });
    await recordAudit({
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
