import { getStripeSecretKey } from "@/lib/config";
import * as stripe from "@/lib/issuing/stripe";
import { IssuingError } from "@/lib/issuing/errors";
import { FredaPayIssuer } from "./freda-pay";
import {
  CardIssuerNotConfiguredError,
  type CardIssuer,
  type IssuerCardInput,
  type IssuerCardSecrets,
  type IssuerCardholderInput,
} from "./types";

const REQUIREMENTS = [
  "clé secrète Stripe (`STRIPE_SECRET_KEY`)",
  "compte Stripe avec programme Issuing activé et pays/devises éligibles",
  "pour une clé `sk_live_`, validation explicite de l'éligibilité au modèle PAYSTONE et `PAYSTONE_ALLOW_STRIPE_LIVE=1`",
];

/** Adaptateur Stripe Issuing : réutilise le client REST existant, sans duplication. */
export class StripeIssuingAdapter implements CardIssuer {
  readonly code = "stripe_issuing";
  readonly supportTopUp = false;

  get configured(): boolean {
    return Boolean(getStripeSecretKey());
  }

  private assertConfigured(): void {
    if (!this.configured) throw new CardIssuerNotConfiguredError("Stripe Issuing", REQUIREMENTS);
    const key = getStripeSecretKey()!;
    if ((key.startsWith("sk_live_") || key.startsWith("rk_live_")) && process.env.PAYSTONE_ALLOW_STRIPE_LIVE !== "1") {
      throw new IssuingError(
        "L'émission Stripe en production est désactivée : validez l'éligibilité (pays, licence, contrat) puis définissez PAYSTONE_ALLOW_STRIPE_LIVE=1.",
        503,
        "live_issuing_not_allowed",
      );
    }
  }

  async createCardholder(input: IssuerCardholderInput, idempotencyKey?: string) {
    this.assertConfigured();
    const remote = await stripe.stripeCreateCardholder(
      {
        userId: input.userId,
        firstName: input.firstName,
        lastName: input.lastName,
        name: input.name,
        email: input.email,
        phone: input.phone,
        dob: input.dob,
        address: input.address,
        termsAcceptance: input.termsAcceptance,
      },
      idempotencyKey,
    );
    return {
      id: remote.id,
      status: remote.status,
      requirements: {
        pastDue: remote.requirements?.past_due ?? [],
        disabledReason: remote.requirements?.disabled_reason ?? null,
      },
    };
  }

  async createCard(input: IssuerCardInput, idempotencyKey?: string) {
    this.assertConfigured();
    const remote = await stripe.stripeCreateCard(
      {
        userId: input.userId,
        cardholderId: input.cardholderId,
        currency: input.currency,
        kind: input.kind,
        label: input.label,
        limitPerTx: input.limitPerTx,
        limitMonthly: input.limitMonthly,
      },
      idempotencyKey,
    );
    return {
      id: remote.id,
      last4: remote.last4,
      expMonth: remote.exp_month,
      expYear: remote.exp_year,
      brand: remote.brand || "Visa",
      currency: remote.currency || input.currency,
      status: remote.status,
    };
  }

  async setCardStatus(providerCardId: string, status: "active" | "inactive" | "canceled") {
    this.assertConfigured();
    await stripe.stripeUpdateCard(providerCardId, { status });
  }

  async revealCardSecrets(providerCardId: string): Promise<IssuerCardSecrets> {
    this.assertConfigured();
    const remote = await stripe.stripeRetrieveCard(providerCardId, { expandSecrets: true });
    if (!remote.number || !remote.cvc) {
      throw new IssuingError("Stripe n'a pas renvoyé les coordonnées de la carte.", 502, "secrets_unavailable");
    }
    return { number: remote.number, cvc: remote.cvc, expMonth: remote.exp_month, expYear: remote.exp_year };
  }
}

export function getCardIssuer(code: string = "stripe_issuing"): CardIssuer {
  if (code === "freda_pay") return new FredaPayIssuer();
  if (code === "stripe_issuing") return new StripeIssuingAdapter();
  throw new IssuingError("Émetteur de cartes inconnu.", 400, "unknown_issuer");
}
