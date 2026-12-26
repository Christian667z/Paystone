import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSessionUserUncached } from "./auth";
import { IssuingError } from "./issuing/errors";
import type { UserDTO } from "./types";

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status = 400, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

/** Vérifie la session et retourne l'utilisateur connecté, sinon lève une ApiError 401. */
export async function requireApiUser(): Promise<UserDTO> {
  const user = await getSessionUserUncached();
  if (!user) {
    throw new ApiError("Vous devez être connecté pour effectuer cette action.", 401);
  }
  return user;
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

/** Convertit n'importe quelle erreur en réponse JSON propre. */
export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return fail(error.message, error.status, error.fieldErrors ? { fieldErrors: error.fieldErrors } : undefined);
  }
  if (error instanceof ZodError) {
    const fieldErrors = zodFieldErrors(error);
    const firstMessage = error.issues[0]?.message || "Données invalides.";
    return fail(firstMessage, 422, { fieldErrors });
  }
  if (error instanceof IssuingError) {
    if (error.status >= 500) console.error("[issuing]", error.code || "", error.message);
    return fail(error.message, error.status, error.code ? { code: error.code } : undefined);
  }
  console.error("[api] erreur inattendue :", error);
  return fail("Une erreur inattendue est survenue. Merci de réessayer.", 500);
}
