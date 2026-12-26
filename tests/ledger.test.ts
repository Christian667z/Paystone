import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, createTestUser } from "./helpers";

let cleanup = async () => {};
const USER_ID = "11111111-1111-4111-8111-111111111111";
const USER_HTG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USER_USD = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";

beforeAll(async () => {
  cleanup = createTestDb().cleanup;
  await createTestUser(USER_ID);
});

afterAll(async () => cleanup());

describe("Ledger à double entrée", () => {
  it("poste un dépôt de façon atomique, équilibrée et réconciliable", async () => {
    const { getSystemWalletId } = await import("@/lib/db");
    const { postTransfer, reconcileLedger, listWalletEntries } = await import("@/modules/ledger/ledger");
    const result = postTransfer({
      idempotencyKey: "deposit:moncash:tx-001",
      type: "DEPOSIT",
      userId: USER_ID,
      fromWalletId: getSystemWalletId("SYSTEM_CLEARING_HTG"),
      toWalletId: USER_HTG,
      amountMinor: 125_000, // 1 250 HTG
      currency: "HTG",
      provider: "moncash",
      providerRef: "tx-001",
    });
    expect(result.alreadyPosted).toBe(false);
    expect(result.creditBalanceAfter).toBe(125_000);
    expect(reconcileLedger().ok).toBe(true);
    const entries = listWalletEntries(USER_HTG);
    expect(entries).toHaveLength(1);
    expect(entries[0].direction).toBe("CREDIT");
    expect(entries[0].amountMinor).toBe(125_000);
  });

  it("est idempotent : la même clé ne crédité jamais deux fois", async () => {
    const { getSystemWalletId } = await import("@/lib/db");
    const { postTransfer, listWalletEntries } = await import("@/modules/ledger/ledger");
    const input = {
      idempotencyKey: "deposit:moncash:tx-001",
      type: "DEPOSIT" as const,
      userId: USER_ID,
      fromWalletId: getSystemWalletId("SYSTEM_CLEARING_HTG"),
      toWalletId: USER_HTG,
      amountMinor: 125_000,
      currency: "HTG",
    };
    const repeated = postTransfer(input);
    expect(repeated.alreadyPosted).toBe(true);
    expect(repeated.creditBalanceAfter).toBe(125_000);
    expect(listWalletEntries(USER_HTG)).toHaveLength(1);
  });

  it("refuse un débit supérieur au solde disponible", async () => {
    const { getSystemWalletId } = await import("@/lib/db");
    const { postTransfer, LedgerError } = await import("@/modules/ledger/ledger");
    expect(() =>
      postTransfer({
        idempotencyKey: "topup:too-much",
        type: "CARD_TOPUP",
        userId: USER_ID,
        fromWalletId: USER_USD,
        toWalletId: getSystemWalletId("SYSTEM_CARD_FUNDING_USD"),
        amountMinor: 100,
        currency: "USD",
      }),
    ).toThrow(LedgerError);
  });

  it("rend les écritures comptables et le journal d'audit immuables", async () => {
    const { getDb } = await import("@/lib/db");
    const { recordAudit } = await import("@/lib/security/audit");
    const db = getDb();
    expect(() => db.prepare("UPDATE ledger_entries SET amount_minor = 1").run()).toThrow(/append-only/);
    expect(() => db.prepare("DELETE FROM ledger_entries").run()).toThrow(/append-only/);
    recordAudit({ actorUserId: USER_ID, action: "admin.access", metadata: { password: "secret123" } });
    expect(() => db.prepare("UPDATE audit_logs SET action = 'x'").run()).toThrow(/append-only/);
    const row = db.prepare("SELECT metadata FROM audit_logs ORDER BY created_at DESC LIMIT 1").get() as {
      metadata: string;
    };
    expect(row.metadata).not.toContain("secret123");
    expect(row.metadata).toContain("[redacted]");
  });
});

describe("Conversion HTG → USD", () => {
  it("refuse toute conversion si aucun taux n'est configuré (aucun taux inventé)", async () => {
    const { createFxQuote, FxError } = await import("@/modules/exchange/fx");
    expect(() => createFxQuote(USER_ID, 100_000)).toThrow(FxError);
    try {
      createFxQuote(USER_ID, 100_000);
    } catch (error) {
      expect((error as { code: string }).code).toBe("rate_unavailable");
    }
  });

  it("fige le devis, exécute la conversion atomiquement et empêche la réutilisation", async () => {
    const { createFxQuote, executeFxQuote, getFxQuote, setActiveFxRate } = await import("@/modules/exchange/fx");
    const { reconcileLedger } = await import("@/modules/ledger/ledger");
    const { getDb } = await import("@/lib/db");

    // 1 HTG = 0,007874 USD → 7874 micro ; marge 100 bps (1 %)
    setActiveFxRate({ rateMicro: 7874, source: "Administration PAYSTONE (test)", marginBps: 100 }, USER_ID);
    const quote = createFxQuote(USER_ID, 100_000); // 1 000 HTG
    expect(quote.amountOutMinor).toBeGreaterThan(0);
    expect(quote.amountOutMinor).toBeLessThan(10_000); // < 100 USD
    expect(quote.source).toContain("Administration");

    const first = executeFxQuote(USER_ID, quote.id);
    expect(first.transactionId).toBeTruthy();
    expect(getFxQuote(USER_ID, quote.id)?.accepted).toBe(true);
    expect(reconcileLedger().ok).toBe(true);

    const balances = getDb()
      .prepare("SELECT currency, available_balance FROM wallets WHERE user_id = ? ORDER BY currency")
      .all(USER_ID) as Array<{ currency: string; available_balance: number }>;
    expect(balances).toEqual([
      { currency: "HTG", available_balance: 125_000 - quote.amountInMinor },
      { currency: "USD", available_balance: quote.amountOutMinor },
    ]);

    expect(() => executeFxQuote(USER_ID, quote.id)).toThrow(/déjà été utilisé/);
  });
});
