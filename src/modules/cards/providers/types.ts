export interface IssuerCardholderInput {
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

export interface IssuerCardInput {
  userId: string;
  cardholderId: string;
  currency: string;
  label: string;
  kind: "reusable" | "single_use";
  limitPerTx: number | null;
  limitMonthly: number | null;
}

export interface IssuerCardSecrets {
  number: string;
  cvc: string;
  expMonth: number;
  expYear: number;
}

/** Contrat d'un émetteur de cartes virtuelles, indépendant du fournisseur. */
export interface CardIssuer {
  readonly code: string;
  readonly configured: boolean;
  createCardholder(input: IssuerCardholderInput, idempotencyKey?: string): Promise<{ id: string; status: string; requirements?: { pastDue: string[]; disabledReason: string | null } }>;
  createCard(input: IssuerCardInput, idempotencyKey?: string): Promise<{ id: string; last4: string; expMonth: number; expYear: number; brand: string; currency: string; status: string }>;
  setCardStatus(providerCardId: string, status: "active" | "inactive" | "canceled"): Promise<void>;
  revealCardSecrets(providerCardId: string): Promise<IssuerCardSecrets>;
  supportTopUp: boolean;
}

export class CardIssuerNotConfiguredError extends Error {
  status = 503;
  code = "card_issuer_not_configured";

  constructor(issuer: string, requirements: string[]) {
    super(`L'émetteur « ${issuer} » n'est pas opérationnel. Prérequis : ${requirements.join(" ; ")}.`);
    this.name = "CardIssuerNotConfiguredError";
  }
}
