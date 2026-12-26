import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";
import { getDb } from "@/lib/db";
import { getMode, modeLabel } from "@/lib/config";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { reconcileLedger } from "@/modules/ledger/ledger";
import { getPaymentProvider } from "@/modules/payments/service";
import { FredaPayIssuer } from "@/modules/cards/providers/freda-pay";

export const metadata: Metadata = { title: "Statut des services" };
export const dynamic = "force-dynamic";

export default async function StatutPage() {
  let dbOk = false;
  let reconciled = false;
  let mismatchCount = 0;
  try {
    (await getDb()).prepare("SELECT 1 AS ok").get();
    dbOk = true;
    const report = await reconcileLedger();
    reconciled = report.ok;
    mismatchCount = report.mismatches.length;
  } catch {
    dbOk = false;
  }

  const mode = getMode();
  const rate = await getActiveFxRate();
  const moncash = getPaymentProvider("moncash").configured;
  const natcash = getPaymentProvider("natcash").configured;
  const freda = new FredaPayIssuer().configured;

  const services = [
    { name: "Base de données locale", status: dbOk ? "Opérationnel" : "Indisponible", good: dbOk, detail: "Persistance des comptes, portefeuilles et écritures." },
    { name: "Ledger à double entrée", status: reconciled ? "Équilibré" : "Écart détecté", good: reconciled, detail: mismatchCount ? `${mismatchCount} écart(s) de réconciliation` : "Toutes les transactions et tous les soldes concordent." },
    { name: "Émission de cartes", status: mode === "demo" ? "Mode démo" : modeLabel(mode), good: true, detail: mode === "demo" ? "Cartes simulées localement, aucun mouvement réel." : "Client REST Stripe Issuing ; émission live verrouillée sans validation." },
    { name: "Conversion HTG → USD", status: rate ? "Taux configuré" : "Taux non configuré", good: Boolean(rate), detail: rate ? `Source : ${rate.source}` : "Aucun taux inventé ; la conversion est refusée jusqu’à configuration administrative." },
    { name: "MonCash", status: moncash ? "Configuré" : "Non opérationnel", good: moncash, detail: "En attente de documentation, accès marchand et validation contractuelle." },
    { name: "NatCash", status: natcash ? "Configuré" : "Non opérationnel", good: natcash, detail: "En attente de documentation, accès marchand et validation contractuelle." },
    { name: "Freda Pay", status: freda ? "Configuré" : "Non opérationnel", good: freda, detail: "En attente de validation contractuelle, technique et réglementaire." },
    { name: "Notifications par e-mail / SMS", status: "Non configuré", good: false, detail: "Aucun fournisseur SMTP/SMS intégré ; notifications disponibles uniquement dans l’application." },
  ];

  return (
    <PublicShell eyebrow="Disponibilité en temps réel" title="Statut des services">
      <p>
        Cet état est calculé à partir des contrôles réels du serveur au moment de l’affichage. Aucun taux de
        disponibilité historique n’est inventé.
      </p>
      <div className="space-y-3">
        {services.map((s) => (
          <section key={s.name} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ivory/[0.08] bg-night p-5">
            <div className="max-w-xl">
              <h2 className="font-semibold text-ivory">{s.name}</h2>
              <p className="mt-1 text-xs text-ivory/55">{s.detail}</p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                s.good ? "border-gold/35 bg-gold/[0.08] text-gold-300" : "border-ivory/20 bg-ivory/[0.04] text-ivory/60"
              }`}
            >
              {s.status}
            </span>
          </section>
        ))}
      </div>
      <p className="text-xs text-slate-light">
        Mis à jour à chaque requête · {new Date().toLocaleString("fr-FR")}
      </p>
    </PublicShell>
  );
}
