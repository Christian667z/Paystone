import { handleApiError, ok, requireApiUser } from "@/lib/http";
import { revealCard } from "@/lib/issuing/service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_req: Request, { params }: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const secret = await revealCard(user.id, id);
    return ok(secret);
  } catch (error) {
    return handleApiError(error);
  }
}
