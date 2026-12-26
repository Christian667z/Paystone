import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowDownToLine, CircleAlert, RefreshCw, Wallet } from "lucide-react";
import { FxConverter } from "@/components/wallet/fx-converter";
import { Badge } from "@/components/status-badge";
import { getSessionUser } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { listFeeConfigs } from "@/modules/pricing/pricing";
import { getUserWallets } from "@/modules/wallet/wallet";

export const metadata: Metadata = { title: "Portefeuille" };
export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const wallets = getUserWallets(user.id);
  const rate = getActiveFxRate();
  const fees = listFeeConfigs();

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Portefeuille</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-white">Vos soldes</h1>
        <p className="mt-2 text-sm text-white/45">
          Chaque mouvement est enregistré par une écriture comptable à double entrée, immuable et réconciliable.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {wallets.map((w) => (
          <section key={w.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-white/55">
                <Wallet className="h-4 w-4 text-flame" />
                Portefeuille {w.currency}
              </div>
              <Badge tone="active">{w.status}</Badge>
            </div>
            <p className="mt-4 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
              {formatMoney(w.availableBalance, w.currency)}
            </p>
            <p className="mt-1.5 text-xs text-white/40">Réservé : {formatMoney(w.reservedBalance, w.currency)}</p>
          </section>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <RefreshCw className="h-4 w-4 text-flame" /> Conversion HTG → USD
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-white/45">
            Taux actuel : {rate ? `${rate.rateMicro} micro (${rate.source}, marge ${rate.marginBps} bps)` : "non configuré par l'administration"}.
            Le montant exact reçu est figé avant confirmation.
          </p>
          <div className="mt-5"><FxConverter /></div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <ArrowDownToLine className="h-4 w-4 text-flame" /> Dépôt en gourdes (HTG)
          </h2>
          <div className="mt-4 space-y-3">
            {(["MonCash", "NatCash"] as const).map((name) => (
              <div key={name} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/30 px-4 py-3">
                <span className="text-sm font-medium text-white">{name}</span>
                <Badge tone="muted">Non opérationnel</Badge>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-flame/25 bg-flame/[0.06] px-3 py-2.5 text-xs leading-relaxed text-flame-100">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
            Les intégrations MonCash et NatCash attendent la documentation officielle, les accès marchand et la
            validation contractuelle. Aucun dépôt n&apos;est crédité sans notification signée et vérification auprès
            du prestataire.
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
        <h2 className="text-base font-semibold text-white">Frais applicables</h2>
        {fees.length === 0 ? (
          <p className="mt-3 text-sm text-white/45">Aucun tarif configuré par l&apos;administration.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fees.map((f) => (
              <div key={f.code} className="rounded-xl border border-white/[0.08] bg-black/30 px-4 py-3">
                <p className="text-xs font-medium text-white/60">{f.label}</p>
                <p className="mt-1 font-mono text-sm text-white">
                  {formatMoney(f.amountMinor, f.currency)} + {f.percentBps} bps
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
