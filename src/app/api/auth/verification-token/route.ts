import { createEmailVerificationToken, getSessionUserUncached } from "@/lib/auth";
import { ApiError, handleApiError, ok } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";

/**
 * Émet un jeton de vérification d'adresse e-mail.
 * Aucun fournisseur SMTP n'est intégré : le jeton n'est jamais présenté comme « envoyé ».
 * En développement (ou avec PAYSTONE_EXPOSE_VERIFICATION_TOKEN=1), il est renvoyé
 * explicitement pour permettre les tests ; en production sans SMTP, l'envoi est refusé.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    if (user.emailVerifiedAt) return ok({ alreadyVerified: true, delivered: false });
    await checkRateLimit(`verify-email:${user.id}`, 5, 60 * 60 * 1000);

    const token = await createEmailVerificationToken(user.id);
    const expose = process.env.NODE_ENV !== "production" || process.env.PAYSTONE_EXPOSE_VERIFICATION_TOKEN === "1";
    if (!expose) {
      throw new ApiError(
        "Aucun fournisseur d'envoi d'e-mails n'est configuré : la vérification par e-mail n'est pas opérationnelle.",
        503,
        undefined,
      );
    }

    await recordAudit({
      actorUserId: user.id,
      action: "auth.email_verification",
      targetType: "user",
      targetId: user.id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
      metadata: { event: "token_issued", delivered: false },
    });
    return ok({
      delivered: false,
      warning: "Aucun fournisseur d'e-mails configuré : jeton renvoyé uniquement pour les tests.",
      token,
      expiresInMinutes: 1440,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
