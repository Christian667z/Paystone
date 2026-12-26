import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyStripeSignature } from "@/modules/cards/stripe-webhooks";
import { enqueueJob, processDueJobs } from "@/modules/platform/jobs";
import { createTestDb } from "./helpers";
import { redactMetadata } from "@/lib/security/crypto";

describe("Signature webhook Stripe", () => {
  const secret = "whsec_test_secret";
  const payload = JSON.stringify({ id: "evt_1", type: "issuing.card.updated" });
  const nowSec = Math.floor(Date.now() / 1000);
  const sign = (t: number) => `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;

  it("accepte une signature valide dans la fenêtre de tolérance", () => {
    expect(verifyStripeSignature(payload, sign(nowSec), secret, nowSec)).toBe(true);
  });
  it("rejette une signature expirée, falsifiée ou absente", () => {
    expect(verifyStripeSignature(payload, sign(nowSec - 600), secret, nowSec)).toBe(false);
    expect(verifyStripeSignature(payload + " ", sign(nowSec), secret, nowSec)).toBe(false);
    expect(verifyStripeSignature(payload, null, secret, nowSec)).toBe(false);
  });
});

describe("File de tâches persistée", () => {
  it("exécute une tâche une seule fois et rejette en backoff en cas d'échec", async () => {
    createTestDb();
    await enqueueJob("test.job", { value: 42 });
    let calls = 0;
    const result = await processDueJobs({
      "test.job": async (payload) => {
        calls++;
        expect(payload.value).toBe(42);
      },
    });
    expect(result).toEqual({ processed: 1, failed: 0 });
    expect(calls).toBe(1);
    const second = await processDueJobs({ "test.job": async () => { calls++; } });
    expect(second.processed).toBe(0);
    expect(calls).toBe(1);

    await enqueueJob("test.fail", {});
    const failed = await processDueJobs({ "test.fail": async () => { throw new Error("prestataire indisponible"); } });
    expect(failed).toEqual({ processed: 0, failed: 1 });
  });
});

describe("Observabilité", () => {
  it("masque les champs sensibles dans les métadonnées JSON", () => {
    const out = JSON.parse(redactMetadata({ email: "a@b.fr", password: "secret", cvc: "123", nested: { apiKey: "sk_test_x" } }));
    expect(out.email).toBe("a@b.fr");
    expect(out.password).toBe("[redacted]");
    expect(out.cvc).toBe("[redacted]");
    expect(out.nested.apiKey).toBe("[redacted]");
  });
});
