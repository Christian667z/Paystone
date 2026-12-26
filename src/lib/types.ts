export type CardKind = "reusable" | "single_use";
export type CardStatus = "active" | "inactive" | "canceled";
export type TransactionStatus = "captured" | "pending" | "declined" | "refunded";

export type UserRole = "user" | "admin";

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  role: UserRole;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
}

export interface CardholderAddress {
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface CardholderDTO {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  dob: { day: number; month: number; year: number };
  address: CardholderAddress;
  status: "active" | "inactive" | "pending" | "restricted";
  requirements: {
    pastDue: string[];
    disabledReason: string | null;
  };
  createdAt: string;
}

export interface CardDTO {
  id: string;
  label: string;
  kind: CardKind;
  last4: string;
  expMonth: number;
  expYear: number;
  brand: string;
  currency: string;
  status: CardStatus;
  /** Plafond par paiement en centimes (null = aucun plafond spécifique). */
  limitPerTx: number | null;
  /** Plafond mensuel en centimes (null = aucun plafond spécifique). */
  limitMonthly: number | null;
  createdAt: string;
  holderName: string;
}

export interface CardWithStats extends CardDTO {
  /** Dépenses du mois en cours (centimes, paiements acceptés ou en attente). */
  spentMonth: number;
  spentTotal: number;
  transactionsCount: number;
  /** Carte à usage unique ayant servi (annulée après un paiement accepté). */
  used: boolean;
}

export interface CardSecretDTO {
  number: string;
  cvc: string;
  expMonth: number;
  expYear: number;
}

export interface TransactionDTO {
  id: string;
  cardId: string;
  cardLabel: string;
  cardLast4: string;
  merchant: string;
  category: string;
  city: string | null;
  country: string | null;
  /** Montant en centimes, toujours positif. */
  amount: number;
  currency: string;
  status: TransactionStatus;
  declineReason: string | null;
  createdAt: string;
}

export interface CreateCardInput {
  label: string;
  kind: CardKind;
  /** Plafond par paiement en centimes. */
  limitPerTx: number | null;
  /** Plafond mensuel en centimes. */
  limitMonthly: number | null;
}

export interface CardholderInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dob: { day: number; month: number; year: number };
  address: CardholderAddress;
  acceptTerms: true;
}

export interface SimulatePaymentInput {
  cardId: string;
  merchant: string;
  category: string;
  /** Montant en centimes. */
  amount: number;
}
