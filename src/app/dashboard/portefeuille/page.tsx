import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowDownToLine, CircleAlert, CreditCard, RefreshCw, Wallet } from "lucide-react";
import { AnimatedBalance } from "@/components/wallet/animated-balance";
import { DepositForm } from "@/components/wallet/deposit-form";
import { FxConverter } from "@/components/wallet/fx-converter";
import { Badge } from "@/components/status-badge";
import { getSessionUser } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { listWalletEntries } from "@/modules/ledger/ledger";
import { listDepositRequests } from "@/modules/payments/service";
import { listFeeConfigs } from "@/modules/pricing/pricing";
import { getUserWallets } from "@/modules/wallet/wallet";

export const metadata: Metadata = { title: "Portefeuille" };
export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const wallets = await getUserWallets(user.id);
  const [rate, fees, deposits, perWallet] = await Promise.all([
    getActiveFxRate(),
    listFeeConfigs(),
    listDepositRequests(user.id),
    Promise.all(wallets.map((w) => listWalletEntries(w.id, 20).then((rows) => rows.map((e) => ({ ...e, walletCurrency: w.currency }))))),
  ]);
  const entries = perWallet.flat()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 30);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Portefeuille</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">Soldes, dépôts et recharges</h1>
        <p className="mt-2 text-sm text-ivory/45">
          Chaque mouvement est enregistré par une écriture comptable à double entrée, immuable et réconciliable.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {wallets.map((w) => (
          <section key={w.id} className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-ivory/55">
                <Wallet className="h-4 w-4 text-gold" />
                Portefeuille {w.currency}
              </div>
              <Badge tone="active">{w.status}</Badge>
            </div>
            <p className="mt-4 font-mono text-3xl font-semibold tracking-tight text-ivory tabular-nums">
              <AnimatedBalance amountMinor={w.availableBalance} currency={w.currency} />
            </p>
            <p className="mt-1.5 text-xs text-ivory/40">
              Fonds réservés : {formatMoney(w.reservedBalance, w.currency)}
            </p>
            <p className="mt-3 font-mono text-[10px] text-slate-light">{w.id}</p>
          </section>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ivory">
            <ArrowDownToLine className="h-4 w-4 text-gold" /> Dépôt en gourdes (HTG)
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ivory/45">
            Le serveur crée une demande, vérifie la notification signée puis confirme auprès du prestataire avant de
            créditer le portefeuille. Aucun crédit sur simple capture d’écran.
          </p>
          <div className="mt-5"><DepositForm /></div>
          {deposits.length > 0 ? (
            <div className="mt-6 border-t border-ivory/[0.06] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ivory/45">Vos demandes de dépôt</h3>
              <ul className="mt-3 divide-y divide-ivory/[0.06] text-xs">
                {deposits.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-ivory/75">{d.provider.toUpperCase()} · {formatMoney(d.amountMinor, "HTG")}</span>
                    <span className="text-slate-light">{d.status} · {formatDateTime(d.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-5 flex items-start gap-2 rounded-xl border border-gold/25 bg-gold/[0.06] px-3 py-2.5 text-xs leading-relaxed text-gold-100">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            MonCash et NatCash ne sont pas encore opérationnels : documentation officielle, accès marchand, secret de
            signature et validation contractuelle requis. Aucun fonds réel n’est accepté ni crédité.
          </p>
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ivory">
              <RefreshCw className="h-4 w-4 text-gold" /> Conversion HTG → USD
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ivory/45">
              Taux actuel : {rate ? `${rate.rateMicro} micro (${rate.source}, marge ${rate.marginBps} bps)` : "non configuré par l'administration"}.
              Le montant exact reçu est figé avant confirmation.
            </p>
            <div className="mt-5"><FxConverter /></div>
          </section>

          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ivory">
              <CreditCard className="h-4 w-4 text-gold" /> Recharges de cartes
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-ivory/55">
              La recharge directe d’une carte depuis le portefeuille USD sera activée dès qu’un émetteur prenant en
              charge le financement par API sera validé. Aucune recharge fictive n’est enregistrée.
            </p>
            <span className="mt-4 inline-flex rounded-full border border-ivory/15 bg-ivory/[0.04] px-3 py-1 text-xs text-ivory/60">
              Non opérationnel — dépend de l’émetteur
            </span>
          </section>
        </div>
      </div>

      <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
        <h2 className="text-base font-semibold text-ivory">Écritures du ledger</h2>
        {entries.length === 0 ? (
          <p className="mt-3 text-sm text-ivory/45">Aucune écriture comptable pour le moment.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="uppercase tracking-wider text-slate-light">
                <tr><th className="pb-3">Date</th><th className="pb-3">Type</th><th className="pb-3">Sens</th><th className="pb-3">Montant</th><th className="pb-3 text-right">Solde après</th></tr>
              </thead>
              <tbody className="divide-y divide-ivory/[0.06] text-ivory/75">
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 font-mono">{formatDateTime(e.createdAt)}</td>
                    <td className="py-2.5">{e.type}</td>
                    <td className="py-2.5 font-medium text-gold-300">{e.direction}</td>
                    <td className="py-2.5 font-mono tabular-nums">{formatMoney(e.amountMinor, e.walletCurrency)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatMoney(e.balanceAfter, e.walletCurrency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
        <h2 className="text-base font-semibold text-ivory">Frais applicables</h2>
        {fees.length === 0 ? (
          <p className="mt-3 text-sm text-ivory/45">Aucun tarif configuré par l’administration.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fees.map((f) => (
              <div key={f.code} className="rounded-xl border border-ivory/[0.08] bg-night-deep px-4 py-3">
                <p className="text-xs font-medium text-ivory/60">{f.label}</p>
                <p className="mt-1 font-mono text-sm text-ivory">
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
