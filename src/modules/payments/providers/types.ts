export type PaymentProviderCode = "moncash" | "natcash";

export class ProviderNotConfiguredError extends Error {
  status = 503;
  code = "provider_not_configured";

  constructor(provider: string, requirements: string[]) {
    super(
      `Le prestataire « ${provider} » n'est pas opérationnel. Prérequis : ${requirements.join(" ; ")}. ` +
        "Aucun fonds n'est crédité ni débité en attendant la documentation et les accès officiels.",
    );
    this.name = "ProviderNotConfiguredError";
  }
}

export interface DepositCreationInput {
  requestId: string;
  userId: string;
  amountMinor: number;
  currency: "HTG";
  idempotencyKey: string;
  expiresAt: number;
  phone?: string;
}

export interface DepositCreationResult {
  providerRef: string;
  status: "pending" | "requires_user_action";
  instructions?: string;
}

export interface WebhookVerificationResult {
  valid: boolean;
  eventId?: string;
  providerRef?: string;
  amountMinor?: number;
  currency?: string;
  status?: "success" | "failed" | "pending";
  reason?: string;
}

export interface ProviderConfirmation {
  confirmed: boolean;
  amountMinor: number;
  currency: string;
  providerRef: string;
}

/**
 * Contrat d'intégration d'un moyen de paiement.
 * Aucune implémentation ne doit créditer un portefeuille sur la seule base
 * d'une déclaration client ou d'une capture d'écran.
 */
export interface PaymentProvider {
  readonly code: PaymentProviderCode;
  readonly configured: boolean;
  readonly requirements: string[];
  createDepositRequest(input: DepositCreationInput): Promise<DepositCreationResult>;
  verifyWebhook(req: Request): Promise<WebhookVerificationResult>;
  verifyWithProvider(providerRef: string): Promise<ProviderConfirmation>;
}
