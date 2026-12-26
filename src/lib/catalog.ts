import type { CardKind } from "./types";

export interface CardKindMeta {
  value: CardKind;
  title: string;
  short: string;
  description: string;
  badge: string;
}

export const CARD_KINDS: Record<CardKind, CardKindMeta> = {
  reusable: {
    value: "reusable",
    title: "Réutilisable",
    short: "Réutilisable",
    description:
      "Pour vos achats du quotidien, vos abonnements ou un marchand de confiance. Valable jusqu'à son expiration ou son annulation.",
    badge: "Réutilisable",
  },
  single_use: {
    value: "single_use",
    title: "Usage unique",
    short: "Usage unique",
    description:
      "Se désactive automatiquement après le premier paiement accepté. Idéale pour les essais et les sites que vous ne connaissez pas encore.",
    badge: "Usage unique",
  },
};

export function kindLabel(kind: CardKind): string {
  return CARD_KINDS[kind]?.short ?? "Réutilisable";
}

export type CategoryKey =
  | "subscriptions"
  | "restaurants"
  | "shopping"
  | "groceries"
  | "travel"
  | "transport"
  | "digital"
  | "music"
  | "gaming"
  | "health"
  | "fitness"
  | "education"
  | "clothing"
  | "home"
  | "gifts"
  | "general";

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  subscriptions: "Abonnements",
  restaurants: "Restaurants",
  shopping: "Shopping",
  groceries: "Alimentation",
  travel: "Voyages",
  transport: "Transport",
  digital: "Numérique",
  music: "Musique",
  gaming: "Jeux vidéo",
  health: "Santé",
  fitness: "Sport",
  education: "Formation",
  clothing: "Mode",
  home: "Maison",
  gifts: "Cadeaux",
  general: "Général",
};

const CATEGORY_RULES: Array<[CategoryKey, RegExp]> = [
  ["restaurants", /restaurant|eating|fast_food|bar|cafe|bakery|baker|food|pizza|burger|coffee/],
  ["groceries", /grocer|supermarket|convenience|food_store|market|boulanger/],
  ["subscriptions", /subscription|streaming|membership|abonnement/],
  ["music", /music|spotify|deezer|concert/],
  ["gaming", /game|gaming|video_game|esport/],
  ["digital", /software|digital|computer|electronic|telecom|app|cloud|hosting|saas/],
  ["travel", /travel|airline|airport|hotel|lodging|booking|train|rail|voyage/],
  ["transport", /taxi|limousine|transport|transit|parking|fuel|gas|automobile|car_rental|rideshare|bus/],
  ["health", /health|medical|pharmac|hospital|doctor|dental|clinic/],
  ["fitness", /fitness|gym|sport|yoga/],
  ["education", /educat|school|university|college|course|book|formation/],
  ["clothing", /cloth|apparel|fashion|shoe|boutique|mode/],
  ["home", /home|furniture|garden|hardware|diy|maison/],
  ["gifts", /gift|flower|jewel|toy|cadeau/],
  ["shopping", /retail|shopping|store|department|amazon|marketplace/],
];

/** Normalise une catégorie (Stripe ou démo) vers une clé d'affichage + un libellé français. */
export function resolveCategory(raw?: string | null): { key: CategoryKey; label: string } {
  const value = (raw || "").trim().toLowerCase();
  if (!value) return { key: "general", label: CATEGORY_LABELS.general };
  if (value in CATEGORY_LABELS) {
    const key = value as CategoryKey;
    return { key, label: CATEGORY_LABELS[key] };
  }
  for (const [key, pattern] of CATEGORY_RULES) {
    if (pattern.test(value)) return { key, label: CATEGORY_LABELS[key] };
  }
  return { key: "general", label: CATEGORY_LABELS.general };
}

export interface MerchantPreset {
  merchant: string;
  category: CategoryKey;
  /** Montant en centimes. */
  amount: number;
  city: string;
  country: string;
}

/** Marchands proposés dans le dialogue « Simuler un paiement ». */
export const MERCHANT_PRESETS: MerchantPreset[] = [
  { merchant: "Netflix", category: "subscriptions", amount: 1349, city: "Amsterdam", country: "NL" },
  { merchant: "Spotify", category: "subscriptions", amount: 1099, city: "Stockholm", country: "SE" },
  { merchant: "Amazon", category: "shopping", amount: 3999, city: "Clamart", country: "FR" },
  { merchant: "Uber Eats", category: "restaurants", amount: 2250, city: "Paris", country: "FR" },
  { merchant: "Carrefour Market", category: "groceries", amount: 2740, city: "Paris", country: "FR" },
  { merchant: "SNCF Connect", category: "travel", amount: 4900, city: "Paris", country: "FR" },
];

/** Paiements de démonstration créés automatiquement sur les cartes réutilisables. */
export const DEMO_SEED_TRANSACTIONS: Array<MerchantPreset & { daysAgo: number }> = [
  { merchant: "Netflix", category: "subscriptions", amount: 1349, city: "Amsterdam", country: "NL", daysAgo: 9 },
  { merchant: "Uber Eats", category: "restaurants", amount: 2250, city: "Paris", country: "FR", daysAgo: 6 },
  { merchant: "Amazon", category: "shopping", amount: 3999, city: "Clamart", country: "FR", daysAgo: 4 },
  { merchant: "Carrefour Market", category: "groceries", amount: 2740, city: "Paris", country: "FR", daysAgo: 2 },
  { merchant: "Spotify", category: "subscriptions", amount: 1099, city: "Stockholm", country: "SE", daysAgo: 1 },
];

export const COUNTRY_OPTIONS: Array<{ code: string; label: string }> = [
  { code: "FR", label: "France" },
  { code: "US", label: "États-Unis" },
  { code: "GB", label: "Royaume-Uni" },
  { code: "BE", label: "Belgique" },
  { code: "CH", label: "Suisse" },
  { code: "LU", label: "Luxembourg" },
  { code: "DE", label: "Allemagne" },
  { code: "ES", label: "Espagne" },
  { code: "IT", label: "Italie" },
  { code: "NL", label: "Pays-Bas" },
  { code: "PT", label: "Portugal" },
  { code: "CA", label: "Canada" },
];
