import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import { formatMoney } from "@/lib/format";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { listFeeConfigs } from "@/modules/pricing/pricing";

export const metadata: Metadata = { title: "Tarification transparente" };
export const dynamic = "force-dynamic";

export default async function TarifsPage() {
  const fees = await listFeeConfigs();
  const rate = await getActiveFxRate();

  return (
    <PublicShell eyebrow="Transparence" title="Tarification">
      <p>
        PAYSTONE ne fixe aucun prix arbitraire dans le code. Chaque tarif, frais de service et marge de change est
        configuré explicitement depuis l’administration, journalisé et affiché avant confirmation de toute opération.
      </p>

      <section className="rounded-2xl border border-ivory/[0.08] bg-night p-6">
        <h2 className="text-lg font-semibold text-ivory">Frais actuellement configurés</h2>
        {fees.length === 0 ? (
          <p className="mt-3 rounded-xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-gold-100">
            Aucun tarif définitif n’a encore été arrêté. Les montants seront publiés ici dès leur validation
            contractuelle et réglementaire ; aucun frais n’est appliqué en l’absence de configuration.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-ivory/[0.08]">
            {fees.map((f) => (
              <div key={f.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-ivory">{f.label}</p>
                  <p className="font-mono text-xs text-slate-light">{f.code}</p>
                </div>
                <p className="font-mono text-ivory">
                  {formatMoney(f.amountMinor, f.currency)} + {f.percentBps} bps
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-ivory/[0.08] bg-night p-6">
        <h2 className="text-lg font-semibold text-ivory">Taux de change HTG → USD</h2>
        <p className="mt-2 text-ivory/60">
          {rate
            ? `Taux de référence ${rate.rateMicro} micro (${rate.source}), marge PAYSTONE ${rate.marginBps} bps. Le devis fige le montant exact reçu avant confirmation et conserve la source et l’horodatage de chaque opération.`
            : "Aucun taux de change n’est configuré : la conversion est indisponible plutôt que d’inventer un taux."}
        </p>
      </section>

      <section className="rounded-2xl border border-ivory/[0.08] bg-night p-6">
        <h2 className="text-lg font-semibold text-ivory">Ventilation d’une opération</h2>
        <ul className="mt-4 space-y-2 text-ivory/65">
          <li>• Montant payé par le client</li>
          <li>• Coût du prestataire de cartes / de paiement</li>
          <li>• Frais du moyen de paiement (MonCash, NatCash…)</li>
          <li>• Marge de change appliquée et frais de conversion</li>
          <li>• Revenus PAYSTONE et marge nette estimée</li>
        </ul>
        <p className="mt-4 text-xs text-slate-light">
          Ces composants sont calculés par le moteur de tarification (`src/modules/pricing/pricing.ts`) et enregistrés
          dans le ledger pour chaque opération.
        </p>
      </section>

      <p className="text-xs text-slate-light">
        Consultez aussi <Link href="/fournisseurs" className="text-gold-300 underline">les informations sur nos fournisseurs</Link> et{" "}
        <Link href="/remboursements" className="text-gold-300 underline">la politique de remboursement</Link>.
      </p>
    </PublicShell>
  );
}
