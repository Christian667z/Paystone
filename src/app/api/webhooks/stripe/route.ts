import { ApiError } from "@/lib/api-errors";
import { log } from "@/lib/observability";
import { enqueueJob } from "@/modules/platform/jobs";
import { processStripeEvent, verifyStripeSignature } from "@/modules/cards/stripe-webhooks";

/** Webhook Stripe Issuing : signature HMAC vérifiée, anti-rejeu et file de resynchronisation. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return Response.json(
      { ok: false, error: "STRIPE_WEBHOOK_SECRET non configuré : webhook Stripe désactivé.", code: "webhook_not_configured" },
      { status: 503 },
    );
  }

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!verifyStripeSignature(payload, signature, secret)) {
    return Response.json({ ok: false, error: "Signature Stripe invalide ou expirée.", code: "invalid_signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(payload) as { id: string; type: string; data?: { object?: Record<string, unknown> } };
    const result = await processStripeEvent(event);
    if (event.type.startsWith("issuing.card.")) {
      const cardholderId = (event.data?.object as { cardholder?: string } | undefined)?.cardholder;
      if (cardholderId) await enqueueJob("stripe.sync_cardholder", { cardholderId });
    }
    return Response.json({ ok: true, data: result }, { status: 200 });
  } catch (error) {
    log("error", "stripe.webhook_error", { error: error instanceof Error ? error.message : String(error) });
    if (error instanceof ApiError) {
      return Response.json({ ok: false, error: error.message }, { status: error.status });
    }
    return Response.json({ ok: false, error: "Traitement du webhook impossible." }, { status: 500 });
  }
}
