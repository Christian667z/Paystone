import { destroySession } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/http";

export async function POST() {
  try {
    await destroySession();
    return ok({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
