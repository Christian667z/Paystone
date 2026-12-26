import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "./api-errors";
import { getSessionUserUncached } from "./auth";
import { IssuingError } from "./issuing/errors";
import { LedgerError } from "@/modules/ledger/ledger";
import { RateLimitError } from "./security/rate-limit";
import { assertSameOrigin } from "./security/origin";
import type { UserDTO } from "./types";

export { ApiError };

export function ok<T>(data: T, status = 200, headers?: HeadersInit) {
  return NextResponse.json({ ok: true, data }, { status, headers });
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>, headers?: HeadersInit) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status, headers });
}

/** Vérifie l'origine et la session, puis retourne l'utilisateur connecté (sinon ApiError 401). */
export async function requireApiUser(req?: Request): Promise<UserDTO> {
  if (req) assertSameOrigin(req);
  const user = await getSessionUserUncached();
  if (!user) {
    throw new ApiError("Vous devez être connecté pour effectuer cette action.", 401);
  }
  return user;
}

/** Vérifie qu'un utilisateur possède un rôle autorisé (RBAC). */
export function requireRole(user: UserDTO, allowed: Array<"user" | "admin">): void {
  if (!allowed.includes(user.role)) {
    throw new ApiError("Accès réservé aux administrateurs.", 403);
  }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError("Corps de requête invalide.", 400);
  }
}

function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Convertit n'importe quelle erreur en réponse JSON propre, sans fuite de détails internes. */
export function handleApiError(error: unknown) {
  if (error instanceof RateLimitError) {
    return fail(error.message, 429, { code: "rate_limited" }, { "Retry-After": String(error.retryAfterSeconds) });
  }
  if (error instanceof ApiError) {
    return fail(
      error.message,
      error.status,
      {
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        ...(error.code ? { code: error.code } : {}),
      },
    );
  }
  if (error instanceof LedgerError) {
    const status = error.code === "invalid_amount" || error.code === "invalid_idempotency_key" ? 422 : 409;
    return fail(error.message, status, { code: error.code });
  }
  if (error instanceof ZodError) {
    const fieldErrors = zodFieldErrors(error);
    const firstMessage = error.issues[0]?.message || "Données invalides.";
    return fail(firstMessage, 422, { fieldErrors });
  }
  if (error instanceof IssuingError) {
    // Les messages Stripe sont remontés tels quels : nev jamais exposer de secret ni de PII.
    const safeMessage = error.code === "stripe_error" ? "Le prestataire a refusé l'opération." : error.message;
    if (error.status >= 500) console.error("[issuing]", error.code || "", error.message);
    return fail(safeMessage, error.status, error.code ? { code: error.code } : undefined);
  }
  console.error("[api] erreur inattendue :", error);
  return fail("Une erreur inattendue est survenue. Merci de réessayer.", 500);
}
