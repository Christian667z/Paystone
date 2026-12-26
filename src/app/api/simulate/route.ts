import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { simulatePayment } from "@/lib/issuing/service";
import { simulateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    const data = simulateSchema.parse(await readJson(req));

    const result = await simulatePayment(user.id, {
      cardId: data.cardId,
      merchant: data.merchant,
      category: data.category?.trim() || "general",
      // Le formulaire saisit un montant en euros → conversion en centimes.
      amount: Math.round(data.amount * 100),
    });

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
