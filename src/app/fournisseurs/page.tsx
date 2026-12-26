import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";
import { getMode, modeLabel } from "@/lib/config";

export const metadata: Metadata = { title: "Émetteurs et fournisseurs financiers" };
export const dynamic = "force-dynamic";

export default function FournisseursPage() {
  const mode = getMode();
  const providers = [
    {
      name: mode === "demo" ? "Simulation locale PAYSTONE" : "Stripe Issuing",
      role: "Émission de cartes virtuelles",
      status: mode === "demo" ? "Mode démo (aucune carte réelle)" : modeLabel(mode),
      detail:
        mode === "demo"
          ? "Cartes et paiements simulés localement, sans aucun mouvement d’argent."
          : "Stripe, Inc. (sandbox ou production selon la clé configurée). L’éligibilité de Stripe Issuing au marché haïtien et au modèle PAYSTONE doit être validée contractuellement et réglementairement ; l’émission en production est verrouillée par défaut.",
    },
    {
      name: "Freda Pay",
      role: "Émetteur de cartes envisagé",
      status: "Non opérationnel — validation requise",
      detail:
        "Partenaire envisagé sous réserve de validation contractuelle, technique, réglementaire et commerciale. Aucune API ni fonctionnalité n’est supposée. L’adaptateur existe mais refuse toute opération tant que la documentation officielle n’est pas fournie.",
    },
    {
      name: "MonCash",
      role: "Dépôt en gourdes (HTG) envisagé",
      status: "Non opérationnel — accès fournisseur requis",
      detail:
        "Intégration prévue via demande serveur, notification signée et vérification auprès du prestataire. Aucun fonds n’est crédité sans confirmation authentifiée.",
    },
    {
      name: "NatCash",
      role: "Dépôt en gourdes (HTG) envisagé",
      status: "Non opérationnel — accès fournisseur requis",
      detail:
        "Même exigence de documentation officielle, de clés marchand et de validation contractuelle que MonCash.",
    },
  ];

  return (
    <PublicShell eyebrow="Transparence" title="Émetteurs et fournisseurs financiers">
      <p>
        PAYSTONE est une plateforme technologique : elle ne détient pas de fonds et n’émet pas elle-même de moyens de
        paiement. Voici l’état exact, vérifiable, de chaque prestataire à l’instant où cette page est rendue.
      </p>
      <div className="space-y-4">
        {providers.map((p) => (
          <section key={p.name} className="rounded-2xl border border-ivory/[0.08] bg-night p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ivory">{p.name}</h2>
                <p className="text-xs text-slate-light">{p.role}</p>
              </div>
              <span className="rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1 text-xs font-medium text-gold-300">
                {p.status}
              </span>
            </div>
            <p className="mt-3 text-ivory/65">{p.detail}</p>
          </section>
        ))}
      </div>
      <p className="text-xs text-slate-light">
        Aucun partenaire n’est présenté comme approuvé tant que ses conditions réelles n’ont pas été vérifiées.
      </p>
    </PublicShell>
  );
}
