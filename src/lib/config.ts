export type AppMode = "demo" | "stripe_test" | "stripe_live";

/** Devise affichée par défaut (et utilisée pour émettre les cartes). */
export const CARD_CURRENCY = (process.env.NEXT_PUBLIC_CARD_CURRENCY || "eur").toLowerCase();

export const APP_NAME = "Paystone";

/**
 * Retourne la clé secrète Stripe si elle est configurée et plausible.
 * Les clés restreintes (`rk_...`) sont également acceptées.
 */
export function getStripeSecretKey(): string | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  if (!key.startsWith("sk_") && !key.startsWith("rk_")) return null;
  return key;
}

/**
 * Mode de fonctionnement de l'application :
 *  - `demo`        : aucune clé Stripe → cartes et paiements simulés localement
 *  - `stripe_test` : clé `sk_test_...` → Stripe Issuing en mode test (sandbox)
 *  - `stripe_live` : clé `sk_live_...` → cartes réelles
 */
export function getMode(): AppMode {
  const key = getStripeSecretKey();
  if (!key) return "demo";
  return key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "stripe_live" : "stripe_test";
}

export function isStripeMode(mode: AppMode = getMode()): boolean {
  return mode !== "demo";
}

export function modeLabel(mode: AppMode): string {
  switch (mode) {
    case "stripe_live":
      return "Stripe · Production";
    case "stripe_test":
      return "Stripe · Mode test";
    default:
      return "Mode démo";
  }
}

export function modeShortLabel(mode: AppMode): string {
  switch (mode) {
    case "stripe_live":
      return "Live";
    case "stripe_test":
      return "Test";
    default:
      return "Démo";
  }
}

export function modeDescription(mode: AppMode): string {
  switch (mode) {
    case "stripe_live":
      return "Les cartes sont émises par Stripe Issuing et les paiements sont réels.";
    case "stripe_test":
      return "Les cartes sont émises par Stripe en mode test : aucun paiement réel n'est effectué.";
    default:
      return "Aucune clé Stripe détectée : les cartes et paiements sont simulés localement.";
  }
}

/** Montant maximal autorisé pour un plafond (en euros). */
export const MAX_LIMIT_AMOUNT = 50000;

/** Montant maximal autorisé pour un plafond, exprimé en centimes (unité stockée et envoyée à l'API). */
export const MAX_LIMIT_CENTS = MAX_LIMIT_AMOUNT * 100;

/** Montant minimal autorisé pour un plafond, en centimes (1 €). */
export const MIN_LIMIT_CENTS = 100;
