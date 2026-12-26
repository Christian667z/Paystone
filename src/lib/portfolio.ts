import { getMode, type AppMode } from "./config";
import {
  attachCardStats,
  getCardholder,
  listCards,
  listTransactions,
  syncCardsFromStripe,
} from "./issuing/service";
import type { CardWithStats, CardholderDTO, TransactionDTO } from "./types";

export interface Portfolio {
  mode: AppMode;
  cardholder: CardholderDTO | null;
  cards: CardWithStats[];
  transactions: TransactionDTO[];
  /** Avertissement non bloquant (ex. API Stripe momentanément injoignable). */
  warning: string | null;
}

/**
 * Charge tout l'état du compte : profil émetteur, cartes (synchronisées avec Stripe
 * si nécessaire) et transactions. Les erreurs Stripe ne font pas planter la page :
 * on retombe sur les données locales avec un avertissement.
 */
export async function loadPortfolio(userId: string): Promise<Portfolio> {
  const mode = getMode();
  let warning: string | null = null;

  const cardholder = await getCardholder(userId, { refresh: true });

  if (mode !== "demo") {
    try {
      await syncCardsFromStripe(userId);
    } catch (error) {
      console.error("[portfolio] synchronisation des cartes impossible :", error);
      warning = "Synchronisation Stripe momentanément indisponible : affichage des dernières données connues.";
    }
  }

  const cards = await listCards(userId);

  let transactions: TransactionDTO[] = [];
  try {
    transactions = await listTransactions(userId);
  } catch (error) {
    console.error("[portfolio] chargement des transactions impossible :", error);
    warning ??= "Les transactions n'ont pas pu être chargées pour le moment.";
  }

  return {
    mode,
    cardholder,
    cards: attachCardStats(cards, transactions),
    transactions,
    warning,
  };
}
