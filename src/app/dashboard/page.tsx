import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  CreditCard,
  Mail,
  MapPin,
  Receipt,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import { CardTile } from "@/components/cards/card-tile";
import { NewCardButton } from "@/components/cards/new-card-button";
import { SpendingChart } from "@/components/spending-chart";
import { CardholderStatusBadge } from "@/components/status-badge";
import { TransactionRow } from "@/components/transaction-row";
import { buttonVariants } from "@/components/ui/button";
import { VirtualCard } from "@/components/virtual-card";
import { getSessionUser } from "@/lib/auth";
import { COUNTRY_OPTIONS } from "@/lib/catalog";
import { CARD_CURRENCY, modeDescription } from "@/lib/config";
import { firstNameOf, formatMoney, pluralize, todayLong } from "@/lib/format";
import { loadPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Vue d’ensemble" };
export const dynamic = "force-dynamic";

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-white/45">{label}</p>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.035] text-white/55">
          <Icon className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 font-mono text-2xl font-semibold tracking-tight text-white tabular-nums">{value}</p>
      <p className="mt-1.5 text-xs text-white/35">{hint}</p>
    </div>
  );
}

function countryLabel(code: string): string {
  return COUNTRY_OPTIONS.find((country) => country.code === code)?.label ?? code;
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const { mode, cardholder, cards, transactions, warning } = await loadPortfolio(user.id);
  const currency = CARD_CURRENCY;
  const firstName = firstNameOf(user.name);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const monthTransactions = transactions.filter((tx) => new Date(tx.createdAt).getTime() >= monthStart);
  const acceptedMonth = monthTransactions.filter((tx) => tx.status === "captured" || tx.status === "pending");
  const declinedMonth = monthTransactions.filter((tx) => tx.status === "declined");
  const spentMonth = acceptedMonth.reduce((sum, tx) => sum + tx.amount, 0);

  const activeCards = cards.filter((card) => card.status === "active").length;
  const totalCards = cards.length;
  const recentTransactions = transactions.slice(0, 5);

  return (
    <div className="space-y-8">
      {/* En-tête */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">{todayLong()}</p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-white">
            Bonjour, {firstName}.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/45">{modeDescription(mode)}</p>
        </div>
        {cardholder && totalCards > 0 ? (
          <NewCardButton label="Nouvelle carte" className="shrink-0 self-start sm:self-auto" />
        ) : null}
      </div>

      {warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-flame/25 bg-flame/[0.06] px-4 py-3 text-sm leading-snug text-flame-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-flame" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      ) : null}

      {!cardholder ? (
        /* --------------------------- Premiers pas --------------------------- */
        <section className="relative overflow-hidden rounded-[2rem] border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-transparent p-6 sm:p-10">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-flame/[0.14] blur-[100px]"
            aria-hidden="true"
          />
          <div className="relative grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-flame/25 bg-flame/[0.08] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-flame-300">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Premiers pas
              </span>
              <h2 className="mt-5 text-balance text-2xl font-semibold tracking-[-0.03em] text-white sm:text-[34px] sm:leading-[1.1]">
                Bienvenue {firstName}, émettons votre première carte virtuelle.
              </h2>
              <p className="mt-3 max-w-lg text-pretty text-sm leading-relaxed text-white/50">
                Avant d’émettre une carte, Paystone doit créer votre profil émetteur — le « cardholder » de
                Stripe Issuing. Cela prend moins de deux minutes.
              </p>

              <ol className="mt-7 space-y-4">
                <li className="flex gap-3.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-flame font-mono text-xs font-bold text-black">
                    1
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">Créez votre profil émetteur</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-white/45">
                      Identité, adresse et téléphone du titulaire. En mode test, un exemple est prérempli.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3.5 opacity-55">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] font-mono text-xs font-bold text-white/70">
                    2
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">Émettez une carte</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-white/45">
                      Réutilisable ou à usage unique, avec vos plafonds par paiement et mensuels.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3.5 opacity-55">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] font-mono text-xs font-bold text-white/70">
                    3
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">Révélez, testez, maîtrisez</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-white/45">
                      Affichez le numéro 30 secondes, simulez un paiement, gelez ou annulez la carte.
                    </p>
                  </div>
                </li>
              </ol>

              <div className="mt-8">
                <Link href="/dashboard/profil" className={buttonVariants({ variant: "primary", size: "lg" })}>
                  Compléter mon profil
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[380px]">
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-flame/[0.2] blur-[80px]"
                aria-hidden="true"
              />
              <div className="relative -rotate-3 animate-floaty-slow">
                <VirtualCard
                  kind="reusable"
                  label="Ma première carte"
                  last4="4242"
                  expMonth={9}
                  expYear={2030}
                  holderName={user.name}
                  className="shadow-panel"
                />
              </div>
              <div className="relative mx-auto mt-[-14%] w-[58%] translate-x-[32%] rotate-[6deg] animate-floaty">
                <VirtualCard
                  kind="single_use"
                  last4="8817"
                  expMonth={4}
                  expYear={2029}
                  holderName={user.name}
                  className="shadow-panel"
                />
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Statistiques */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={Wallet}
              label="Dépenses ce mois-ci"
              value={formatMoney(spentMonth, currency)}
              hint={`${pluralize(acceptedMonth.length, "paiement")} accepté${acceptedMonth.length > 1 ? "s" : ""} ou en attente`}
            />
            <StatCard
              icon={CreditCard}
              label="Cartes actives"
              value={String(activeCards)}
              hint={
                totalCards === 0
                  ? "Aucune carte émise pour le moment"
                  : `${activeCards} sur ${pluralize(totalCards, "carte")}`
              }
            />
            <StatCard
              icon={Receipt}
              label="Paiements ce mois-ci"
              value={String(acceptedMonth.length)}
              hint="Autorisations acceptées ou en attente"
            />
            <StatCard
              icon={CircleAlert}
              label="Refusés ce mois-ci"
              value={String(declinedMonth.length)}
              hint="Plafond, carte gelée, carte annulée…"
            />
          </div>

          {/* Graphique + profil */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6 lg:col-span-2">
              <SpendingChart transactions={transactions} currency={currency} />
            </section>

            <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight text-white">Profil émetteur</h2>
                  <p className="mt-1 text-xs text-white/40">Titulaire enregistré pour l’émission</p>
                </div>
                <CardholderStatusBadge status={cardholder.status} />
              </div>

              <dl className="mt-5 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-white/35" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-white/35">Titulaire</dt>
                    <dd className="mt-0.5 truncate text-white/85">
                      {cardholder.firstName} {cardholder.lastName}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-white/35" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-white/35">E-mail</dt>
                    <dd className="mt-0.5 truncate text-white/85">{cardholder.email}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white/35" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-white/35">Adresse</dt>
                    <dd className="mt-0.5 text-[13px] leading-relaxed text-white/85">
                      {cardholder.address.line1}
                      {cardholder.address.line2 ? `, ${cardholder.address.line2}` : ""}
                      <br />
                      {cardholder.address.postalCode} {cardholder.address.city}
                      {cardholder.address.state ? `, ${cardholder.address.state}` : ""},{" "}
                      {countryLabel(cardholder.address.country)}
                    </dd>
                  </div>
                </div>
              </dl>

              {cardholder.requirements.pastDue.length > 0 ? (
                <div className="mt-4 rounded-xl border border-flame/25 bg-flame/[0.07] px-3.5 py-3 text-xs leading-relaxed text-flame-100">
                  Stripe demande des informations complémentaires pour finaliser votre profil. Consultez la
                  page « Profil émetteur ».
                </div>
              ) : null}

              <div className="mt-auto pt-5">
                <Link
                  href="/dashboard/profil"
                  className={buttonVariants({ variant: "outline", size: "sm", className: "w-full" })}
                >
                  Voir le profil émetteur
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>

          {/* Mes cartes */}
          <section>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-white">Mes cartes</h2>
                <p className="mt-1 text-sm text-white/40">
                  {totalCards === 0
                    ? "Aucune carte pour le moment."
                    : `${pluralize(totalCards, "carte")} · ${activeCards} active${activeCards > 1 ? "s" : ""}`}
                </p>
              </div>
              {totalCards > 0 ? (
                <Link
                  href="/dashboard/cartes"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-sm text-white/50 transition-colors hover:text-white"
                >
                  Tout voir
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            {totalCards === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.02] px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-white/60">
                  <CreditCard className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                  Émettez votre première carte virtuelle
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-white/45">
                  Réutilisable pour vos abonnements ou à usage unique pour un essai : vous choisissez le nom,
                  le type et les plafonds.
                </p>
                <NewCardButton label="Créer une carte" className="mt-5" />
              </div>
            ) : (
              <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {cards.slice(0, 3).map((card) => (
                  <CardTile key={card.id} card={card} />
                ))}
              </div>
            )}
          </section>

          {/* Dernières transactions */}
          <section>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-white">Dernières transactions</h2>
                <p className="mt-1 text-sm text-white/40">
                  {transactions.length === 0
                    ? "Aucun paiement enregistré."
                    : `${pluralize(transactions.length, "transaction")} au total`}
                </p>
              </div>
              {transactions.length > 0 ? (
                <Link
                  href="/dashboard/transactions"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-sm text-white/50 transition-colors hover:text-white"
                >
                  Tout voir
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            <div className="mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 sm:px-6">
              {recentTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-white/50">
                    <Receipt className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-sm font-medium text-white">Aucune transaction pour le moment</p>
                  <p className="mt-1.5 max-w-sm text-pretty text-[13px] leading-relaxed text-white/40">
                    {mode === "stripe_live"
                      ? "Les paiements effectués avec vos cartes apparaîtront ici automatiquement."
                      : "Ouvrez une carte puis utilisez « Simuler un paiement » pour voir l’historique se remplir."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {recentTransactions.map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} />
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
