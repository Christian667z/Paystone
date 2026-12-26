import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { createCard } from "@/lib/issuing/service";
import { createCardSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    const input = createCardSchema.parse(await readJson(req));
    const card = await createCard(user.id, input);
    return ok(card, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
