import { getSessionUserUncached } from "@/lib/auth";
import { ApiError, handleApiError, ok } from "@/lib/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { generateTotpSecret, otpauthUri } from "@/lib/security/totp";
import { assertSameOrigin } from "@/lib/security/origin";

/** Génère un secret TOTP non encore activé : l'activation exige un code valide. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    await checkRateLimit(`mfa-setup:${user.id}`, 5, 15 * 60 * 1000);

    const secret = generateTotpSecret();
    return ok(
      { secret, otpauthUri: otpauthUri(secret, user.email) },
      200,
      { "Cache-Control": "no-store, private" },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
