import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CircleAlert, Receipt, ShieldCheck } from "lucide-react";
import { CardDetailPanel } from "@/components/cards/card-detail-panel";
import { CardStatusBadge } from "@/components/status-badge";
import { TransactionRow } from "@/components/transaction-row";
import { getSessionUser } from "@/lib/auth";
import { CARD_KINDS, kindLabel } from "@/lib/catalog";
import { formatDate, formatExpiry, formatMoney, pluralize } from "@/lib/format";
import { loadPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Détail de la carte" };
export const dynamic = "force-dynamic";

function InfoItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-ivory/35">{label}</dt>
      <dd className="mt-1.5 text-sm text-ivory/85">{children}</dd>
    </div>
  );
}

export default async function CardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const { id } = await params;
  const { mode, cardholder, cards, transactions, warning } = await loadPortfolio(user.id);

  const card = cards.find((item) => item.id === id);
  if (!card) notFound();

  const cardTransactions = transactions.filter((tx) => tx.cardId === card.id);
  const currency = card.currency;
  const monthlyPct =
    card.limitMonthly !== null && card.limitMonthly > 0
      ? Math.min(100, Math.round((card.spentMonth / card.limitMonthly) * 100))
      : null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/cartes"
          className="inline-flex items-center gap-1.5 rounded-full py-1 text-sm text-ivory/45 transition-colors hover:text-ivory"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Mes cartes
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ivory">{card.label}</h1>
          <CardStatusBadge status={card.status} used={card.used} kind={card.kind} />
        </div>
        <p className="mt-2 text-sm text-ivory/45">
          Carte virtuelle {kindLabel(card.kind).toLowerCase()} · •••• {card.last4} · créée le{" "}
          {formatDate(card.createdAt)}
        </p>
      </div>

      {warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-sm leading-snug text-gold-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      ) : null}

      {cardholder && cardholder.requirements.pastDue.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-sm leading-snug text-gold-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <div>
            Votre profil émetteur est incomplet : Stripe demande des informations complémentaires.{" "}
            <Link href="/dashboard/profil" className="font-medium underline underline-offset-4 hover:text-ivory">
              Voir le profil émetteur
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start xl:gap-8">
        {/* Carte + actions */}
        <div className="space-y-4">
          <CardDetailPanel card={card} mode={mode} mfaEnabled={user.mfaEnabled} />
          <p className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-ivory/35">
            <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-ivory/30" aria-hidden="true" />
            {mode === "demo"
              ? "Les coordonnées affichées sont simulées et stockées localement pour la démonstration."
              : "Le numéro complet et le CVC sont récupérés auprès de Stripe au moment de la révélation, puis jamais conservés par Paystone."}
          </p>
        </div>

        {/* Détails */}
        <div className="space-y-5">
          {/* Plafonds & dépenses */}
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold tracking-tight text-ivory">Plafonds & dépenses</h2>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ivory/35">Par paiement</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tracking-tight text-ivory tabular-nums">
                  {card.limitPerTx !== null ? formatMoney(card.limitPerTx, currency) : "Illimité"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ivory/35">Mensuel</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tracking-tight text-ivory tabular-nums">
                  {card.limitMonthly !== null ? formatMoney(card.limitMonthly, currency) : "Illimité"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ivory/35">
                  Dépensé ce mois-ci
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold tracking-tight text-gold-300 tabular-nums">
                  {formatMoney(card.spentMonth, currency)}
                </p>
              </div>
            </div>

            {card.limitMonthly !== null ? (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-ivory/45">
                    {monthlyPct ?? 0} % du plafond mensuel utilisé
                  </span>
                  <span className="font-mono text-ivory/55 tabular-nums">
                    Reste{" "}
                    {formatMoney(Math.max(0, card.limitMonthly - card.spentMonth), currency)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ivory/[0.08]">
                  <div
                    className="h-full rounded-full bg-gold transition-all duration-500"
                    style={{
                      width: `${Math.max(monthlyPct ?? 0, card.spentMonth > 0 ? 4 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs leading-relaxed text-ivory/35">
                {card.limitPerTx !== null
                  ? "Aucun plafond mensuel défini : seul le plafond par paiement s’applique."
                  : mode === "demo"
                    ? "Aucun plafond défini : les paiements sont acceptés sans limite dans ce mode."
                    : "Aucun plafond personnalisé : les limites par défaut de votre programme Stripe s’appliquent."}
              </p>
            )}
          </section>

          {/* Informations */}
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold tracking-tight text-ivory">Informations</h2>
            <dl className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <InfoItem label="Titulaire">{card.holderName}</InfoItem>
              <InfoItem label="Type de carte">
                {CARD_KINDS[card.kind].title}
                <span className="block text-xs text-ivory/40">
                  {card.kind === "single_use"
                    ? "S’annule après le premier paiement accepté"
                    : "Utilisable jusqu’à expiration ou annulation"}
                </span>
              </InfoItem>
              <InfoItem label="Numéro">
                <span className="font-mono tracking-[0.06em]">•••• •••• •••• {card.last4}</span>
              </InfoItem>
              <InfoItem label="Expiration">
                <span className="font-mono tabular-nums">{formatExpiry(card.expMonth, card.expYear)}</span>
              </InfoItem>
              <InfoItem label="Devise">{currency.toUpperCase()}</InfoItem>
              <InfoItem label="Statut">
                <CardStatusBadge status={card.status} used={card.used} kind={card.kind} />
              </InfoItem>
              <InfoItem label="Créée le">{formatDate(card.createdAt)}</InfoItem>
              <InfoItem label="Total dépensé">
                <span className="font-mono tabular-nums">{formatMoney(card.spentTotal, currency)}</span>
                <span className="block text-xs text-ivory/40">
                  {pluralize(card.transactionsCount, "transaction")} acceptée{card.transactionsCount > 1 ? "s" : ""} ou en attente
                </span>
              </InfoItem>
            </dl>
          </section>

          {/* Émetteur & recharge */}
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold tracking-tight text-ivory">Émetteur &amp; financement</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <InfoItem label="Émetteur actif">
                {mode === "demo" ? "Simulation locale PAYSTONE" : "Stripe Issuing"}
              </InfoItem>
              <InfoItem label="Recharge depuis le portefeuille">
                <span className="text-ivory/55">Non opérationnel</span>
                <span className="block text-xs text-ivory/40">
                  En attente d’un émetteur prenant en charge le financement par API (Freda Pay ou autre, sous validation).
                </span>
              </InfoItem>
            </dl>
            <p className="mt-4 text-xs text-ivory/40">
              Détails sur <Link href="/fournisseurs" className="text-gold-300 underline">la page Fournisseurs</Link>.
            </p>
          </section>

          {/* Historique */}
          <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-tight text-ivory">Historique de la carte</h2>
              <span className="rounded-full border border-ivory/10 px-2.5 py-1 text-[11px] text-ivory/45">
                {pluralize(cardTransactions.length, "transaction")}
              </span>
            </div>

            {cardTransactions.length === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-ivory/[0.1] px-4 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-ivory/[0.08] bg-ivory/[0.04] text-ivory/50">
                  <Receipt className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <p className="mt-4 text-sm font-medium text-ivory">Aucun paiement sur cette carte</p>
                <p className="mt-1.5 max-w-xs text-pretty text-[13px] leading-relaxed text-ivory/40">
                  {card.status === "canceled"
                    ? "Cette carte n’a enregistré aucune transaction avant son annulation."
                    : mode === "stripe_live"
                      ? "Les paiements effectués avec cette carte apparaîtront ici automatiquement."
                      : "Utilisez « Simuler un paiement » pour tester la carte et remplir cet historique."}
                </p>
              </div>
            ) : (
              <div className="mt-2 divide-y divide-ivory/[0.06]">
                {cardTransactions.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} showCard={false} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
