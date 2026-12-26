import { ApiError } from "../api-errors";

/** Vérifie que les requêtes de mutation proviennent bien de la même origine. */
export function assertSameOrigin(req: Request): void {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

  const origin = req.headers.get("origin");
  const requestHost = req.headers.get("host");
  const configuredHost = process.env.PAYSTONE_PUBLIC_HOST?.trim();
  const trustedOrigins = (process.env.PAYSTONE_TRUSTED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new ApiError("Origine de la requête invalide.", 403);
    }
    const allowed = [requestHost, configuredHost, ...trustedOrigins.map((o) => new URL(o).host)].filter(Boolean);
    if (!allowed.includes(originHost)) {
      throw new ApiError("Origine de la requête non autorisée.", 403);
    }
  } else if (req.headers.get("sec-fetch-site") === "cross-site") {
    throw new ApiError("Requête cross-site refusée.", 403);
  }

  if (configuredHost && requestHost && configuredHost !== requestHost && !trustedOrigins.length) {
    // Derrière un reverse proxy, Host peut être interne ; on ne bloque pas si l'origine est valide.
  }
}
