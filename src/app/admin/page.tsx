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
        <ShieldCheck className="h-10 w-10 text-gold" />
        <h1 className="text-2xl font-semibold text-ivory">Accès réservé</h1>
        <p className="text-sm text-ivory/50">
          Cet espace est réservé aux administrateurs. Tout accès est journalisé.
        </p>
        <Link href="/dashboard" className="text-sm font-medium text-gold-300 underline">
          Retour au tableau de bord
        </Link>
      </div>
    );
  }

  const data = await getAdminOverview();

  return (
    <div className="min-h-screen bg-night-deep text-ivory">
      <header className="border-b border-ivory/[0.07] bg-[#0d1927]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <PaystoneLogo href="/dashboard" />
          <div className="flex items-center gap-3">
            <Badge tone="active">Administration</Badge>
            <Link href="/dashboard" className="text-sm text-ivory/55 hover:text-ivory">
              Espace utilisateur
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-6 py-10">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Contrôle financier</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Administration PAYSTONE</h1>
          <p className="mt-2 text-sm text-ivory/45">
            Ledger immuable, taux de change, tarifs, dépôts et journal d&apos;audit.
          </p>
        </div>

        {/* Réconciliation */}
        <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Réconciliation comptable</h2>
            {data.reconciliation.ok ? (
              <Badge tone="active"><CircleCheck className="h-3 w-3" /> Équilibré</Badge>
            ) : (
              <Badge tone="muted"><CircleAlert className="h-3 w-3" /> Écarts détectés</Badge>
            )}
          </div>
          <p className="mt-2 text-sm text-ivory/50">
            {data.reconciliation.checkedTransactions} transactions vérifiées · {data.reconciliation.checkedWallets} comptes vérifiés
          </p>
          {data.reconciliation.mismatches.length > 0 ? (
            <ul className="mt-4 space-y-1 text-xs text-gold-300">
              {data.reconciliation.mismatches.map((m) => <li key={m}>• {m}</li>)}
            </ul>
          ) : null}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="text-base font-semibold">Taux de change HTG → USD</h2>
            <p className="mt-1 text-xs text-ivory/45">
              Actuel : {data.activeFxRate ? `${data.activeFxRate.rateMicro} micro · ${data.activeFxRate.source}` : "aucun taux configuré"}
            </p>
            <div className="mt-5"><FxRateForm currentRateMicro={data.activeFxRate?.rateMicro ?? null} /></div>
          </section>

          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="text-base font-semibold">Tarifs</h2>
            <p className="mt-1 text-xs text-ivory/45">Aucun prix n&apos;est fixé par défaut.</p>
            <div className="mt-5"><FeeForm /></div>
          </section>
        </div>

        <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
          <h2 className="text-base font-semibold">Comptes système</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-ivory/40">
                <tr><th className="pb-3">Code</th><th className="pb-3">Devise</th><th className="pb-3 text-right">Solde (unités minimales)</th></tr>
              </thead>
              <tbody className="divide-y divide-ivory/[0.06] text-ivory/75">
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

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="text-base font-semibold">Dossiers KYC ({data.kycCases.length})</h2>
            <p className="mt-1 text-xs text-ivory/45">Données chiffrées au repos ; aucune vérification automatisée.</p>
            {data.kycCases.length === 0 ? (
              <p className="mt-3 text-xs text-ivory/45">Aucun dossier soumis.</p>
            ) : (
              <ul className="mt-4 divide-y divide-ivory/[0.06] text-xs">
                {data.kycCases.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="font-mono text-ivory/75">{k.id.slice(0, 8)} · {k.user_id.slice(0, 8)}</span>
                    <span className="text-gold-300">{k.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="text-base font-semibold">Demandes d’assistance ({data.supportTickets.length})</h2>
            {data.supportTickets.length === 0 ? (
              <p className="mt-3 text-xs text-ivory/45">Aucune demande enregistrée.</p>
            ) : (
              <ul className="mt-4 divide-y divide-ivory/[0.06] text-xs">
                {data.supportTickets.map((t) => (
                  <li key={t.id} className="py-2.5">
                    <p className="font-medium text-ivory/80">{t.subject}</p>
                    <p className="mt-0.5 text-ivory/45">{t.email} · {t.status}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-gold/25 bg-gold/[0.04] p-6">
          <h2 className="text-base font-semibold">Conformité &amp; prérequis (état réel)</h2>
          <ul className="mt-4 divide-y divide-ivory/[0.08] text-xs">
            {data.compliance.map((c) => (
              <li key={c.item} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-ivory/80">{c.item}</span>
                <span className="text-gold-300">{c.status}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="text-base font-semibold">Comptes récents</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="uppercase tracking-wider text-ivory/40">
                  <tr><th className="pb-3">Compte</th><th className="pb-3">Rôle</th><th className="pb-3">MFA</th></tr>
                </thead>
                <tbody className="divide-y divide-ivory/[0.06] text-ivory/75">
                  {data.usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 truncate max-w-[180px]">{u.email}</td>
                      <td className="py-2.5">{u.role}</td>
                      <td className="py-2.5">{u.mfaEnabled ? "Actif" : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
            <h2 className="text-base font-semibold">File de tâches</h2>
            <p className="mt-1 text-xs text-ivory/45">Tâches persistantes avec retry à backoff exponentiel.</p>
            {data.jobs.length === 0 ? (
              <p className="mt-3 text-xs text-ivory/45">Aucune tâche en file.</p>
            ) : (
              <ul className="mt-4 divide-y divide-ivory/[0.06] text-xs">
                {data.jobs.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="font-mono text-ivory/75">{j.type}</span>
                    <span className="text-gold-300">{j.status} · {j.attempts} essai(s)</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
          <h2 className="text-base font-semibold">Journal d&apos;audit (50 derniers événements)</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="uppercase tracking-wider text-ivory/40">
                <tr><th className="pb-3">Date</th><th className="pb-3">Action</th><th className="pb-3">Acteur</th><th className="pb-3">Cible</th></tr>
              </thead>
              <tbody className="divide-y divide-ivory/[0.06] text-ivory/70">
                {data.audit.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 font-mono">{new Date(entry.createdAt).toLocaleString("fr-FR")}</td>
                    <td className="py-2.5 font-medium text-ivory">{entry.action}</td>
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
