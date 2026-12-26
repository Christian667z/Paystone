import {
  CardIssuer,
  CardIssuerNotConfiguredError,
  type IssuerCardInput,
  type IssuerCardSecrets,
  type IssuerCardholderInput,
} from "./types";

const REQUIREMENTS = [
  "accord contractuel et validation réglementaire avec Freda Pay",
  "documentation technique officielle (endpoints, authentification, formats, webhooks)",
  "vérification des pays et devises éligibles pour le marché haïtien",
  "environnement sandbox et clés fournies par Freda Pay",
];

/**
 * Adaptateur Freda Pay : interface prête, intentionnellement NON OPÉRATIONNELLE.
 * Aucun nom d'API, paramètre ou capacité non documentée n'est inventé.
 */
export class FredaPayIssuer implements CardIssuer {
  readonly code = "freda_pay";
  readonly configured = false;
  readonly supportTopUp = false;

  private refuse(): never {
    throw new CardIssuerNotConfiguredError("Freda Pay", REQUIREMENTS);
  }

  async createCardholder(_input: IssuerCardholderInput): Promise<never> {
    this.refuse();
  }
  async createCard(_input: IssuerCardInput): Promise<never> {
    this.refuse();
  }
  async setCardStatus(_providerCardId: string): Promise<never> {
    this.refuse();
  }
  async revealCardSecrets(_providerCardId: string): Promise<IssuerCardSecrets> {
    this.refuse();
  }
}
