import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { IssuingError } from "@/lib/issuing/errors";
import { cancelCard, getCard, updateCardLimits, updateCardStatus } from "@/lib/issuing/service";
import { recordAudit } from "@/lib/security/audit";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { notify } from "@/modules/notifications/service";
import { updateCardSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const user = await requireApiUser(req);
    const { id } = await params;
    const data = updateCardSchema.parse(await readJson(req));

    const existing = await getCard(user.id, id);
    if (!existing) throw new IssuingError("Carte introuvable.", 404, "card_not_found");
    await checkRateLimit(`card-update:${user.id}`, 60, 15 * 60 * 1000);

    let card = existing;
    if (data.status) {
      card = await updateCardStatus(user.id, id, data.status);
      await notify({
        userId: user.id,
        type: data.status === "inactive" ? "card.frozen" : "card.reactivated",
        title: data.status === "inactive" ? "Carte gelée" : "Carte réactivée",
        body: `La carte « ${card.label} » (•••• ${card.last4}) ${data.status === "inactive" ? "est gelée" : "est de nouveau active"}.`,
        metadata: { cardId: id },
      });
      await recordAudit({
        actorUserId: user.id,
        action: "card.status_changed",
        targetType: "card",
        targetId: id,
        ip: clientIp(req),
        userAgent: req.headers.get("user-agent"),
        metadata: { status: data.status },
      });
    }
    if (data.limitPerTx !== undefined || data.limitMonthly !== undefined) {
      card = await updateCardLimits(user.id, id, {
        ...(data.limitPerTx !== undefined ? { limitPerTx: data.limitPerTx } : {}),
        ...(data.limitMonthly !== undefined ? { limitMonthly: data.limitMonthly } : {}),
      });
      await recordAudit({
        actorUserId: user.id,
        action: "card.limits_updated",
        targetType: "card",
        targetId: id,
        ip: clientIp(req),
        userAgent: req.headers.get("user-agent"),
        metadata: { limitPerTx: data.limitPerTx, limitMonthly: data.limitMonthly },
      });
    }

    return ok(card);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: Request, { params }: RouteContext) {
  try {
    const user = await requireApiUser(req);
    const { id } = await params;
    const card = await cancelCard(user.id, id);
    await notify({
      userId: user.id,
      type: "card.canceled",
      title: "Carte annulée",
      body: `La carte « ${card.label} » a été annulée définitivement.`,
      metadata: { cardId: id },
    });
    await recordAudit({
      actorUserId: user.id,
      action: "card.canceled",
      targetType: "card",
      targetId: id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return ok(card);
  } catch (error) {
    return handleApiError(error);
  }
}
