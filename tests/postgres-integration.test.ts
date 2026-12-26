import { afterAll, beforeAll, describe, expect, it } from "vitest";

const PG_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
const USER_ID = "22222222-2222-4222-8222-222222222222";

/**
 * Test d'intégration réel contre PostgreSQL, activé dès que TEST_DATABASE_URL
 * (ou DATABASE_URL) est fourni. Exécuté par le job `postgres` de la CI.
 */
describe.skipIf(!PG_URL)("Intégration PostgreSQL réelle", () => {
  const previousUrl = process.env.DATABASE_URL;

  beforeAll(async () => {
    process.env.DATABASE_URL = PG_URL;
    const { closeDb, getDb } = await import("@/lib/db");
    await closeDb();
    const db = await getDb();
    expect(db.kind).toBe("postgres");
    await db.exec(`
      TRUNCATE TABLE ledger_entries, financial_transactions, wallets, users, notifications,
        notification_preferences, audit_logs, rate_limits, fx_quotes, fx_rates, fee_config,
        deposit_requests, webhook_events, kyc_cases, support_tickets, email_verification_tokens,
        cardholders, cards, demo_transactions, sessions, app_settings RESTART IDENTITY CASCADE
    `);
    await db
      .prepare("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, 'PG Test', 'x', ?)")
      .run(USER_ID, "pg-test@paystone.local", Date.now());
    const { ensureUserWallets } = await import("@/lib/db");
    await ensureUserWallets(USER_ID);
  });

  afterAll(async () => {
    const { closeDb } = await import("@/lib/db");
    await closeDb();
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });

  it("poste un dépôt, applique un devis FX et réconcilie le ledger", async () => {
    const { getDb, getSystemWalletId } = await import("@/lib/db");
    const { postTransfer, reconcileLedger } = await import("@/modules/ledger/ledger");
    const { getUserWalletByCurrency } = await import("@/modules/wallet/wallet");
    const { setActiveFxRate, createFxQuote, executeFxQuote } = await import("@/modules/exchange/fx");
    const db = await getDb();

    const htg = await getUserWalletByCurrency(USER_ID, "HTG");
    const clearing = await getSystemWalletId("SYSTEM_CLEARING_HTG");
    const deposit = await postTransfer({
      idempotencyKey: "pg-deposit:test-001",
      type: "DEPOSIT",
      userId: USER_ID,
      fromWalletId: clearing,
      toWalletId: htg.id,
      amountMinor: 200_000,
      currency: "HTG",
      provider: "moncash",
      providerRef: "test-001",
    });
    expect(deposit.alreadyPosted).toBe(false);
    expect(deposit.creditBalanceAfter).toBe(200_000);

    // Idempotence sous SERIALIZABLE
    const repeated = await postTransfer({
      idempotencyKey: "pg-deposit:test-001",
      type: "DEPOSIT",
      userId: USER_ID,
      fromWalletId: clearing,
      toWalletId: htg.id,
      amountMinor: 200_000,
      currency: "HTG",
    });
    expect(repeated.alreadyPosted).toBe(true);

    await setActiveFxRate({ rateMicro: 7874, source: "CI PostgreSQL", marginBps: 100 }, USER_ID);
    const quote = await createFxQuote(USER_ID, 100_000);
    const converted = await executeFxQuote(USER_ID, quote.id);
    expect(converted.transactionId).toBeTruthy();

    await expect(db.prepare("UPDATE ledger_entries SET amount_minor = 1").run()).rejects.toThrow();
    expect((await reconcileLedger()).ok).toBe(true);
  });
});
