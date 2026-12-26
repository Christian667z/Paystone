import {
  ProviderNotConfiguredError,
  type DepositCreationInput,
  type DepositCreationResult,
  type PaymentProvider,
  type ProviderConfirmation,
  type WebhookVerificationResult,
} from "./types";

const REQUIREMENTS = [
  "documentation officielle de l'API MonCash (création de paiement, consultation de transaction, webhooks)",
  "identifiants marchand et clé secrète fournis par MonCash",
  "clé de signature des notifications et liste des adresses IP autorisées",
  "validation contractuelle, KYC marchand et environnement sandbox",
];

/** Adaptateur MonCash : non opérationnel tant que les accès officiels ne sont pas fournis. */
export class MonCashProvider implements PaymentProvider {
  readonly code = "moncash" as const;
  readonly requirements = REQUIREMENTS;

  get configured(): boolean {
    return (
      process.env.PAYSTONE_ENABLE_MONCASH === "1" &&
      Boolean(process.env.MONCASH_CLIENT_ID?.trim()) &&
      Boolean(process.env.MONCASH_CLIENT_SECRET?.trim()) &&
      Boolean(process.env.MONCASH_WEBHOOK_SECRET?.trim())
    );
  }

  private assertConfigured(): void {
    if (!this.configured) throw new ProviderNotConfiguredError("MonCash", REQUIREMENTS);
  }

  async createDepositRequest(_input: DepositCreationInput): Promise<DepositCreationResult> {
    this.assertConfigured();
    // Ne pas inventer d'URL ni de paramètres : l'implémentation attend la documentation officielle.
    throw new ProviderNotConfiguredError("MonCash", REQUIREMENTS);
  }

  async verifyWebhook(_req: Request): Promise<WebhookVerificationResult> {
    this.assertConfigured();
    throw new ProviderNotConfiguredError("MonCash", REQUIREMENTS);
  }

  async verifyWithProvider(_providerRef: string): Promise<ProviderConfirmation> {
    this.assertConfigured();
    throw new ProviderNotConfiguredError("MonCash", REQUIREMENTS);
  }
}
