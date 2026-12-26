import { MAX_LIMIT_AMOUNT, MAX_LIMIT_CENTS, MIN_LIMIT_CENTS } from "./config";
import { parseAmountToCents } from "./format";

export interface LimitValidation {
  cents: number | null;
  error?: string;
}

/** Valide une saisie de plafond en euros (« 49,90 ») et la convertit en centimes. Vide = aucun plafond. */
export function validateLimitInput(raw: string): LimitValidation {
  const parsed = parseAmountToCents(raw);
  if (parsed === "invalid") return { cents: null, error: "Montant invalide (exemple : 50 ou 49,90)." };
  if (parsed === null) return { cents: null };
  if (parsed < MIN_LIMIT_CENTS) return { cents: null, error: "Le plafond minimum est de 1 €." };
  if (parsed > MAX_LIMIT_CENTS) {
    return { cents: null, error: `Le plafond maximum est de ${MAX_LIMIT_AMOUNT.toLocaleString("fr-FR")} €.` };
  }
  return { cents: parsed };
}
