import { getDb } from "@/lib/db";
import { recordAudit } from "@/lib/security/audit";

export interface FeeConfigDTO {
  code: string;
  label: string;
  amountMinor: number;
  percentBps: number;
  currency: string;
  active: boolean;
  updatedAt: string;
}

interface FeeRow {
  code: string;
  label: string;
  amount_minor: number;
  percent_bps: number;
  currency: string;
  active: number;
  updated_at: number;
}

function toDto(row: FeeRow): FeeConfigDTO {
  return {
    code: row.code,
    label: row.label,
    amountMinor: row.amount_minor,
    percentBps: row.percent_bps,
    currency: row.currency,
    active: row.active === 1,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/** Aucun prix n'est inventé : un tarif non configuré vaut 0 et doit être défini par l'administration. */
export function getFeeConfig(code: string): FeeConfigDTO {
  const row = getDb().prepare("SELECT * FROM fee_config WHERE code = ? AND active = 1").get(code) as unknown as
    | FeeRow
    | undefined;
  return row
    ? toDto(row)
    : { code, label: code, amountMinor: 0, percentBps: 0, currency: "USD", active: false, updatedAt: "" };
}

export function listFeeConfigs(): FeeConfigDTO[] {
  const rows = getDb().prepare("SELECT * FROM fee_config ORDER BY code").all() as unknown as FeeRow[];
  return rows.map(toDto);
}

export function setFeeConfig(
  input: { code: string; label: string; amountMinor: number; percentBps: number; currency: string },
  adminId: string,
): FeeConfigDTO {
  const now = Date.now();
  getDb()
    .prepare(
      `INSERT INTO fee_config (code, label, amount_minor, percent_bps, currency, active, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT(code) DO UPDATE SET
         label = excluded.label, amount_minor = excluded.amount_minor,
         percent_bps = excluded.percent_bps, currency = excluded.currency,
         active = 1, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    )
    .run(input.code, input.label, input.amountMinor, input.percentBps, input.currency.toUpperCase(), adminId, now);
  recordAudit({
    actorUserId: adminId,
    action: "fee.updated",
    targetType: "fee_config",
    targetId: input.code,
    metadata: { amountMinor: input.amountMinor, percentBps: input.percentBps, currency: input.currency },
  });
  return getFeeConfig(input.code);
}

export function computeFee(code: string, amountMinor: number): { feeMinor: number; config: FeeConfigDTO } {
  const config = getFeeConfig(code);
  const feeMinor = config.amountMinor + Math.floor((amountMinor * config.percentBps) / 10_000);
  return { feeMinor, config };
}

/** Ventilation transparente d'une opération (aucun montant arbitré par défaut). */
export function computeRevenueBreakdown(input: {
  clientPaysMinor: number;
  providerCostMinor: number;
  paymentMethodFeeMinor: number;
  fxMarginMinor: number;
  paystoneFeeMinor: number;
}): {
  clientPays: number;
  totalCost: number;
  paystoneRevenue: number;
  estimatedNetMargin: number;
} {
  const totalCost = input.providerCostMinor + input.paymentMethodFeeMinor;
  const paystoneRevenue = input.fxMarginMinor + input.paystoneFeeMinor;
  return {
    clientPays: input.clientPaysMinor,
    totalCost,
    paystoneRevenue,
    estimatedNetMargin: paystoneRevenue - input.providerCostMinor,
  };
}
