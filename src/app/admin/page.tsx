import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlert, CircleCheck, ShieldCheck } from "lucide-react";
import { FeeForm, FxRateForm } from "@/components/admin/admin-controls";
import { PaystoneLogo } from "@/components/logo";
import { Badge } from "@/components/status-badge";
import { getSessionUser } from "@/lib/auth";
import { getAdminOverview } from "@/modules/admin/service";

export const metadata: Metadata = { title: "Administration" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  if (user.role !== "admin") {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-5 px-6 text-center">
        <PaystoneLogo />
        <ShieldCheck className="h-10 w-10 text-flame" />
        <h1 className="text-2xl font-semibold text-white">Accès réservé</h1>
        <p className="text-sm text-white/50">
          Cet espace est réservé aux administrateurs. Tout accès est journalisé.
        </p>
        <Link href="/dashboard" className="text-sm font-medium text-flame-300 underline">
          Retour au tableau de bord
        </Link>
      </div>
    );
  }

  const data = getAdminOverview();

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-white/[0.07] bg-[#050505]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <PaystoneLogo href="/dashboard" />
          <div className="flex items-center gap-3">
            <Badge tone="active">Administration</Badge>
            <Link href="/dashboard" className="text-sm text-white/55 hover:text-white">
              Espace utilisateur
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-6 py-10">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Contrôle financier</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Administration PAYSTONE</h1>
          <p className="mt-2 text-sm text-white/45">
            Ledger immuable, taux de change, tarifs, dépôts et journal d&apos;audit.
          </p>
        </div>

        {/* Réconciliation */}
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Réconciliation comptable</h2>
            {data.reconciliation.ok ? (
              <Badge tone="active"><CircleCheck className="h-3 w-3" /> Équilibré</Badge>
            ) : (
              <Badge tone="muted"><CircleAlert className="h-3 w-3" /> Écarts détectés</Badge>
            )}
          </div>
          <p className="mt-2 text-sm text-white/50">
            {data.reconciliation.checkedTransactions} transactions vérifiées · {data.reconciliation.checkedWallets} comptes vérifiés
          </p>
          {data.reconciliation.mismatches.length > 0 ? (
            <ul className="mt-4 space-y-1 text-xs text-flame-300">
              {data.reconciliation.mismatches.map((m) => <li key={m}>• {m}</li>)}
            </ul>
          ) : null}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
            <h2 className="text-base font-semibold">Taux de change HTG → USD</h2>
            <p className="mt-1 text-xs text-white/45">
              Actuel : {data.activeFxRate ? `${data.activeFxRate.rateMicro} micro · ${data.activeFxRate.source}` : "aucun taux configuré"}
            </p>
            <div className="mt-5"><FxRateForm currentRateMicro={data.activeFxRate?.rateMicro ?? null} /></div>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
            <h2 className="text-base font-semibold">Tarifs</h2>
            <p className="mt-1 text-xs text-white/45">Aucun prix n&apos;est fixé par défaut.</p>
            <div className="mt-5"><FeeForm /></div>
          </section>
        </div>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
          <h2 className="text-base font-semibold">Comptes système</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-white/40">
                <tr><th className="pb-3">Code</th><th className="pb-3">Devise</th><th className="pb-3 text-right">Solde (unités minimales)</th></tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-white/75">
                {data.wallets.map((w) => (
                  <tr key={w.code}>
                    <td className="py-2.5 font-mono text-xs">{w.code}</td>
                    <td className="py-2.5">{w.currency}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{w.available_balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
          <h2 className="text-base font-semibold">Journal d&apos;audit (50 derniers événements)</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="uppercase tracking-wider text-white/40">
                <tr><th className="pb-3">Date</th><th className="pb-3">Action</th><th className="pb-3">Acteur</th><th className="pb-3">Cible</th></tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-white/70">
                {data.audit.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 font-mono">{new Date(entry.createdAt).toLocaleString("fr-FR")}</td>
                    <td className="py-2.5 font-medium text-white">{entry.action}</td>
                    <td className="py-2.5 font-mono">{entry.actor_user_id?.slice(0, 8) ?? "—"}</td>
                    <td className="py-2.5 font-mono">{entry.target_id?.slice(0, 12) ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
