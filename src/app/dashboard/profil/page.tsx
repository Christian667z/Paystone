import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  CircleAlert,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { CardholderForm } from "@/components/profile/cardholder-form";
import { CardholderStatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { COUNTRY_OPTIONS } from "@/lib/catalog";
import { CARD_CURRENCY, modeDescription, modeLabel, type AppMode } from "@/lib/config";
import { formatDate, initials } from "@/lib/format";
import { loadPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Profil émetteur" };
export const dynamic = "force-dynamic";

const MODE_POINTS: Record<AppMode, string[]> = {
  demo: [
    "Cartes et coordonnées simulées localement (numéros valides Luhn)",
    "Paiements fictifs via le simulateur intégré",
    "Aucune donnée n’est envoyée à Stripe",
  ],
  stripe_test: [
    "Cartes émises par Stripe Issuing en mode test (sandbox)",
    "Simulation via les helpers de test Stripe, sans débit réel",
    "Numéro et CVC récupérés auprès de Stripe à la demande",
  ],
  stripe_live: [
    "Cartes réelles émises par Stripe Issuing",
    "Paiements réellement débités sur le compte de votre programme",
    "Simulation de paiement désactivée",
  ],
};

function countryLabel(code: string): string {
  return COUNTRY_OPTIONS.find((country) => country.code === code)?.label ?? code;
}

function ProfileItem({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof UserRound;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.035] text-white/45">
        <Icon className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/35">{label}</dt>
        <dd className="mt-0.5 text-sm leading-relaxed text-white/85">{children}</dd>
      </div>
    </div>
  );
}

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const { mode, cardholder, warning } = await loadPortfolio(user.id);
  const currency = CARD_CURRENCY;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Compte</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-white">Profil émetteur</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/45">
          Le cardholder — le titulaire — est l’entité pour laquelle Stripe Issuing émet des cartes.
          Renseignez-le une seule fois pour pouvoir émettre vos cartes virtuelles.
        </p>
      </div>

      {warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-flame/25 bg-flame/[0.06] px-4 py-3 text-sm leading-snug text-flame-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-flame" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {/* Formulaire ou récapitulatif */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-7">
          {!cardholder ? (
            <CardholderForm userEmail={user.email} currency={currency} mode={mode} />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-white">Profil émetteur</h2>
                  <p className="mt-1 text-sm text-white/45">
                    Créé le {formatDate(cardholder.createdAt)} · Identifiant{" "}
                    <span className="font-mono text-xs text-white/55">{cardholder.id}</span>
                  </p>
                </div>
                <CardholderStatusBadge status={cardholder.status} />
              </div>

              {cardholder.requirements.pastDue.length > 0 ? (
                <div className="rounded-2xl border border-flame/25 bg-flame/[0.07] p-4">
                  <div className="flex items-start gap-2.5 text-sm leading-snug text-flame-100">
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-flame" aria-hidden="true" />
                    <div>
                      <p className="font-medium">Informations complémentaires demandées par Stripe</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-flame-100/80">
                        Votre profil émetteur doit être complété avant de pouvoir émettre de nouvelles cartes.
                        Utilisez le dashboard Stripe pour fournir les justificatifs demandés, puis rechargez
                        cette page.
                      </p>
                      <ul className="mt-2.5 flex flex-wrap gap-1.5">
                        {cardholder.requirements.pastDue.map((requirement) => (
                          <li
                            key={requirement}
                            className="rounded-md border border-flame/25 bg-black/30 px-2 py-1 font-mono text-[11px] text-flame-100"
                          >
                            {requirement}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : null}

              {cardholder.requirements.disabledReason ? (
                <div className="rounded-2xl border border-flame/25 bg-flame/[0.07] px-4 py-3 text-sm leading-relaxed text-flame-100">
                  Émission restreinte par Stripe :{" "}
                  <span className="font-mono text-xs">{cardholder.requirements.disabledReason}</span>
                </div>
              ) : null}

              <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <ProfileItem icon={UserRound} label="Nom complet">
                  {cardholder.firstName} {cardholder.lastName}
                </ProfileItem>
                <ProfileItem icon={Calendar} label="Date de naissance">
                  {String(cardholder.dob.day).padStart(2, "0")}/{String(cardholder.dob.month).padStart(2, "0")}/
                  {cardholder.dob.year}
                </ProfileItem>
                <ProfileItem icon={Mail} label="E-mail">
                  <span className="break-all">{cardholder.email}</span>
                </ProfileItem>
                <ProfileItem icon={Phone} label="Téléphone">
                  {cardholder.phone}
                </ProfileItem>
                <div className="sm:col-span-2">
                  <ProfileItem icon={MapPin} label="Adresse">
                    {cardholder.address.line1}
                    {cardholder.address.line2 ? (
                      <>
                        <br />
                        {cardholder.address.line2}
                      </>
                    ) : null}
                    <br />
                    {cardholder.address.postalCode} {cardholder.address.city}
                    {cardholder.address.state ? `, ${cardholder.address.state}` : ""},{" "}
                    {countryLabel(cardholder.address.country)}
                  </ProfileItem>
                </div>
              </dl>

              <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-black/25 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] leading-relaxed text-white/45">
                  {cardholder.status === "active"
                    ? "Votre profil émetteur est actif : vous pouvez émettre autant de cartes virtuelles que nécessaire."
                    : "Votre profil émetteur doit être actif pour émettre une carte. Rechargez la page après vérification par Stripe."}
                </p>
                {cardholder.status === "active" ? (
                  <Link
                    href="/dashboard/cartes?nouvelle=1"
                    className={buttonVariants({ variant: "primary", size: "md", className: "shrink-0" })}
                  >
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    Émettre une carte
                  </Link>
                ) : null}
              </div>

              <p className="text-xs leading-relaxed text-white/35">
                {mode === "demo"
                  ? "Profil simulé stocké localement. Aucune vérification d’identité réelle n’est effectuée en mode démo."
                  : "Les informations du cardholder ne sont pas modifiables depuis Paystone. En cas de changement (adresse, téléphone…), mettez-les à jour depuis votre dashboard Stripe."}
              </p>
            </div>
          )}
        </section>

        {/* Colonne latérale */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold tracking-tight text-white">Mon compte</h2>
            <div className="mt-4 flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-flame text-sm font-bold text-black">
                {initials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{user.name}</p>
                <p className="truncate text-xs text-white/40">{user.email}</p>
              </div>
            </div>
            <dl className="mt-5 space-y-3 border-t border-white/[0.07] pt-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-white/40">Membre depuis</dt>
                <dd className="text-white/75">{formatDate(user.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-white/40">Devise des cartes</dt>
                <dd className="font-mono text-white/75">{currency.toUpperCase()}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-white/40">Profil émetteur</dt>
                <dd>
                  {cardholder ? (
                    <CardholderStatusBadge status={cardholder.status} />
                  ) : (
                    <span className="text-xs text-white/45">Non créé</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span
                className={
                  mode === "stripe_live"
                    ? "h-2 w-2 rounded-full bg-flame animate-pulse-soft"
                    : mode === "stripe_test"
                      ? "h-2 w-2 rounded-full bg-white"
                      : "h-2 w-2 rounded-full bg-white/40"
                }
                aria-hidden="true"
              />
              <h2 className="text-[15px] font-semibold tracking-tight text-white">{modeLabel(mode)}</h2>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-white/45">{modeDescription(mode)}</p>
            <ul className="mt-4 space-y-2.5 border-t border-white/[0.07] pt-4">
              {MODE_POINTS[mode].map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[13px] leading-snug text-white/60">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-flame" strokeWidth={2.5} aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-start gap-2.5 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-white/35">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Le mode est déterminé par la variable d’environnement <code className="font-mono text-white/50">STRIPE_SECRET_KEY</code>.
                Redémarrez le serveur après modification du fichier <code className="font-mono text-white/50">.env.local</code>.
              </span>
            </div>
          </section>

          {cardholder && cardholder.status === "active" ? (
            <Link
              href="/dashboard/cartes"
              className={buttonVariants({
                variant: "outline",
                size: "md",
                className: "w-full",
              })}
            >
              Gérer mes cartes
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
