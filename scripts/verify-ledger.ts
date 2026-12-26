/**
 * Contrôle de réconciliation du ledger sur le moteur configuré
 * (SQLite local ou PostgreSQL via DATABASE_URL) : `pnpm db:verify`.
 */
import { closeDb, isPostgresEnabled } from "../src/lib/db";
import { reconcileLedger } from "../src/modules/ledger/ledger";

async function main(): Promise<void> {
  const report = await reconcileLedger();
  console.log(`Moteur : ${isPostgresEnabled() ? "PostgreSQL" : "SQLite local"}`);
  console.log(`Transactions vérifiées : ${report.checkedTransactions}`);
  console.log(`Comptes vérifiés : ${report.checkedWallets}`);
  if (report.ok) {
    console.log("Réconciliation : OK (toutes les écritures sont équilibrées).");
  } else {
    console.error("Réconciliation : ÉCARTS DÉTECTÉS");
    for (const mismatch of report.mismatches) console.error(" - " + mismatch);
    process.exitCode = 1;
  }
  await closeDb();
}

main().catch((error) => {
  console.error("Vérification impossible :", error);
  process.exitCode = 1;
});
