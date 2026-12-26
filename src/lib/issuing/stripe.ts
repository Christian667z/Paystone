import { getStripeSecretKey } from "../config";
import type { CardKind } from "../types";
import { IssuingError } from "./errors";

/**
 * Petit client REST pour l'API Stripe (aucune dépendance au SDK officiel).
 * Toutes les requêtes sont faites côté serveur uniquement.
 */

const STRIPE_API_BASE = "https://api.stripe.com/v1";
const STRIPE_API_VERSION = process.env.STRIPE_API_VERSION?.trim() || "2026-12-16.endive";

type StripeParams = Record<string, unknown>;

/* ------------------------------ Sérialisation ----------------------------- */

function serialize(key: string, value: unknown, out: string[]): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => serialize(`${key}[${index}]`, item, out));
    return;
  }
  if (typeof value === "object") {
    for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
      serialize(`${key}[${childKey}]`, childValue, out);
    }
    return;
  }
  out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
}

/** Encode des paramètres imbriqués au format `clé[sous-clé][0]=valeur` attendu par Stripe. */
export function encodeStripeParams(params: StripeParams): string {
  const out: string[] = [];
  for (const [key, value] of Object.entries(params)) serialize(key, value, out);
  return out.join("&");
}

/* --------------------------------- Client --------------------------------- */

function mapStripeHttpStatus(status: number): number {
  if (status === 404) return 404;
  if (status >= 400 && status < 500 && status !== 401 && status !== 403 && status !== 429) return 400;
  return 502;
}

async function stripeRequest<T>(
  method: "GET" | "POST",
  path: string,
  params?: StripeParams,
  options: { idempotencyKey?: string } = {},
): Promise<T> {
  const secretKey = getStripeSecretKey();
  if (!secretKey) {
    throw new IssuingError("Stripe n'est pas configuré (clé secrète manquante).", 500, "stripe_not_configured");
  }

  const encoded = params ? encodeStripeParams(params) : "";
  const url = method === "GET" && encoded ? `${STRIPE_API_BASE}${path}?${encoded}` : `${STRIPE_API_BASE}${path}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
    "Stripe-Version": STRIPE_API_VERSION,
    Accept: "application/json",
  };
  if (method === "POST") headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: method === "POST" ? encoded : undefined,
      cache: "no-store",
    });
  } catch {
    throw new IssuingError(
      "Impossible de joindre Stripe. Vérifiez la connexion réseau du serveur puis réessayez.",
      502,
      "stripe_network_error",
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const stripeError = (payload as { error?: { message?: string; code?: string; type?: string } } | null)?.error;
    const message = stripeError?.message || `Erreur Stripe (HTTP ${response.status}).`;
    throw new IssuingError(message, mapStripeHttpStatus(response.status), stripeError?.code || "stripe_error");
  }

  return payload as T;
}

/* ----------------------------- Types Stripe ------------------------------- */

export interface StripeSpendingLimit {
  amount: number;
  interval: "per_authorization" | "monthly";
}

export interface StripeCard {
  id: string;
  object: "issuing.card";
  brand: string;
  currency: string;
  exp_month: number;
  exp_year: number;
  last4: string;
  status: "active" | "inactive" | "canceled";
  type: "virtual" | "physical";
  number?: string | null;
  cvc?: string | null;
  created: number;
  metadata?: Record<string, string>;
  cardholder?: { id: string } | string;
  spending_controls?: {
    spending_limits?: Array<{ amount: number; interval: string; categories?: string[] }> | null;
  } | null;
}

export interface StripeCardholder {
  id: string;
  object: "issuing.cardholder";
  status: "active" | "inactive" | "pending" | "restricted";
  name: string;
  email?: string | null;
  phone_number?: string | null;
  created: number;
  billing?: {
    address?: {
      line1?: string | null;
      line2?: string | null;
      city?: string | null;
      state?: string | null;
      postal_code?: string | null;
      country?: string | null;
    } | null;
  } | null;
  requirements?: {
    disabled_reason?: string | null;
    past_due?: string[] | null;
  } | null;
}

export interface StripeAuthorization {
  id: string;
  object: "issuing.authorization";
  amount: number;
  approved: boolean;
  authorization_method?: string;
  created: number;
  currency: string;
  status: "pending" | "closed" | "reversed" | "expired" | string;
  merchant_data?: {
    name?: string | null;
    city?: string | null;
    country?: string | null;
    category?: string | null;
    category_code?: string | null;
  } | null;
  card?: { id: string; last4?: string } | string | null;
  request_history?: Array<{
    approved?: boolean;
    reason?: string | null;
    reason_message?: string | null;
    amount?: number;
  }> | null;
}

/* --------------------------- Plafonds (mapping) --------------------------- */

export function toStripeSpendingLimits(
  limitPerTx: number | null,
  limitMonthly: number | null,
): StripeSpendingLimit[] {
  const limits: StripeSpendingLimit[] = [];
  if (limitPerTx !== null) limits.push({ amount: limitPerTx, interval: "per_authorization" });
  if (limitMonthly !== null) limits.push({ amount: limitMonthly, interval: "monthly" });
  return limits;
}

/**
 * Paramètres `spending_controls` pour créer/modifier une carte.
 * Un tableau vide est envoyé sous forme de chaîne vide pour supprimer les plafonds.
 */
export function spendingControlsParams(limitPerTx: number | null, limitMonthly: number | null): StripeParams {
  const limits = toStripeSpendingLimits(limitPerTx, limitMonthly);
  if (limits.length === 0) {
    return { "spending_controls[spending_limits]": "" };
  }
  return { spending_controls: { spending_limits: limits } };
}

export function limitsFromStripeCard(card: StripeCard): { limitPerTx: number | null; limitMonthly: number | null } {
  let limitPerTx: number | null = null;
  let limitMonthly: number | null = null;
  for (const limit of card.spending_controls?.spending_limits ?? []) {
    if (limit.interval === "per_authorization") limitPerTx = limit.amount;
    if (limit.interval === "monthly") limitMonthly = limit.amount;
  }
  return { limitPerTx, limitMonthly };
}

/* ----------------------------- Cardholders -------------------------------- */

export interface StripeCardholderCreateInput {
  userId: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  dob: { day: number; month: number; year: number };
  address: {
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
  };
  termsAcceptance: { date: number; ip: string; userAgent?: string };
}

export function stripeCreateCardholder(
  input: StripeCardholderCreateInput,
  idempotencyKey?: string,
): Promise<StripeCardholder> {
  const address: StripeParams = {
    line1: input.address.line1,
    city: input.address.city,
    postal_code: input.address.postalCode,
    country: input.address.country,
  };
  if (input.address.line2) address.line2 = input.address.line2;
  if (input.address.state) address.state = input.address.state;

  const terms: StripeParams = {
    date: input.termsAcceptance.date,
    ip: input.termsAcceptance.ip,
  };
  if (input.termsAcceptance.userAgent) terms.user_agent = input.termsAcceptance.userAgent;

  return stripeRequest<StripeCardholder>(
    "POST",
    "/issuing/cardholders",
    {
      type: "individual",
      name: input.name,
      email: input.email,
      phone_number: input.phone,
      status: "active",
      preferred_locales: ["fr"],
      individual: {
        first_name: input.firstName,
        last_name: input.lastName,
        dob: input.dob,
        card_issuing: { user_terms_acceptance: terms },
      },
      billing: { address },
      metadata: { paystone_user_id: input.userId },
    },
    { idempotencyKey },
  );
}

export function stripeRetrieveCardholder(cardholderId: string): Promise<StripeCardholder> {
  return stripeRequest<StripeCardholder>("GET", `/issuing/cardholders/${encodeURIComponent(cardholderId)}`);
}

/* --------------------------------- Cartes --------------------------------- */

export interface StripeCardCreateInput {
  userId: string;
  cardholderId: string;
  currency: string;
  kind: CardKind;
  label: string;
  limitPerTx: number | null;
  limitMonthly: number | null;
}

export function stripeCreateCard(input: StripeCardCreateInput, idempotencyKey?: string): Promise<StripeCard> {
  const params: StripeParams = {
    cardholder: input.cardholderId,
    currency: input.currency,
    type: "virtual",
    status: "active",
    metadata: {
      paystone_user_id: input.userId,
      paystone_kind: input.kind,
      paystone_label: input.label,
    },
  };

  const limits = toStripeSpendingLimits(input.limitPerTx, input.limitMonthly);
  if (limits.length > 0) {
    params.spending_controls = { spending_limits: limits };
  }

  // Carte à usage unique : Stripe annule automatiquement la carte après le 1er paiement.
  if (input.kind === "single_use") {
    params.lifecycle_controls = { cancel_after: { payment_count: 1 } };
  }

  return stripeRequest<StripeCard>("POST", "/issuing/cards", params, { idempotencyKey });
}

export function stripeRetrieveCard(cardId: string, options: { expandSecrets?: boolean } = {}): Promise<StripeCard> {
  const params: StripeParams | undefined = options.expandSecrets ? { expand: ["number", "cvc"] } : undefined;
  return stripeRequest<StripeCard>("GET", `/issuing/cards/${encodeURIComponent(cardId)}`, params);
}

export async function stripeListCards(cardholderId: string, maxPages = 10): Promise<StripeCard[]> {
  const all: StripeCard[] = [];
  let startingAfter: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const response = await stripeRequest<{ data: StripeCard[]; has_more?: boolean }>("GET", "/issuing/cards", {
      cardholder: cardholderId,
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    const rows = response.data ?? [];
    all.push(...rows);
    if (!response.has_more || rows.length === 0) break;
    startingAfter = rows[rows.length - 1].id;
  }
  return all;
}

export interface StripeCardUpdateInput {
  status?: "active" | "inactive" | "canceled";
  limits?: { limitPerTx: number | null; limitMonthly: number | null };
}

export function stripeUpdateCard(cardId: string, input: StripeCardUpdateInput): Promise<StripeCard> {
  const params: StripeParams = {};
  if (input.status) params.status = input.status;
  if (input.limits) Object.assign(params, spendingControlsParams(input.limits.limitPerTx, input.limits.limitMonthly));
  return stripeRequest<StripeCard>("POST", `/issuing/cards/${encodeURIComponent(cardId)}`, params);
}

/* ------------------------------ Autorisations ------------------------------ */

export async function stripeListAuthorizations(cardholderId: string, maxPages = 10): Promise<StripeAuthorization[]> {
  const all: StripeAuthorization[] = [];
  let startingAfter: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const response = await stripeRequest<{ data: StripeAuthorization[]; has_more?: boolean }>(
      "GET",
      "/issuing/authorizations",
      { cardholder: cardholderId, limit: 100, ...(startingAfter ? { starting_after: startingAfter } : {}) },
    );
    const rows = response.data ?? [];
    all.push(...rows);
    if (!response.has_more || rows.length === 0) break;
    startingAfter = rows[rows.length - 1].id;
  }
  return all;
}

export interface StripeTestAuthorizationInput {
  cardId: string;
  amount: number;
  currency: string;
  merchantName: string;
  city: string;
  country: string;
}

/** Crée une autorisation de test (uniquement avec une clé `sk_test_`). */
export function stripeCreateTestAuthorization(input: StripeTestAuthorizationInput): Promise<StripeAuthorization> {
  return stripeRequest<StripeAuthorization>("POST", "/test_helpers/issuing/authorizations", {
    card: input.cardId,
    amount: input.amount,
    currency: input.currency,
    authorization_method: "online",
    merchant_data: {
      name: input.merchantName,
      city: input.city,
      country: input.country,
    },
  });
}

/** Capture une autorisation de test approuvée (best-effort). */
export function stripeCaptureTestAuthorization(authorizationId: string): Promise<StripeAuthorization> {
  return stripeRequest<StripeAuthorization>(
    "POST",
    `/test_helpers/issuing/authorizations/${encodeURIComponent(authorizationId)}/capture`,
    {},
  );
}
