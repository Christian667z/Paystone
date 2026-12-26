import crypto from "node:crypto";
import { withTransaction } from "@/lib/db";
import { ApiError } from "@/lib/api-errors";
import { recordAudit } from "@/lib/security/audit";
import { log } from "@/lib/observability";
import { notify } from "@/modules/notifications/service";

/** Vérifie la signature Stripe `t=...,v1=...` (HMAC-SHA256, tolérance 5 min). */
export function verifyStripeSignature(
  payload: string,
  signatureHeader: string | null,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  toleranceSec = 300,
): boolean {
  if (!signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const idx = part.indexOf("=");
      return idx > 0 ? [part.slice(0, idx).trim(), part.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(nowSec - timestamp) > toleranceSec) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  const signatures = (parts.v1 || "").split(" ").filter(Boolean);
  return signatures.some((sig) => {
    if (!/^[a-f0-9]{64}$/i.test(sig)) return false;
    return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(sig.toLowerCase(), "hex"));
  });
}

interface StripeEvent {
  id: string;
  type: string;
  created?: number;
  data?: { object?: Record<string, unknown> };
}

/** Traite un événement Stripe de façon idempotente et journalisée. */
export async function processStripeEvent(event: StripeEvent): Promise<{ duplicate: boolean; handled: boolean }> {
  if (!event.id || !event.type) throw new ApiError("Événement Stripe invalide.", 400);

  return withTransaction(async (tx) => {
    const seen = await tx
      .prepare("SELECT id FROM webhook_events WHERE provider = 'stripe' AND event_id = ?")
      .get<{ id: string }>(event.id);
    if (seen) return { duplicate: true, handled: false };

    const obj = event.data?.object ?? {};
    let handled = false;

    if (event.type === "issuing.authorization.request" || event.type === "issuing.authorization.updated") {
      const providerCardId = typeof obj.card === "string" ? obj.card : (obj.card as { id?: string } | undefined)?.id;
      const local = providerCardId
        ? await tx.prepare("SELECT id, user_id FROM cards WHERE provider_card_id = ? AND mode = 'stripe'").get<{ id: string; user_id: string }>(providerCardId)
        : undefined;
      if (local && obj.approved === false) {
        const reason = (obj.request_history as Array<{ reason?: string }> | undefined)?.slice(-1)[0]?.reason ?? "Paiement refusé";
        await notify({
          userId: local.user_id,
          type: "payment.declined",
          title: "Paiement refusé",
          body: `${String(obj.merchant_data && typeof obj.merchant_data === "object" ? (obj.merchant_data as { name?: string }).name ?? "Marchand" : "Marchand")} · ${reason}`,
          metadata: { cardId: local.id, authorizationId: String(obj.id ?? "") },
        });
        handled = true;
      }
    } else if (event.type === "issuing.cardholder.updated") {
      const providerId = String(obj.id ?? "");
      const holder = await tx
        .prepare("SELECT user_id FROM cardholders WHERE provider_id = ? AND mode = 'stripe'")
        .get<{ user_id: string }>(providerId);
      if (holder) {
        const status = String(obj.status ?? "active");
        await tx
          .prepare("UPDATE cardholders SET status = ?, updated_at = ? WHERE user_id = ? AND mode = 'stripe'")
          .run(status, Date.now(), holder.user_id);
        handled = true;
      }
    } else if (event.type.startsWith("issuing.card.")) {
      // Resynchronisation complète déclenchée par la file de tâches (voir /api/webhooks/stripe).
      handled = true;
    }

    await tx
      .prepare(
        "INSERT INTO webhook_events (id, provider, event_id, status, received_at) VALUES (?, 'stripe', ?, 'processed', ?)",
      )
      .run(crypto.randomUUID(), event.id, Date.now());
    await recordAudit({
      action: "webhook.received",
      targetType: "stripe_event",
      targetId: event.id,
      metadata: { type: event.type, handled },
    });
    log("info", "stripe.webhook", { eventId: event.id, type: event.type, handled });
    return { duplicate: false, handled };
  });
}
