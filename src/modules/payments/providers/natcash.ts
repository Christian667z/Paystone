import {
  ProviderNotConfiguredError,
  type DepositCreationInput,
  type DepositCreationResult,
  type PaymentProvider,
  type ProviderConfirmation,
  type WebhookVerificationResult,
} from "./types";

const REQUIREMENTS = [
  "documentation officielle de l'API NatCash (initiation, statut, webhooks)",
  "identifiants marchand, clé API et secret de signature fournis par NatCash",
  "validation contractuelle, KYC marchand et environnement sandbox",
];

/** Adaptateur NatCash : non opérationnel tant que les accès officiels ne sont pas fournis. */
export class NatCashProvider implements PaymentProvider {
  readonly code = "natcash" as const;
  readonly requirements = REQUIREMENTS;

  get configured(): boolean {
    return (
      process.env.PAYSTONE_ENABLE_NATCASH === "1" &&
      Boolean(process.env.NATCASH_API_KEY?.trim()) &&
      Boolean(process.env.NATCASH_WEBHOOK_SECRET?.trim())
    );
  }

  private assertConfigured(): void {
    if (!this.configured) throw new ProviderNotConfiguredError("NatCash", REQUIREMENTS);
  }

  async createDepositRequest(_input: DepositCreationInput): Promise<DepositCreationResult> {
    this.assertConfigured();
    throw new ProviderNotConfiguredError("NatCash", REQUIREMENTS);
  }

  async verifyWebhook(_req: Request): Promise<WebhookVerificationResult> {
    this.assertConfigured();
    throw new ProviderNotConfiguredError("NatCash", REQUIREMENTS);
  }

  async verifyWithProvider(_providerRef: string): Promise<ProviderConfirmation> {
    this.assertConfigured();
    throw new ProviderNotConfiguredError("NatCash", REQUIREMENTS);
  }
}
