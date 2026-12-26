import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { IssuingError } from "@/lib/issuing/errors";
import {
  cancelCard,
  getCard,
  updateCardLimits,
  updateCardStatus,
} from "@/lib/issuing/service";
import { updateCardSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const data = updateCardSchema.parse(await readJson(req));

    const existing = getCard(user.id, id);
    if (!existing) throw new IssuingError("Carte introuvable.", 404, "card_not_found");

    let card = existing;
    if (data.status) {
      card = await updateCardStatus(user.id, id, data.status);
    }
    if (data.limitPerTx !== undefined || data.limitMonthly !== undefined) {
      card = await updateCardLimits(user.id, id, {
        ...(data.limitPerTx !== undefined ? { limitPerTx: data.limitPerTx } : {}),
        ...(data.limitMonthly !== undefined ? { limitMonthly: data.limitMonthly } : {}),
      });
    }

    return ok(card);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const card = await cancelCard(user.id, id);
    return ok(card);
  } catch (error) {
    return handleApiError(error);
  }
}
