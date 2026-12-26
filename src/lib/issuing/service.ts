import crypto from "node:crypto";
import { CARD_CURRENCY, getMode, getStripeSecretKey, type AppMode } from "../config";
import { DEMO_SEED_TRANSACTIONS } from "../catalog";
import { getDb, getMasterKey } from "../db";
import type {
  CardDTO,
  CardholderAddress,
  CardholderDTO,
  CardholderInput,
  CardKind,
  CardSecretDTO,
  CardStatus,
  CardWithStats,
  CreateCardInput,
  SimulatePaymentInput,
  TransactionDTO,
  TransactionStatus,
} from "../types";
import { IssuingError } from "./errors";
import * as stripe from "./stripe";

/**
 * Couche métier « émission de cartes ».
 *
 * Un seul point d'entrée pour l'application, quel que soit le mode :
 *  - mode démo        : tout est simulé et stocké dans SQLite
 *  - mode Stripe      : les cartes, profils et autorisations viennent de Stripe Issuing ;
 *                       SQLite ne conserve que les métadonnées (libellé, type, plafonds...).
 */

/* -------------------------------------------------------------------------- */
/*                              Types de lignes SQL                           */
/* -------------------------------------------------------------------------- */

interface CardholderRow {
  user_id: string;
  provider_id: string;
  mode: string;
  status: string;
  payload: string;
  created_at: number;
  updated_at: number;
}

interface CardRow {
  id: string;
  user_id: string;
  mode: string;
  provider_card_id: string;
  label: string;
  kind: CardKind;
  currency: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  brand: string;
  status: CardStatus;
  limit_per_tx: number | null;
  limit_monthly: number | null;
  created_at: number;
  updated_at: number;
}

interface DemoTransactionRow {
  id: string;
  card_id: string;
  amount: number;
  currency: string;
  merchant: string;
  category: string;
  city: string | null;
  country: string | null;
  status: TransactionStatus;
  decline_reason: string | null;
  created_at: number;
  card_label?: string;
  card_last4?: string;
}

interface CardholderPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dob: { day: number; month: number; year: number };
  address: CardholderAddress;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Mode de stockage : les profils, cartes et transactions de démo et Stripe sont conservés séparément. */
type StorageMode = "demo" | "stripe";

function currentStorageMode(): StorageMode {
  return getMode() === "demo" ? "demo" : "stripe";
}

/** L'émission avec une clé live exige une validation explicite de l'éligibilité. */
function assertLiveIssuingAllowed(): void {
  const key = getStripeSecretKey();
  if ((key?.startsWith("sk_live_") || key?.startsWith("rk_live_")) && process.env.PAYSTONE_ALLOW_STRIPE_LIVE !== "1") {
    throw new IssuingError(
      "L'émission Stripe en production est désactivée : validez l'éligibilité (pays, licence, contrat) puis définissez PAYSTONE_ALLOW_STRIPE_LIVE=1.",
      503,
      "live_issuing_not_allowed",
    );
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Utilitaires                               */
/* -------------------------------------------------------------------------- */

function randomHex(bytes = 8): string {
  return crypto.randomBytes(bytes).toString("hex");
}

function luhnCheckDigit(partial: string): string {
  let sum = 0;
  let double = true; // le chiffre le plus à droite de `partial` est doublé pour calculer la clé
  for (let i = partial.length - 1; i >= 0; i--) {
    let digit = partial.charCodeAt(i) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return String((10 - (sum % 10)) % 10);
}

/**
 * Dérive de façon déterministe les coordonnées fictives d'une carte de démo à partir
 * de la clé maîtresse et de l'identifiant de la carte : aucun PAN/CVC n'est stocké en base.
 */
export async function deriveDemoCardSecret(
  cardId: string,
  expMonth: number,
  expYear: number,
): Promise<{ number: string; cvc: string; expMonth: number; expYear: number }> {
  const digest = crypto.createHmac("sha256", await getMasterKey()).update(`paystone-demo-card:${cardId}`).digest();
  const partial = "4242" + Array.from(digest.subarray(0, 11), (byte) => String(byte % 10)).join("");
  return {
    number: partial + luhnCheckDigit(partial),
    cvc: String(((digest[11] << 8) | digest[12]) % 1000).padStart(3, "0"),
    expMonth,
    expYear,
  };
}

/** Vérifie la clé de Luhn d'un numéro de carte (utilisé par les tests). */
export function isValidLuhn(number: string): boolean {
  const digits = number.replace(/\D/g, "");
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = digits.charCodeAt(i) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function startOfMonthMs(now: Date = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
}

function mapCardStatus(status: string): CardStatus {
  if (status === "active" || status === "inactive" || status === "canceled") return status;
  return "inactive";
}

function mapCardholderStatus(status: string): CardholderDTO["status"] {
  if (status === "active" || status === "inactive" || status === "pending" || status === "restricted") {
    return status;
  }
  return "active";
}

function asLimit(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}

function regionForCurrency(currency: string): { city: string; country: string } {
  switch ((currency || "").toLowerCase()) {
    case "usd":
      return { city: "San Francisco", country: "US" };
    case "gbp":
      return { city: "London", country: "GB" };
    default:
      return { city: "Paris", country: "FR" };
  }
}

const DECLINE_REASON_LABELS: Record<string, string> = {
  card_inactive: "Carte gelée",
  card_canceled: "Carte annulée",
  spending_controls: "Plafond dépassé",
  cardholder_inactive: "Profil émetteur inactif",
  verification_failed: "Vérification échouée",
  insufficient_funds: "Fonds insuffisants",
  expired_card: "Carte expirée",
  incorrect_cvc: "Code CVC incorrect",
  incorrect_expiration: "Date d'expiration incorrecte",
  incorrect_pin: "Code PIN incorrect",
  merchant_blocked: "Marchand bloqué",
  authorization_voided: "Autorisation annulée",
  webhook_timeout: "Délai de vérification dépassé",
  webhook_error: "Vérification impossible",
};

function declineReasonLabel(code: string | null | undefined, cardKind?: CardKind): string {
  if (!code) return "Paiement refusé";
  if (code === "card_canceled" && cardKind === "single_use") return "Carte à usage unique déjà utilisée";
  return DECLINE_REASON_LABELS[code] ?? "Paiement refusé";
}

/* -------------------------------------------------------------------------- */
/*                             Profil émetteur                                */
/* -------------------------------------------------------------------------- */

function parsePayload(raw: string): StoredCardholderPayload {
  try {
    const parsed = JSON.parse(raw) as StoredCardholderPayload;
    return {
      ...parsed,
      requirements: {
        pastDue: Array.isArray(parsed.requirements?.pastDue) ? parsed.requirements.pastDue : [],
        disabledReason: parsed.requirements?.disabledReason ?? null,
      },
    };
  } catch {
    return {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      dob: { day: 1, month: 1, year: 1990 },
      address: { line1: "", city: "", postalCode: "", country: "FR" },
      requirements: { pastDue: [], disabledReason: null },
    };
  }
}

async function getCardholderRow(
  userId: string,
  mode: StorageMode = currentStorageMode(),
): Promise<CardholderRow | undefined> {
  const db = await getDb();
  return db.prepare("SELECT * FROM cardholders WHERE user_id = ? AND mode = ?").get<CardholderRow>(userId, mode);
}

function rowToCardholder(row: CardholderRow): CardholderDTO {
  const payload = parsePayload(row.payload);
  return {
    id: row.provider_id,
    firstName: payload.firstName,
    lastName: payload.lastName,
    name: `${payload.firstName} ${payload.lastName}`.trim(),
    email: payload.email,
    phone: payload.phone,
    dob: payload.dob,
    address: payload.address,
    status: mapCardholderStatus(row.status),
    requirements: {
      pastDue: Array.isArray(payload.requirements?.pastDue) ? payload.requirements.pastDue : [],
      disabledReason: payload.requirements?.disabledReason ?? null,
    },
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Le payload stocke aussi les exigences Stripe (past_due…), d'où ce type élargi. */
interface StoredCardholderPayload extends CardholderPayload {
  requirements?: { pastDue: string[]; disabledReason: string | null };
}

/** Retourne le profil émetteur de l'utilisateur (ou null s'il n'en a pas encore). */
export async function getCardholder(
  userId: string,
  options: { refresh?: boolean } = {},
): Promise<CardholderDTO | null> {
  let row = await getCardholderRow(userId);
  if (!row) return null;

  if (options.refresh && row.mode === "stripe" && getMode() !== "demo") {
    try {
      const remote = await stripe.stripeRetrieveCardholder(row.provider_id);
      const status = mapCardholderStatus(remote.status);
      const payload: StoredCardholderPayload = {
        ...parsePayload(row.payload),
        requirements: {
          pastDue: remote.requirements?.past_due ?? [],
          disabledReason: remote.requirements?.disabled_reason ?? null,
        },
      };
      const db = await getDb();
      await db
        .prepare("UPDATE cardholders SET status = ?, payload = ?, updated_at = ? WHERE user_id = ? AND mode = ?")
        .run(status, JSON.stringify(payload), Date.now(), userId, row.mode);
      row = await getCardholderRow(userId, "stripe");
    } catch {
      // Rafraîchissement best-effort : on garde les informations locales.
    }
  }

  return row ? rowToCardholder(row) : null;
}

/** Crée le profil d'émetteur (cardholder Stripe ou simulé). */
export async function createCardholder(
  userId: string,
  input: CardholderInput,
  meta: { ip: string; userAgent: string },
): Promise<CardholderDTO> {
  const db = await getDb();
  const mode: AppMode = getMode();
  const storedMode: StorageMode = mode === "demo" ? "demo" : "stripe";
  if (await getCardholderRow(userId, storedMode)) {
    throw new IssuingError("Votre profil émetteur existe déjà.", 409, "cardholder_exists");
  }

  const now = Date.now();
  const basePayload: StoredCardholderPayload = {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    dob: input.dob,
    address: input.address,
    requirements: { pastDue: [], disabledReason: null },
  };

  let providerId: string;
  let status: CardholderDTO["status"] = "active";
  let payload: StoredCardholderPayload = basePayload;

  if (mode === "demo") {
    providerId = `demo_ch_${randomHex(8)}`;
  } else {
    assertLiveIssuingAllowed();
    // Clé d'idempotence stable pour un même formulaire (double-clic), différente si les données changent.
    const fingerprint = crypto
      .createHash("sha256")
      .update(JSON.stringify({ userId, input, meta }))
      .digest("hex")
      .slice(0, 16);
    const remote = await stripe.stripeCreateCardholder(
      {
        userId,
        firstName: input.firstName,
        lastName: input.lastName,
        name: `${input.firstName} ${input.lastName}`.trim(),
        email: input.email,
        phone: input.phone,
        dob: input.dob,
        address: input.address,
        termsAcceptance: {
          date: Math.floor(now / 1000),
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      },
      `paystone-cardholder-${userId}-${fingerprint}`,
    );
    providerId = remote.id;
    status = mapCardholderStatus(remote.status);
    payload = {
      ...basePayload,
      requirements: {
        pastDue: remote.requirements?.past_due ?? [],
        disabledReason: remote.requirements?.disabled_reason ?? null,
      },
    };
  }

  await db
    .prepare(
      `INSERT INTO cardholders (user_id, provider_id, mode, status, payload, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(userId, providerId, storedMode, status, JSON.stringify(payload), now, now);

  return rowToCardholder((await getCardholderRow(userId, storedMode))!);
}

/* -------------------------------------------------------------------------- */
/*                                   Cartes                                   */
/* -------------------------------------------------------------------------- */

async function getHolderName(userId: string): Promise<string> {
  const holder = await getCardholderRow(userId);
  if (holder) {
    const payload = parsePayload(holder.payload);
    return `${payload.firstName} ${payload.lastName}`.trim();
  }
  const db = await getDb();
  const user = await db.prepare("SELECT name FROM users WHERE id = ?").get<{ name: string }>(userId);
  return user?.name ?? "Titulaire";
}

function rowToCard(row: CardRow, holderName: string): CardDTO {
  return {
    id: row.id,
    label: row.label,
    kind: row.kind === "single_use" ? "single_use" : "reusable",
    last4: row.last4,
    expMonth: row.exp_month,
    expYear: row.exp_year,
    brand: row.brand || "Visa",
    currency: row.currency || CARD_CURRENCY,
    status: mapCardStatus(row.status),
    limitPerTx: row.limit_per_tx,
    limitMonthly: row.limit_monthly,
    createdAt: new Date(row.created_at).toISOString(),
    holderName,
  };
}

async function getCardRow(userId: string, cardId: string): Promise<CardRow | undefined> {
  const db = await getDb();
  return db
    .prepare("SELECT * FROM cards WHERE id = ? AND user_id = ? AND mode = ?")
    .get<CardRow>(cardId, userId, currentStorageMode());
}

/** Liste les cartes de l'utilisateur pour le mode courant (appeler sync avant si besoin). */
export async function listCards(userId: string): Promise<CardDTO[]> {
  const db = await getDb();
  const rows = await db
    .prepare("SELECT * FROM cards WHERE user_id = ? AND mode = ? ORDER BY created_at DESC, id DESC")
    .all<CardRow>(userId, currentStorageMode());
  const holderName = await getHolderName(userId);
  return rows.map((row) => rowToCard(row, holderName));
}

/** Retourne une carte de l'utilisateur (ou null). */
export async function getCard(userId: string, cardId: string): Promise<CardDTO | null> {
  const row = await getCardRow(userId, cardId);
  return row ? rowToCard(row, await getHolderName(userId)) : null;
}

async function updateCardRowFromStripe(localId: string, remote: stripe.StripeCard): Promise<void> {
  const limits = stripe.limitsFromStripeCard(remote);
  const db = await getDb();
  await db
    .prepare(
      `UPDATE cards
          SET last4 = ?, exp_month = ?, exp_year = ?, brand = ?, currency = ?,
              status = ?, limit_per_tx = ?, limit_monthly = ?, updated_at = ?
        WHERE id = ?`,
    )
    .run(
      remote.last4,
      remote.exp_month,
      remote.exp_year,
      remote.brand || "Visa",
      (remote.currency || CARD_CURRENCY).toLowerCase(),
      mapCardStatus(remote.status),
      limits.limitPerTx,
      limits.limitMonthly,
      Date.now(),
      localId,
    );
}

/**
 * Synchronise les cartes locales avec Stripe (statut, plafonds, nouvelles cartes
 * créées directement dans le dashboard Stripe). Sans effet en mode démo.
 */
export async function syncCardsFromStripe(userId: string): Promise<void> {
  if (getMode() === "demo") return;
  const holder = await getCardholderRow(userId, "stripe");
  if (!holder || holder.mode !== "stripe") return;

  const remoteCards = await stripe.stripeListCards(holder.provider_id);
  const db = await getDb();
  const localRows = await db
    .prepare("SELECT * FROM cards WHERE user_id = ? AND mode = 'stripe'")
    .all<CardRow>(userId);
  const byProviderId = new Map(localRows.map((row) => [row.provider_card_id, row]));

  for (const remote of remoteCards) {
    const existing = byProviderId.get(remote.id);
    if (existing) {
      await updateCardRowFromStripe(existing.id, remote);
      continue;
    }

    // Carte créée hors de Paystone (dashboard Stripe) : on l'importe.
    const limits = stripe.limitsFromStripeCard(remote);
    const metadata = remote.metadata ?? {};
    const kind: CardKind = metadata.paystone_kind === "single_use" ? "single_use" : "reusable";
    const label = (metadata.paystone_label || "").trim() || "Carte Stripe";
    const now = Date.now();
    await db
      .prepare(
        `INSERT INTO cards
           (id, user_id, mode, provider_card_id, label, kind, currency, last4, exp_month, exp_year, brand, status,
            limit_per_tx, limit_monthly, created_at, updated_at)
         VALUES (?, ?, 'stripe', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
      crypto.randomUUID(),
      userId,
      remote.id,
      label.slice(0, 40),
      kind,
      (remote.currency || CARD_CURRENCY).toLowerCase(),
      remote.last4,
      remote.exp_month,
      remote.exp_year,
      remote.brand || "Visa",
      mapCardStatus(remote.status),
      limits.limitPerTx,
      limits.limitMonthly,
      remote.created ? remote.created * 1000 : now,
      now,
    );
  }
}

/** Synchronise une seule carte depuis Stripe (statut, plafonds, derniers chiffres…). */
export async function syncCardFromStripe(userId: string, cardId: string): Promise<void> {
  if (getMode() === "demo") return;
  const row = await getCardRow(userId, cardId);
  if (!row) return;
  const remote = await stripe.stripeRetrieveCard(row.provider_card_id);
  await updateCardRowFromStripe(row.id, remote);
}

/* ------------------------------ Création carte ----------------------------- */

async function insertDemoTransaction(params: {
  userId: string;
  cardId: string;
  amount: number;
  currency: string;
  merchant: string;
  category: string;
  city: string | null;
  country: string | null;
  status: TransactionStatus;
  declineReason: string | null;
  createdAt: number;
}): Promise<string> {
  const id = `demo_tx_${randomHex(8)}`;
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO demo_transactions
         (id, user_id, card_id, amount, currency, merchant, category, city, country, status, decline_reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      params.userId,
      params.cardId,
      params.amount,
      params.currency,
      params.merchant,
      params.category,
      params.city,
      params.country,
      params.status,
      params.declineReason,
      params.createdAt,
    );
  return id;
}

/** Génère quelques paiements fictifs (dans la limite des plafonds) pour égayer le mode démo. */
async function seedDemoTransactions(userId: string, cardId: string, input: CreateCardInput): Promise<void> {
  const now = new Date();
  const nowMs = now.getTime();
  const monthStart = startOfMonthMs(now);
  const dayOfMonth = now.getDate();
  let remainingMonthly = input.limitMonthly;

  for (const [index, seed] of DEMO_SEED_TRANSACTIONS.entries()) {
    if (input.limitPerTx !== null && seed.amount > input.limitPerTx) return;
    if (remainingMonthly !== null && seed.amount > remainingMonthly) return;

    const daysAgo = Math.min(seed.daysAgo, dayOfMonth - 1);
    let ts = nowMs - daysAgo * DAY_MS - (index + 1) * 41 * 60 * 1000;
    if (ts < monthStart) ts = monthStart + (index + 1) * 60 * 1000;
    if (ts > nowMs) ts = nowMs - (index + 1) * 60 * 1000;

    await insertDemoTransaction({
      userId,
      cardId,
      amount: seed.amount,
      currency: CARD_CURRENCY,
      merchant: seed.merchant,
      category: seed.category,
      city: seed.city,
      country: seed.country,
      status: "captured",
      declineReason: null,
      createdAt: ts,
    });
    if (remainingMonthly !== null) remainingMonthly -= seed.amount;
  }
}

/** Émet une nouvelle carte virtuelle. */
export async function createCard(userId: string, input: CreateCardInput): Promise<CardDTO> {
  const db = await getDb();
  const holder = await getCardholderRow(userId);
  if (!holder) {
    throw new IssuingError(
      "Créez d'abord votre profil émetteur avant d'émettre une carte virtuelle.",
      409,
      "cardholder_required",
    );
  }

  let holderPayload: StoredCardholderPayload | null = null;
  try {
    holderPayload = JSON.parse(holder.payload) as StoredCardholderPayload;
  } catch {
    holderPayload = null;
  }

  const requirements = holderPayload?.requirements;
  if (requirements && requirements.pastDue.length > 0) {
    throw new IssuingError(
      "Votre profil émetteur est incomplet : Stripe demande des informations complémentaires. Consultez la page « Profil émetteur ».",
      409,
      "cardholder_requirements",
    );
  }
  if (holder.status !== "active") {
    throw new IssuingError(
      "Votre profil émetteur n'est pas actif : impossible d'émettre une carte pour le moment.",
      409,
      "cardholder_inactive",
    );
  }

  const mode = getMode();
  const now = Date.now();

  if (mode === "demo") {
    const id = crypto.randomUUID();
    const providerCardId = `demo_card_${randomHex(8)}`;
    const expDate = new Date();
    const expMonth = expDate.getMonth() + 1;
    const expYear = expDate.getFullYear() + 3;
    const secret = await deriveDemoCardSecret(id, expMonth, expYear);

    await db
      .prepare(
        `INSERT INTO cards
           (id, user_id, mode, provider_card_id, label, kind, currency, last4, exp_month, exp_year, brand, status,
            limit_per_tx, limit_monthly, created_at, updated_at)
         VALUES (?, ?, 'demo', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
      id,
      userId,
      providerCardId,
      input.label,
      input.kind,
      CARD_CURRENCY,
      secret.number.slice(-4),
      expMonth,
      expYear,
      "Visa",
      "active",
      input.limitPerTx,
      input.limitMonthly,
      now,
      now,
    );

    if (input.kind === "reusable") {
      await seedDemoTransactions(userId, id, input);
    }

    return (await getCard(userId, id))!;
  }

  // Mode Stripe : émission réelle (test ou live) via Stripe Issuing.
  assertLiveIssuingAllowed();
  const remote = await stripe.stripeCreateCard(
    {
      userId,
      cardholderId: holder.provider_id,
      currency: CARD_CURRENCY,
      kind: input.kind,
      label: input.label,
      limitPerTx: input.limitPerTx,
      limitMonthly: input.limitMonthly,
    },
    `paystone-card-${crypto.randomUUID()}`,
  );

  const limits = stripe.limitsFromStripeCard(remote);
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO cards
         (id, user_id, mode, provider_card_id, label, kind, currency, last4, exp_month, exp_year, brand, status,
          limit_per_tx, limit_monthly, created_at, updated_at)
       VALUES (?, ?, 'stripe', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
    id,
    userId,
    remote.id,
    input.label,
    input.kind,
    (remote.currency || CARD_CURRENCY).toLowerCase(),
    remote.last4,
    remote.exp_month,
    remote.exp_year,
    remote.brand || "Visa",
    mapCardStatus(remote.status),
    limits.limitPerTx ?? input.limitPerTx,
    limits.limitMonthly ?? input.limitMonthly,
    remote.created ? remote.created * 1000 : now,
    now,
  );

  return (await getCard(userId, id))!;
}

/* ------------------------------ Actions carte ----------------------------- */

/** Révèle le numéro complet et le CVC (à la demande, jamais stockés en mode Stripe). */
export async function revealCard(userId: string, cardId: string): Promise<CardSecretDTO> {
  const card = await getCard(userId, cardId);
  if (!card) throw new IssuingError("Carte introuvable.", 404, "card_not_found");
  if (card.status === "canceled") {
    throw new IssuingError(
      card.kind === "single_use"
        ? "Cette carte à usage unique a déjà été utilisée ou annulée : ses informations ne sont plus disponibles."
        : "Cette carte est annulée : ses informations ne sont plus disponibles.",
      409,
      "card_canceled",
    );
  }

  if (getMode() === "demo") {
    return deriveDemoCardSecret(card.id, card.expMonth, card.expYear);
  }

  const row = (await getCardRow(userId, cardId))!;
  const remote = await stripe.stripeRetrieveCard(row.provider_card_id, { expandSecrets: true });
  if (!remote.number || !remote.cvc) {
    throw new IssuingError(
      "Stripe n'a pas renvoyé le numéro et le CVC de cette carte. Vérifiez qu'elle est virtuelle et active.",
      502,
      "secrets_unavailable",
    );
  }
  return { number: remote.number, cvc: remote.cvc, expMonth: remote.exp_month, expYear: remote.exp_year };
}

/** Gele (`inactive`) ou réactive (`active`) une carte. */
export async function updateCardStatus(
  userId: string,
  cardId: string,
  status: "active" | "inactive",
): Promise<CardDTO> {
  const card = await getCard(userId, cardId);
  if (!card) throw new IssuingError("Carte introuvable.", 404, "card_not_found");
  if (card.status === "canceled") {
    throw new IssuingError("Cette carte est annulée : son statut ne peut plus être modifié.", 409, "card_canceled");
  }
  if (card.status === status) return card;

  if (getMode() === "demo") {
    const db = await getDb();
    await db.prepare("UPDATE cards SET status = ?, updated_at = ? WHERE id = ?").run(status, Date.now(), cardId);
    return (await getCard(userId, cardId))!;
  }

  const row = (await getCardRow(userId, cardId))!;
  const remote = await stripe.stripeUpdateCard(row.provider_card_id, { status });
  await updateCardRowFromStripe(row.id, remote);
  return (await getCard(userId, cardId))!;
}

export interface CardLimitsUpdate {
  limitPerTx?: number | null;
  limitMonthly?: number | null;
}

/** Met à jour les plafonds (par paiement et/ou mensuel). `null` supprime le plafond. */
export async function updateCardLimits(
  userId: string,
  cardId: string,
  limits: CardLimitsUpdate,
): Promise<CardDTO> {
  const card = await getCard(userId, cardId);
  if (!card) throw new IssuingError("Carte introuvable.", 404, "card_not_found");
  if (card.status === "canceled") {
    throw new IssuingError("Cette carte est annulée : ses plafonds ne peuvent plus être modifiés.", 409, "card_canceled");
  }

  const nextPerTx = limits.limitPerTx !== undefined ? asLimit(limits.limitPerTx) : card.limitPerTx;
  const nextMonthly = limits.limitMonthly !== undefined ? asLimit(limits.limitMonthly) : card.limitMonthly;

  if (getMode() === "demo") {
    const db = await getDb();
    await db
      .prepare("UPDATE cards SET limit_per_tx = ?, limit_monthly = ?, updated_at = ? WHERE id = ?")
      .run(nextPerTx, nextMonthly, Date.now(), cardId);
    return (await getCard(userId, cardId))!;
  }

  const row = (await getCardRow(userId, cardId))!;
  const remote = await stripe.stripeUpdateCard(row.provider_card_id, {
    limits: { limitPerTx: nextPerTx, limitMonthly: nextMonthly },
  });
  await updateCardRowFromStripe(row.id, remote);
  return (await getCard(userId, cardId))!;
}

/** Annule définitivement une carte. */
export async function cancelCard(userId: string, cardId: string): Promise<CardDTO> {
  const card = await getCard(userId, cardId);
  if (!card) throw new IssuingError("Carte introuvable.", 404, "card_not_found");
  if (card.status === "canceled") return card;

  if (getMode() === "demo") {
    const db = await getDb();
    await db.prepare("UPDATE cards SET status = 'canceled', updated_at = ? WHERE id = ?").run(Date.now(), cardId);
    return (await getCard(userId, cardId))!;
  }

  const row = (await getCardRow(userId, cardId))!;
  const remote = await stripe.stripeUpdateCard(row.provider_card_id, { status: "canceled" });
  await updateCardRowFromStripe(row.id, remote);
  return (await getCard(userId, cardId))!;
}

/* -------------------------------------------------------------------------- */
/*                               Transactions                                 */
/* -------------------------------------------------------------------------- */

interface CardLookup {
  id: string;
  label: string;
  last4: string;
  kind: CardKind;
}

function mapStripeAuthorization(
  auth: stripe.StripeAuthorization,
  cardsByProviderId: Map<string, CardLookup>,
): TransactionDTO {
  const providerCardId = typeof auth.card === "string" ? auth.card : auth.card?.id ?? "";
  const local = cardsByProviderId.get(providerCardId);

  let status: TransactionStatus;
  let declineReason: string | null = null;

  if (!auth.approved) {
    status = "declined";
    const history = auth.request_history ?? [];
    const declined = [...history].reverse().find((entry) => entry.approved === false);
    declineReason = declineReasonLabel(declined?.reason, local?.kind);
  } else if (auth.status === "pending") {
    status = "pending";
  } else if (auth.status === "reversed") {
    status = "refunded";
  } else if (auth.status === "expired") {
    status = "declined";
    declineReason = "Autorisation expirée";
  } else {
    status = "captured";
  }

  const embeddedLast4 = typeof auth.card === "object" && auth.card ? auth.card.last4 : undefined;

  return {
    id: auth.id,
    cardId: local?.id ?? providerCardId,
    cardLabel: local?.label ?? "Carte",
    cardLast4: local?.last4 ?? embeddedLast4 ?? "••••",
    merchant: auth.merchant_data?.name?.trim() || "Marchand",
    category: auth.merchant_data?.category || "general",
    city: auth.merchant_data?.city || null,
    country: auth.merchant_data?.country || null,
    amount: Math.abs(auth.amount),
    currency: (auth.currency || CARD_CURRENCY).toLowerCase(),
    status,
    declineReason,
    createdAt: new Date((auth.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
  };
}

function rowToDemoTransaction(row: DemoTransactionRow): TransactionDTO {
  return {
    id: row.id,
    cardId: row.card_id,
    cardLabel: row.card_label ?? "Carte",
    cardLast4: row.card_last4 ?? "••••",
    merchant: row.merchant,
    category: row.category || "general",
    city: row.city,
    country: row.country,
    amount: Math.abs(row.amount),
    currency: row.currency || CARD_CURRENCY,
    status: row.status,
    declineReason: row.decline_reason,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

async function getDemoTransaction(txId: string): Promise<TransactionDTO> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT t.*, c.label AS card_label, c.last4 AS card_last4
         FROM demo_transactions t
         JOIN cards c ON c.id = t.card_id
        WHERE t.id = ?`,
    )
    .get<DemoTransactionRow>(txId);
  if (!row) throw new IssuingError("Transaction introuvable.", 404, "transaction_not_found");
  return rowToDemoTransaction(row);
}

/** Liste les transactions / autorisations de l'utilisateur, les plus récentes d'abord. */
export async function listTransactions(userId: string): Promise<TransactionDTO[]> {
  const holder = await getCardholderRow(userId);
  if (!holder) return [];

  const db = await getDb();
  if (getMode() === "demo") {
    const rows = await db
      .prepare(
        `SELECT t.*, c.label AS card_label, c.last4 AS card_last4
           FROM demo_transactions t
           JOIN cards c ON c.id = t.card_id
          WHERE t.user_id = ?
          ORDER BY t.created_at DESC
          LIMIT 200`,
      )
      .all<DemoTransactionRow>(userId);
    return rows.map(rowToDemoTransaction);
  }

  const localRows = await db
    .prepare("SELECT * FROM cards WHERE user_id = ? AND mode = 'stripe'")
    .all<CardRow>(userId);
  const lookup = new Map<string, CardLookup>(
    localRows.map((row) => [
      row.provider_card_id,
      { id: row.id, label: row.label, last4: row.last4, kind: row.kind },
    ]),
  );

  const authorizations = await stripe.stripeListAuthorizations(holder.provider_id);
  return authorizations
    .map((auth) => mapStripeAuthorization(auth, lookup))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/* -------------------------------------------------------------------------- */
/*                            Simulation de paiement                          */
/* -------------------------------------------------------------------------- */

export interface SimulatePaymentResult {
  transaction: TransactionDTO;
  card: CardDTO;
}

/** Simule un paiement (mode démo ou mode test Stripe). Désactivé en production. */
export async function simulatePayment(
  userId: string,
  input: SimulatePaymentInput,
): Promise<SimulatePaymentResult> {
  const mode = getMode();
  const card = await getCard(userId, input.cardId);
  if (!card) throw new IssuingError("Carte introuvable.", 404, "card_not_found");

  if (mode === "stripe_live") {
    throw new IssuingError(
      "La simulation de paiement est désactivée lorsque Paystone utilise une clé Stripe de production.",
      403,
      "simulation_disabled",
    );
  }

  if (card.status === "canceled") {
    throw new IssuingError(
      card.kind === "single_use"
        ? "Cette carte à usage unique a déjà été utilisée ou annulée."
        : "Cette carte est annulée : elle ne peut plus être utilisée.",
      409,
      "card_canceled",
    );
  }

  const amount = Math.round(input.amount);
  const category = input.category?.trim() || "general";

  /* ------------------------------- Mode démo ------------------------------ */
  if (mode === "demo") {
    const db = await getDb();
    const now = Date.now();
    const base = {
      userId,
      cardId: card.id,
      amount,
      currency: card.currency,
      merchant: input.merchant,
      category,
      city: "Paris",
      country: "FR",
    };

    if (card.status === "inactive") {
      const txId = await insertDemoTransaction({
        ...base,
        status: "declined",
        declineReason: "Carte gelée",
        createdAt: now,
      });
      return { transaction: await getDemoTransaction(txId), card };
    }

    let declinedReason: string | null = null;
    if (card.limitPerTx !== null && amount > card.limitPerTx) {
      declinedReason = "Plafond par paiement dépassé";
    } else if (card.limitMonthly !== null) {
      const spentRow = await db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) AS total
             FROM demo_transactions
            WHERE card_id = ? AND status IN ('captured', 'pending') AND amount > 0 AND created_at >= ?`,
        )
        .get<{ total: number }>(card.id, startOfMonthMs());
      if (Number(spentRow?.total ?? 0) + amount > card.limitMonthly) {
        declinedReason = "Plafond mensuel dépassé";
      }
    }

    if (declinedReason) {
      const txId = await insertDemoTransaction({
        ...base,
        status: "declined",
        declineReason: declinedReason,
        createdAt: now,
      });
      return { transaction: await getDemoTransaction(txId), card };
    }

    const txId = await insertDemoTransaction({
      ...base,
      status: "captured",
      declineReason: null,
      createdAt: now,
    });

    let updatedCard = card;
    if (card.kind === "single_use") {
      // Une carte à usage unique s'annule automatiquement après son premier paiement accepté.
      await db.prepare("UPDATE cards SET status = 'canceled', updated_at = ? WHERE id = ?").run(now, card.id);
      updatedCard = (await getCard(userId, card.id))!;
    }

    return { transaction: await getDemoTransaction(txId), card: updatedCard };
  }

  /* --------------------------- Mode test Stripe --------------------------- */
  const row = (await getCardRow(userId, card.id))!;
  const region = regionForCurrency(card.currency);
  const created = await stripe.stripeCreateTestAuthorization({
    cardId: row.provider_card_id,
    amount,
    currency: card.currency,
    merchantName: input.merchant,
    city: region.city,
    country: region.country,
  });

  let finalAuth = created;
  if (created.approved && created.status === "pending") {
    try {
      finalAuth = await stripe.stripeCaptureTestAuthorization(created.id);
    } catch {
      // Capture best-effort : l'autorisation reste « en attente ».
    }
  }

  // Resynchronise les cartes (ex. annulation automatique d'une carte à usage unique).
  try {
    await syncCardsFromStripe(userId);
  } catch {
    // best-effort
  }
  const updatedCard = (await getCard(userId, card.id)) ?? card;

  const lookup = new Map<string, CardLookup>([
    [row.provider_card_id, { id: updatedCard.id, label: updatedCard.label, last4: updatedCard.last4, kind: updatedCard.kind }],
  ]);
  const transaction = mapStripeAuthorization(finalAuth, lookup);

  return { transaction, card: updatedCard };
}

/* -------------------------------------------------------------------------- */
/*                              Statistiques cartes                           */
/* -------------------------------------------------------------------------- */

/** Enrichit les cartes avec les dépenses du mois, le total et l'état « utilisée ». */
export function attachCardStats(cards: CardDTO[], transactions: TransactionDTO[]): CardWithStats[] {
  const monthStart = startOfMonthMs();
  const stats = new Map<
    string,
    { spentMonth: number; spentTotal: number; transactionsCount: number; capturedCount: number }
  >();

  for (const tx of transactions) {
    if (tx.status !== "captured" && tx.status !== "pending") continue;
    if (tx.amount <= 0) continue;
    const entry = stats.get(tx.cardId) ?? {
      spentMonth: 0,
      spentTotal: 0,
      transactionsCount: 0,
      capturedCount: 0,
    };
    entry.spentTotal += tx.amount;
    entry.transactionsCount += 1;
    if (tx.status === "captured") entry.capturedCount += 1;
    if (new Date(tx.createdAt).getTime() >= monthStart) entry.spentMonth += tx.amount;
    stats.set(tx.cardId, entry);
  }

  return cards.map((card) => {
    const entry = stats.get(card.id);
    return {
      ...card,
      spentMonth: entry?.spentMonth ?? 0,
      spentTotal: entry?.spentTotal ?? 0,
      transactionsCount: entry?.transactionsCount ?? 0,
      used: card.kind === "single_use" && card.status === "canceled" && (entry?.capturedCount ?? 0) > 0,
    };
  });
}
