import crypto from "node:crypto";
import { getDb, withTransaction } from "@/lib/db";
import { recordAudit } from "@/lib/security/audit";
import { postFxConversion } from "@/modules/ledger/ledger";
import { computeFee } from "@/modules/pricing/pricing";
import { getUserWalletByCurrency } from "@/modules/wallet/wallet";

const QUOTE_TTL_MS = 15 * 60 * 1000;
const MICRO = 1_000_000;

export class FxError extends Error {
  constructor(message: string, public code: string, public status = 400) {
    super(message);
    this.name = "FxError";
  }
}

export interface FxRateDTO {
  id: string;
  baseCurrency: string;
  quoteCurrency: string;
  /** Taux en micro-unités : `rateMicro / 1_000_000` USD pour 1 HTG. */
  rateMicro: number;
  source: string;
  marginBps: number;
  active: boolean;
  createdAt: string;
}

export interface FxQuoteDTO {
  id: string;
  userId: string;
  baseCurrency: "HTG";
  quoteCurrency: "USD";
  amountInMinor: number;
  amountOutMinor: number;
  rateMicro: number;
  source: string;
  marginBps: number;
  feeMinor: number;
  expiresAt: string;
  createdAt: string;
  accepted: boolean;
}

interface FxRateRow {
  id: string;
  base_currency: string;
  quote_currency: string;
  rate_micro: number;
  source: string;
  margin_bps: number;
  active: number;
  created_at: number;
}

interface FxQuoteRow {
  id: string;
  user_id: string;
  amount_in_minor: number;
  amount_out_minor: number;
  rate_micro: number;
  source: string;
  margin_bps: number;
  fee_minor: number;
  expires_at: number;
  accepted_transaction_id: string | null;
  created_at: number;
}

function rateToDto(row: FxRateRow): FxRateDTO {
  return {
    id: row.id,
    baseCurrency: row.base_currency,
    quoteCurrency: row.quote_currency,
    rateMicro: row.rate_micro,
    source: row.source,
    marginBps: row.margin_bps,
    active: row.active === 1,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function quoteToDto(row: FxQuoteRow): FxQuoteDTO {
  return {
    id: row.id,
    userId: row.user_id,
    baseCurrency: "HTG",
    quoteCurrency: "USD",
    amountInMinor: row.amount_in_minor,
    amountOutMinor: row.amount_out_minor,
    rateMicro: row.rate_micro,
    source: row.source,
    marginBps: row.margin_bps,
    feeMinor: row.fee_minor,
    expiresAt: new Date(row.expires_at).toISOString(),
    createdAt: new Date(row.created_at).toISOString(),
    accepted: Boolean(row.accepted_transaction_id),
  };
}

/** Aucun taux n'est inventé : en l'absence de configuration administrative, la conversion est refusée. */
export async function getActiveFxRate(): Promise<FxRateDTO | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT * FROM fx_rates
        WHERE active = 1 AND base_currency = 'HTG' AND quote_currency = 'USD'
        ORDER BY created_at DESC LIMIT 1`,
    )
    .get<FxRateRow>();
  return row ? rateToDto(row) : null;
}

export async function setActiveFxRate(
  input: { rateMicro: number; source: string; marginBps: number },
  adminId: string,
): Promise<FxRateDTO> {
  if (!Number.isSafeInteger(input.rateMicro) || input.rateMicro <= 0) {
    throw new FxError("Le taux doit être un entier positif en micro-unités.", "invalid_rate");
  }
  if (!Number.isSafeInteger(input.marginBps) || input.marginBps < 0 || input.marginBps > 5000) {
    throw new FxError("La marge doit être comprise entre 0 et 5000 points de base.", "invalid_margin");
  }
  if (!input.source.trim()) throw new FxError("La source du taux est obligatoire.", "invalid_source");

  const now = Date.now();
  const id = crypto.randomUUID();
  await withTransaction(async (db) => {
    await db.prepare("UPDATE fx_rates SET active = 0 WHERE base_currency = 'HTG' AND quote_currency = 'USD'").run();
    await db
      .prepare(
        `INSERT INTO fx_rates (id, base_currency, quote_currency, rate_micro, source, margin_bps, active, created_by, created_at)
         VALUES (?, 'HTG', 'USD', ?, ?, ?, 1, ?, ?)`,
      )
      .run(id, input.rateMicro, input.source.trim(), input.marginBps, adminId, now);
  });

  await recordAudit({
    actorUserId: adminId,
    action: "fx.rate.updated",
    targetType: "fx_rate",
    targetId: id,
    metadata: { rateMicro: input.rateMicro, source: input.source.trim(), marginBps: input.marginBps },
  });
  return (await getActiveFxRate())!;
}

/** Fige un devis HTG → USD valable 15 minutes : le client connaît le montant exact avant confirmation. */
export async function createFxQuote(userId: string, amountInMinor: number): Promise<FxQuoteDTO> {
  if (!Number.isSafeInteger(amountInMinor) || amountInMinor <= 0) {
    throw new FxError("Le montant HTG doit être un entier positif en centimes.", "invalid_amount");
  }
  const rate = await getActiveFxRate();
  if (!rate) {
    throw new FxError(
      "Aucun taux de change HTG/USD n'est configuré par l'administration : conversion indisponible.",
      "rate_unavailable",
      503,
    );
  }
  const { feeMinor } = await computeFee("FX_CONVERSION", amountInMinor);
  const netHtgMinor = amountInMinor - feeMinor;
  if (netHtgMinor <= 0) throw new FxError("Le montant est inférieur aux frais de conversion.", "amount_below_fee");

  const effectiveRateMicro = Math.floor((rate.rateMicro * (10_000 - rate.marginBps)) / 10_000);
  if (effectiveRateMicro <= 0) throw new FxError("Taux effectif invalide.", "invalid_rate");
  const amountOutMinor = Math.floor((netHtgMinor * effectiveRateMicro) / MICRO);
  if (amountOutMinor <= 0) throw new FxError("Montant converti trop faible.", "amount_too_small");

  const now = Date.now();
  const id = crypto.randomUUID();
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO fx_quotes
         (id, user_id, base_currency, quote_currency, amount_in_minor, amount_out_minor,
          rate_micro, source, margin_bps, fee_minor, expires_at, created_at)
       VALUES (?, ?, 'HTG', 'USD', ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      userId,
      amountInMinor,
      amountOutMinor,
      effectiveRateMicro,
      rate.source,
      rate.marginBps,
      feeMinor,
      now + QUOTE_TTL_MS,
      now,
    );
  await recordAudit({
    actorUserId: userId,
    action: "fx.quote.created",
    targetType: "fx_quote",
    targetId: id,
    metadata: { amountInMinor, amountOutMinor, rateMicro: effectiveRateMicro, feeMinor },
  });
  return (await getFxQuote(userId, id))!;
}

export async function getFxQuote(userId: string, quoteId: string): Promise<FxQuoteDTO | null> {
  const db = await getDb();
  const row = await db.prepare("SELECT * FROM fx_quotes WHERE id = ? AND user_id = ?").get<FxQuoteRow>(quoteId, userId);
  return row ? quoteToDto(row) : null;
}

/** Exécute un devis : écritures atomiques dans le ledger et mise à jour des soldes. */
export async function executeFxQuote(
  userId: string,
  quoteId: string,
): Promise<{ transactionId: string; quote: FxQuoteDTO }> {
  const quote = await getFxQuote(userId, quoteId);
  if (!quote) throw new FxError("Devis introuvable.", "quote_not_found", 404);
  if (new Date(quote.expiresAt).getTime() < Date.now()) {
    throw new FxError("Ce devis a expiré : demandez un nouveau taux.", "quote_expired");
  }
  if (quote.accepted) throw new FxError("Ce devis a déjà été utilisé.", "quote_already_used", 409);

  const htg = await getUserWalletByCurrency(userId, "HTG");
  const usd = await getUserWalletByCurrency(userId, "USD");
  const result = await postFxConversion({
    quoteId: quote.id,
    userId,
    fromWalletId: htg.id,
    toWalletId: usd.id,
    amountInMinor: quote.amountInMinor,
    amountOutMinor: quote.amountOutMinor,
    rateMicro: quote.rateMicro,
    source: quote.source,
    marginBps: quote.marginBps,
    feeMinor: quote.feeMinor,
  });
  await recordAudit({
    actorUserId: userId,
    action: "ledger.posted",
    targetType: "financial_transaction",
    targetId: result.transactionId,
    metadata: { type: "FX_CONVERSION", quoteId: quote.id },
  });
  return { transactionId: result.transactionId, quote: (await getFxQuote(userId, quoteId))! };
}
