/**
 * Tests de bout en bout versionnés (sans dépendance navigateur externe) :
 * démarre le build de production sur un port libre, exécute les parcours
 * critiqueux via HTTP, puis arrête le serveur.
 *   pnpm build && pnpm test:e2e
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = Number(process.env.E2E_PORT || 3091);
const BASE = `http://127.0.0.1:${PORT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "paystone-e2e-"));
const DB = path.join(tmp, "e2e.db");
let passed = 0;
const failed = [];
function check(cond, label, detail) {
  if (cond) { passed++; console.log("  ok  - " + label); }
  else { failed.push(label); console.log("FAIL  - " + label + (detail ? " :: " + JSON.stringify(detail).slice(0, 400) : "")); }
}

const server = spawn(process.execPath, [path.resolve("node_modules/next/dist/bin/next"), "start", "-p", String(PORT)], {
  env: {
    ...process.env,
    PAYSTONE_DB_PATH: DB,
    PAYSTONE_MASTER_KEY: "e2e-master-key-paystone-0123456789",
    PAYSTONE_INSECURE_HTTP: "1",
    NODE_ENV: "production",
  },
  stdio: ["ignore", "ignore", "pipe"],
});
let serverStderr = "";
server.stderr?.on("data", (chunk) => { serverStderr += chunk.toString(); });

async function waitUp() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(BASE + "/"); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Le serveur E2E ne répond pas. " + serverStderr.slice(-600));
}

let cookie = "";
async function api(p, opts = {}) {
  const r = await fetch(BASE + p, {
    method: opts.method || "GET",
    redirect: "manual",
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(opts.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(opts.headers || {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text, headers: r.headers, cookies: r.headers.getSetCookie?.() || [] };
}

try {
  await waitUp();
  const email = `e2e-${Date.now()}@example.com`;

  console.log("== Pages publiques ==");
  for (const p of ["/", "/tarifs", "/cgu", "/confidentialite", "/remboursements", "/fournisseurs", "/statut", "/assistance"]) {
    check((await api(p)).status === 200, `GET ${p}`);
  }
  const home = await api("/");
  check(Boolean(home.headers.get("x-request-id")), "En-tête X-Request-Id présent");
  check(home.headers.get("x-content-type-options") === "nosniff", "En-tête nosniff");

  console.log("\n== Compte, origine et sécurité ==");
  check((await api("/api/auth/register", { method: "POST", body: { name: "E2E User", email, password: "motdepasse123" }, headers: { origin: "https://evil.test" } })).status === 403, "Origine cross-site refusée");
  let r = await api("/api/auth/register", { method: "POST", body: { name: "E2E User", email, password: "motdepasse123" } });
  check(r.status === 201, "Inscription + portefeuilles");
  cookie = r.cookies.map((c) => c.split(";")[0]).join("; ");
  r = await api("/api/wallet");
  check(r.status === 200 && r.json.data.wallets.length === 2, "Portefeuilles HTG/USD");
  r = await api("/api/cardholder", { method: "POST", body: {
    firstName: "Essai", lastName: "User", email, phone: "+509 37000000", dob: "1992-05-14",
    line1: "12 Rue Test", city: "Port-au-Prince", postalCode: "6110", country: "FR", acceptTerms: true,
  } });
  check(r.status === 201, "Profil émetteur");
  r = await api("/api/cards", { method: "POST", body: { label: "Carte E2E", kind: "reusable", limitPerTx: null, limitMonthly: null } });
  check(r.status === 201, "Création carte");
  const cardId = r.json?.data?.id;
  r = await api(`/api/cards/${cardId}/reveal`, { method: "POST" });
  check(r.status === 200 && /^\d{16}$/.test(r.json?.data?.number || ""), "Révélation coordonnées (Luhn)");
  r = await api("/api/simulate", { method: "POST", body: { cardId, merchant: "Marchand E2E", amount: 12.5 } });
  check(r.status === 200 && r.json.data.transaction.status === "captured", "Paiement simulé accepté");

  console.log("\n== Notifications, exports et conformité ==");
  r = await api("/api/notifications");
  check(r.status === 200 && r.json.data.unreadCount >= 1, "Notification de paiement");
  r = await api("/api/transactions/export?format=csv");
  check(r.status === 200 && r.text.includes("Marchand E2E"), "Export CSV");
  r = await api("/api/transactions/export?format=pdf");
  check(r.status === 200 && r.text.startsWith("%PDF-1.4"), "Export PDF");
  r = await api("/api/deposits", { method: "POST", body: { provider: "moncash", amountHtgMinor: 50000, idempotencyKey: "e2e-dep-0001" } });
  check(r.status === 503 && r.json.code === "provider_not_configured", "Dépôt non opérationnel explicite");
  r = await api("/api/webhooks/stripe", { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
  check(r.status === 503, "Webhook Stripe non configuré");
  r = await api("/api/kyc", { method: "POST", body: {
    fullName: "E2E User", dob: "1992-05-14", country: "HT", idType: "national_id",
    idNumber: "123456789", addressLine: "12 Rue Test", city: "Port-au-Prince",
  } });
  check(r.status === 201 && r.json.data.status === "pending_review", "Dossier KYC chiffré");

  console.log("\n== Administration et ledger ==");
  execFileSync(process.execPath, [path.resolve("scripts/bootstrap-admin.mjs")], {
    env: { ...process.env, PAYSTONE_ADMIN_EMAIL: email, PAYSTONE_DB_PATH: DB }, stdio: "pipe",
  });
  r = await api("/api/admin/fx-rates", { method: "POST", body: { rateMicro: 7874, source: "E2E", marginBps: 100 } });
  check(r.status === 200, "Taux HTG/USD configuré");
  const userId = new (await import("node:sqlite")).DatabaseSync(DB, { readOnly: true }).prepare("SELECT id FROM users WHERE email = ?").get(email).id;
  r = await api("/api/admin/adjustments", { method: "POST", body: { userId, currency: "HTG", amountMinor: 200000, direction: "CREDIT_USER", reason: "Test E2E ledger" } });
  check(r.status === 200, "Ajustement administratif par ledger");
  r = await api("/api/exchange/quote", { method: "POST", body: { amountHtgMinor: 100000 } });
  check(r.status === 200 && r.json.data.amountOutMinor > 0, "Devis figé");
  r = await api("/api/exchange/convert", { method: "POST", body: { quoteId: r.json.data.id } });
  check(r.status === 200, "Conversion atomique");
  r = await api("/api/admin/jobs");
  check(r.status === 200 && Array.isArray(r.json.data.jobs), "File de tâches administrateur");
  r = await api("/api/admin/overview");
  check(r.status === 200 && r.json.data.reconciliation.ok, "Réconciliation équilibrée");

  console.log("\n== Sécurité finale ==");
  r = await api("/api/auth/password", { method: "POST", body: { currentPassword: "motdepasse123", newPassword: "e2emotdepasse456" } });
  check(r.status === 200, "Changement de mot de passe");
  cookie = r.cookies.map((c) => c.split(";")[0]).join("; ");
  for (const p of ["/dashboard", "/dashboard/portefeuille", "/dashboard/transactions", "/dashboard/notifications", "/dashboard/securite", "/dashboard/kyc", "/admin"]) {
    check((await api(p)).status === 200, `GET ${p}`);
  }
} finally {
  if (server.exitCode === null) {
    const exited = new Promise((resolve) => server.once("exit", resolve));
    server.kill("SIGTERM");
    await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]);
    if (server.exitCode === null) server.kill("SIGKILL");
    await Promise.race([exited, new Promise((r) => setTimeout(r, 1500))]);
  }
  for (let i = 0; i < 8; i++) {
    try { fs.rmSync(tmp, { recursive: true, force: true }); break; }
    catch { await new Promise((r) => setTimeout(r, 250)); }
  }
}

console.log(`\nRésultat E2E : ${passed} OK, ${failed.length} échec(s).`);
if (failed.length) console.log("Échecs :\n - " + failed.join("\n - "));
process.exitCode = failed.length ? 1 : 0;
