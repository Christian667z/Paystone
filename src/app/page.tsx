import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  CircleX,
  CreditCard,
  Eye,
  Play,
  Receipt,
  Repeat,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Zap,
} from "lucide-react";
import { PaystoneLogo, PaystoneMark } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { VirtualCard } from "@/components/virtual-card";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#comment-ca-marche", label: "Comment ça marche" },
  { href: "#securite", label: "Sécurité" },
  { href: "#faq", label: "FAQ" },
];

const FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: "Paystone est-il gratuit ?",
    answer:
      "Paystone est une application de démonstration : en mode démo, tout est gratuit et simulé localement. En mode Stripe, seuls les tarifs de Stripe Issuing s’appliquent (émission de cartes, autorisations, etc.).",
  },
  {
    question: "Les paiements sont-ils réels ?",
    answer:
      "Cela dépend du mode de fonctionnement. Sans clé Stripe, l’application tourne en mode démo : les cartes et les paiements sont fictifs. Avec une clé sk_test_, les cartes sont émises par Stripe en mode test et aucun mouvement réel n’a lieu. Avec une clé sk_live_, les cartes sont réelles et les paiements effectués avec elles sont débités.",
  },
  {
    question: "Qu’est-ce qu’un profil émetteur (cardholder) ?",
    answer:
      "Avant d’émettre une carte, Stripe Issuing demande l’identité et l’adresse du titulaire. Vous les renseignez une seule fois dans « Profil émetteur » ; Paystone crée alors le cardholder correspondant chez Stripe. En mode test, un bouton permet de préremplir un exemple.",
  },
  {
    question: "Quelle différence entre une carte réutilisable et une carte à usage unique ?",
    answer:
      "La carte réutilisable reste active jusqu’à son expiration ou son annulation : parfaite pour les abonnements et les marchands de confiance. La carte à usage unique s’annule automatiquement après le premier paiement accepté, idéale pour les essais et les sites que vous ne connaissez pas encore.",
  },
  {
    question: "Puis-je utiliser une carte à usage unique pour un abonnement ?",
    answer:
      "Non : elle est annulée après le premier paiement accepté, les prélèvements suivants seraient donc refusés. Pour un abonnement, créez plutôt une carte réutilisable avec un plafond mensuel adapté.",
  },
  {
    question: "Que se passe-t-il si je gèle ma carte ?",
    answer:
      "Une carte gelée reste visible dans votre tableau de bord, mais tous les paiements sont refusés. Vous pouvez la réactiver à tout moment. L’annulation, en revanche, est définitive : le numéro ne peut plus être utilisé ni révélé.",
  },
  {
    question: "Où sont stockées mes données ?",
    answer:
      "Dans une base SQLite locale (data/paystone.db) : comptes, sessions, métadonnées des cartes et — en mode démo uniquement — coordonnées fictives et transactions simulées. En mode Stripe, le numéro complet et le CVC ne sont jamais enregistrés : ils sont demandés à Stripe au moment de la révélation puis oubliés.",
  },
  {
    question: "Comment passer en production ?",
    answer:
      "Copiez .env.example vers .env.local, renseignez STRIPE_SECRET_KEY avec une clé live (sk_live_…) et choisissez une devise adaptée à votre programme Stripe via NEXT_PUBLIC_CARD_CURRENCY, puis redémarrez l’application. Assurez-vous au préalable que votre compte Stripe Issuing est activé et vérifié.",
  },
];

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.08] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-300",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Tile({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: typeof Zap;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-3xl border border-ivory/[0.08] bg-gradient-to-b from-ivory/[0.045] to-ivory/[0.015] p-6 transition-colors duration-300 hover:border-ivory/[0.16] sm:p-7",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -right-20 -top-20 h-44 w-44 rounded-full bg-gold/15 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
        aria-hidden="true"
      />
      <div className="relative flex h-full flex-col">
        <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl border border-gold/25 bg-gold/10 text-gold">
          <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
        </div>
        <h3 className="text-lg font-semibold tracking-tight text-ivory">{title}</h3>
        <div className="mt-2.5 text-sm leading-relaxed text-ivory/50">{children}</div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="relative min-h-screen overflow-x-clip bg-night-deep">
      {/* ================================ NAV ================================ */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-ivory/[0.06] bg-night-deep/65 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
          <PaystoneLogo markClassName="h-7 sm:h-8" wordmarkClassName="text-[17px] sm:text-[19px]" />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation principale">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-3.5 py-2 text-sm text-ivory/60 transition-colors hover:bg-ivory/[0.05] hover:text-ivory"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/connexion"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "px-2.5 sm:px-4" })}
            >
              Se connecter
            </Link>
            <Link
              href="/inscription"
              className={buttonVariants({ variant: "primary", size: "sm", className: "px-3 sm:px-4" })}
            >
              <span className="sm:hidden">S’inscrire</span>
              <span className="hidden sm:inline">Créer un compte</span>
              <ArrowUpRight className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ================================ HERO ================================ */}
        <section className="relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-40">
          <div
            className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_15%,black,transparent)]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-48 right-[-12%] h-[620px] w-[620px] rounded-full bg-gold/[0.17] blur-[150px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute left-[-15%] top-1/3 h-[420px] w-[420px] rounded-full bg-gold/[0.06] blur-[130px]"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid items-center gap-16 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10">
              {/* Texte */}
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-ivory/10 bg-ivory/[0.04] py-1.5 pl-2 pr-3.5 text-xs text-ivory/65">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold/15">
                    <Sparkles className="h-3 w-3 text-gold" aria-hidden="true" />
                  </span>
                  Émission de cartes virtuelles · Propulsé par Stripe Issuing
                </div>

                <h1 className="mt-6 text-balance text-[42px] font-semibold leading-[1.02] tracking-[-0.04em] text-ivory sm:text-6xl lg:text-[66px]">
                  Une carte virtuelle pour{" "}
                  <span className="text-gradient-gold">chaque paiement.</span>
                </h1>

                <p className="mt-6 max-w-xl text-pretty text-[17px] leading-relaxed text-ivory/55">
                  Réutilisable pour vos abonnements, à usage unique pour les marchands que vous ne connaissez
                  pas encore. Vous fixez les plafonds, vous gelez ou annulez en un clic — sans jamais exposer
                  votre vraie carte.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link href="/inscription" className={buttonVariants({ variant: "primary", size: "lg" })}>
                    Créer mon compte
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <a href="#fonctionnalites" className={buttonVariants({ variant: "outline", size: "lg" })}>
                    Découvrir les fonctionnalités
                  </a>
                </div>

                <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5 text-[13px] text-ivory/45">
                  {["Aucune carte physique requise", "Mode démo intégré", "Prêt pour Stripe Issuing"].map(
                    (item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-gold" strokeWidth={2.5} aria-hidden="true" />
                        {item}
                      </li>
                    ),
                  )}
                </ul>
              </div>

              {/* Visuel */}
              <div className="relative mx-auto w-full max-w-[540px]">
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/[0.22] blur-[110px]"
                  aria-hidden="true"
                />
                <div className="relative pb-20 pr-2 sm:pb-16 sm:pr-6">
                  <div className="relative z-10 w-[86%] -rotate-[5deg] animate-floaty-slow">
                    <VirtualCard
                      kind="reusable"
                      label="Achats en ligne"
                      last4="4242"
                      expMonth={9}
                      expYear={2030}
                      holderName="Camille Martin"
                      className="shadow-panel"
                    />
                  </div>
                  <div className="absolute bottom-0 right-0 z-20 w-[55%] rotate-[6deg] animate-floaty">
                    <VirtualCard
                      kind="single_use"
                      label="Essai gratuit"
                      last4="8817"
                      expMonth={4}
                      expYear={2029}
                      holderName="Camille Martin"
                      className="shadow-panel"
                    />
                  </div>

                  {/* Notification de paiement */}
                  <div className="absolute right-0 top-2 z-30 flex items-center gap-3 rounded-2xl border border-ivory/10 bg-[#0d1927]/90 px-4 py-3 shadow-panel backdrop-blur-md sm:-right-2 sm:top-8">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15">
                      <CircleCheck className="h-[18px] w-[18px] text-gold" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[13px] font-medium leading-tight text-ivory">Paiement accepté</p>
                      <p className="mt-0.5 text-xs leading-tight text-ivory/45">Netflix · 13,49 €</p>
                    </div>
                  </div>

                  {/* Plafond mensuel */}
                  <div className="absolute bottom-10 left-0 z-30 hidden w-[210px] rounded-2xl border border-ivory/10 bg-[#0d1927]/90 px-4 py-3.5 shadow-panel backdrop-blur-md sm:block">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-ivory/50">Plafond mensuel</span>
                      <SlidersHorizontal className="h-3.5 w-3.5 text-ivory/35" aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 font-mono text-sm font-medium text-ivory tabular-nums">
                      312 € <span className="text-ivory/35">/ 500 €</span>
                    </p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-ivory/10">
                      <div className="h-full w-[62%] rounded-full bg-gold" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bandeau de réassurance */}
            <div className="mt-16 grid gap-6 border-y border-ivory/[0.07] py-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {[
                {
                  icon: CreditCard,
                  title: "Deux types de cartes",
                  text: "Réutilisables ou à usage unique",
                },
                {
                  icon: SlidersHorizontal,
                  title: "Plafonds sur mesure",
                  text: "Par paiement et par mois",
                },
                {
                  icon: Snowflake,
                  title: "Gel instantané",
                  text: "Gelez ou réactivez en un clic",
                },
                {
                  icon: ShieldCheck,
                  title: "Sécurité Stripe",
                  text: "Numéros révélés à la demande",
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ivory/[0.08] bg-ivory/[0.04] text-gold">
                    <item.icon className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ivory">{item.title}</p>
                    <p className="mt-0.5 text-[13px] text-ivory/45">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================ FONCTIONNALITÉS ============================ */}
        <section id="fonctionnalites" className="relative scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <Eyebrow>Fonctionnalités</Eyebrow>
              <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-5xl">
                Tout ce qu’il faut pour payer sereinement.
              </h2>
              <p className="mt-4 text-pretty text-[16px] leading-relaxed text-ivory/50">
                Paystone réunit l’essentiel de l’émission de cartes virtuelles dans une interface claire :
                émission, plafonds, gel, révélation et suivi des paiements.
              </p>
            </div>

            <div className="mt-12 grid gap-4 lg:grid-cols-3">
              {/* A — Usage unique (2 colonnes) */}
              <div className="group relative overflow-hidden rounded-3xl border border-ivory/[0.08] bg-gradient-to-b from-ivory/[0.045] to-ivory/[0.015] p-6 transition-colors duration-300 hover:border-ivory/[0.16] sm:p-8 lg:col-span-2">
                <div
                  className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-gold/15 blur-3xl"
                  aria-hidden="true"
                />
                <div className="relative flex flex-col gap-8 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl border border-gold/25 bg-gold/10 text-gold">
                      <Zap className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                    </div>
                    <h3 className="text-xl font-semibold tracking-tight text-ivory sm:text-2xl">
                      Une carte jetable pour chaque essai.
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-ivory/50">
                      Créez une carte à usage unique : elle s’annule automatiquement après le premier paiement
                      accepté. Parfaite pour tester un service ou payer un marchand que vous ne connaissez pas
                      encore.
                    </p>
                    <ul className="mt-5 space-y-2 text-sm text-ivory/60">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-gold" strokeWidth={2.5} aria-hidden="true" />
                        Annulation automatique après le 1<sup>er</sup> paiement
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-gold" strokeWidth={2.5} aria-hidden="true" />
                        Plafonds par paiement et mensuel cumulables
                      </li>
                    </ul>
                  </div>
                  <div className="relative mx-auto h-[170px] w-full max-w-[250px] shrink-0 sm:h-[190px]">
                    <div className="absolute left-0 top-1 w-[72%] -rotate-[7deg]">
                      <VirtualCard kind="single_use" label="Essai" last4="8817" expMonth={4} expYear={2029} holderName="Camille Martin" />
                    </div>
                    <div className="absolute bottom-0 right-0 w-[72%] rotate-[5deg]">
                      <VirtualCard
                        kind="single_use"
                        status="canceled"
                        used
                        last4="8817"
                        expMonth={4}
                        expYear={2029}
                        holderName="Camille Martin"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* B — Réutilisable */}
              <Tile icon={Repeat} title="Réutilisable à volonté">
                Pour vos abonnements et vos marchands de confiance : une seule carte, valable jusqu’à son
                expiration ou son annulation.
              </Tile>

              {/* C — Plafonds */}
              <Tile icon={SlidersHorizontal} title="Plafonds au centime près">
                Définissez un plafond par paiement, un plafond mensuel, ou les deux. Modifiez-les à tout
                moment depuis la fiche de la carte.
              </Tile>

              {/* D — Gel */}
              <Tile icon={Snowflake} title="Gel et révocation immédiats">
                Un doute ? Gelez votre carte pour bloquer les paiements, réactivez-la plus tard, ou annulez-la
                définitivement en un clic.
              </Tile>

              {/* E — Révélation */}
              <Tile icon={Eye} title="Numéro révélé à la demande">
                Le numéro complet et le CVC s’affichent quelques secondes, à votre demande. En mode Stripe,
                Paystone ne les stocke jamais.
              </Tile>

              {/* F — Suivi (2 colonnes) */}
              <div className="group relative overflow-hidden rounded-3xl border border-ivory/[0.08] bg-gradient-to-b from-ivory/[0.045] to-ivory/[0.015] p-6 transition-colors duration-300 hover:border-ivory/[0.16] sm:p-8 lg:col-span-2">
                <div
                  className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gold/10 blur-3xl"
                  aria-hidden="true"
                />
                <div className="relative">
                  <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl border border-gold/25 bg-gold/10 text-gold">
                    <Receipt className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight text-ivory sm:text-2xl">
                    Chaque paiement, en temps réel.
                  </h3>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-ivory/50">
                    Suivez les autorisations acceptées, en attente ou refusées, avec le marchand, la carte
                    utilisée et le motif de refus.
                  </p>
                  <div className="mt-6 space-y-2">
                    <div className="flex items-center gap-3 rounded-2xl border border-ivory/[0.07] bg-night-deep/40 px-4 py-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/15 text-gold">
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ivory">Netflix</p>
                        <p className="truncate text-xs text-ivory/40">Achats en ligne · •••• 4242 · Amsterdam</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm text-ivory tabular-nums">−13,49 €</p>
                        <p className="mt-0.5 text-[11px] text-gold-300">Accepté</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 rounded-2xl border border-ivory/[0.07] bg-night-deep/40 px-4 py-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ivory/[0.06] text-ivory/60">
                        <CircleX className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ivory">Boutique inconnue</p>
                        <p className="truncate text-xs text-ivory/40">Essai gratuit · •••• 8817</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm text-ivory/35 line-through decoration-gold/70 tabular-nums">
                          79,00 €
                        </p>
                        <p className="mt-0.5 text-[11px] text-gold-300">Plafond dépassé</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* G — Sécurité Stripe */}
              <Tile icon={ShieldCheck} title="Sécurité de niveau bancaire">
                <p>
                  Émission, autorisations et données sensibles reposent sur l’infrastructure certifiée de
                  Stripe Issuing.
                </p>
                <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-ivory/10 bg-ivory/[0.04] px-3 py-1.5 text-xs text-ivory/65">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                  Stripe Issuing
                </div>
              </Tile>
            </div>
          </div>
        </section>

        {/* =========================== COMMENT ÇA MARCHE =========================== */}
        <section id="comment-ca-marche" className="relative scroll-mt-24 border-t border-ivory/[0.06] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Eyebrow>Comment ça marche</Eyebrow>
              <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-5xl">
                Votre première carte en trois étapes.
              </h2>
              <p className="mt-4 text-pretty text-[16px] leading-relaxed text-ivory/50">
                Pas d’installation, pas de carte physique. Tout se passe dans votre navigateur.
              </p>
            </div>

            <div className="relative mt-14 grid gap-4 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Créez votre espace",
                  text: "Inscrivez-vous en quelques secondes avec votre adresse e-mail. Aucune carte bancaire n’est demandée.",
                  icon: Sparkles,
                },
                {
                  step: "02",
                  title: "Complétez votre profil émetteur",
                  text: "Renseignez l’identité et l’adresse du titulaire. En mode test, un exemple est prérempli pour aller plus vite.",
                  icon: ShieldCheck,
                },
                {
                  step: "03",
                  title: "Émettez et payez",
                  text: "Choisissez un nom, un type de carte et vos plafonds. Révélez le numéro au moment de payer, puis gelez ou annulez.",
                  icon: CreditCard,
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="relative overflow-hidden rounded-3xl border border-ivory/[0.08] bg-[#0d1927] p-7 sm:p-8"
                >
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-xs font-semibold tracking-[0.25em] text-gold">
                      ÉTAPE {item.step}
                    </span>
                    <item.icon className="h-5 w-5 text-ivory/20" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight text-ivory">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ivory/50">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================ SÉCURITÉ ================================ */}
        <section id="securite" className="relative scroll-mt-24 py-10 sm:py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="relative grid overflow-hidden rounded-[2rem] border border-ivory/10 bg-[#0d1927] sm:rounded-[2.5rem] lg:grid-cols-2">
              <div
                className="pointer-events-none absolute -bottom-40 -left-32 h-[480px] w-[480px] rounded-full bg-gold/[0.14] blur-[130px]"
                aria-hidden="true"
              />
              <div className="relative flex flex-col justify-center p-8 sm:p-12 lg:p-14">
                <Eyebrow>Sécurité</Eyebrow>
                <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-4xl lg:text-[44px] lg:leading-[1.05]">
                  Vos cartes, vos règles. Vos données sous clé.
                </h2>
                <p className="mt-4 text-pretty text-[15px] leading-relaxed text-ivory/50">
                  Paystone applique les bonnes pratiques de sécurité dès la conception, pour que vos
                  coordonnées bancaires restent strictement sous votre contrôle.
                </p>
                <ul className="mt-8 space-y-4">
                  {[
                    "Numéro complet et CVC jamais stockés en base en mode Stripe : ils sont demandés à Stripe au moment de la révélation.",
                    "Révélation à la demande, masquée automatiquement après 30 secondes.",
                    "Sessions httpOnly et mots de passe hachés avec scrypt.",
                    "Gel, réactivation et annulation propagés immédiatement à Stripe Issuing.",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-ivory/65">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/15">
                        <Check className="h-3 w-3 text-gold" strokeWidth={3} aria-hidden="true" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative flex min-h-[380px] items-center justify-center overflow-hidden border-t border-ivory/[0.06] p-8 sm:min-h-[460px] sm:p-12 lg:border-l lg:border-t-0">
                <div className="absolute inset-0 bg-dots opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden="true" />
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/[0.18] blur-[90px]"
                  aria-hidden="true"
                />
                <div className="relative w-full max-w-[360px] -rotate-3 animate-floaty-slow">
                  <VirtualCard
                    kind="reusable"
                    status="inactive"
                    label="Abonnements"
                    last4="4242"
                    expMonth={9}
                    expYear={2030}
                    holderName="Camille Martin"
                    className="shadow-panel"
                  />
                </div>
                <div className="absolute bottom-8 right-6 z-10 flex items-center gap-2.5 rounded-2xl border border-ivory/10 bg-[#0d1927]/90 px-4 py-3 shadow-panel backdrop-blur-md sm:right-10">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ivory/[0.06]">
                    <Snowflake className="h-4 w-4 text-ivory/80" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium leading-tight text-ivory">Carte gelée</p>
                    <p className="mt-0.5 text-xs leading-tight text-ivory/45">Paiements bloqués</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================== FAQ ================================== */}
        <section id="faq" className="relative scroll-mt-24 border-t border-ivory/[0.06] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <div>
                <Eyebrow>FAQ</Eyebrow>
                <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-4xl lg:text-5xl">
                  Questions fréquentes.
                </h2>
                <p className="mt-4 max-w-sm text-pretty text-[15px] leading-relaxed text-ivory/50">
                  Tout ce qu’il faut savoir avant d’émettre votre première carte virtuelle. Le README du
                  projet détaille la configuration Stripe et les modes de fonctionnement.
                </p>
              </div>
              <div className="space-y-3">
                {FAQ_ITEMS.map((item) => (
                  <details
                    key={item.question}
                    className="group rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] transition-colors open:border-ivory/[0.14] open:bg-ivory/[0.04]"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 text-left text-[15px] font-medium text-ivory sm:px-6">
                      {item.question}
                      <ChevronDown
                        className="faq-chevron h-4 w-4 shrink-0 text-ivory/40 transition-transform duration-200"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="px-5 pb-5 text-sm leading-relaxed text-ivory/55 sm:px-6">{item.answer}</div>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================================== CTA ================================== */}
        <section className="relative pb-20 pt-4 sm:pb-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="relative overflow-hidden rounded-[2rem] bg-gold px-6 py-14 text-center text-night-deep sm:rounded-[2.5rem] sm:px-12 sm:py-20">
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_90%_at_50%_0%,rgba(245, 242, 234,0.28)_0%,transparent_60%)]"
                aria-hidden="true"
              />
              <div className="absolute inset-0 bg-dots opacity-[0.12]" aria-hidden="true" />
              <PaystoneMark className="pointer-events-none absolute -bottom-10 -right-8 h-56 w-auto rotate-12 opacity-[0.12]" />
              <div className="relative mx-auto max-w-2xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-night-deep/60">
                  Prêt à commencer ?
                </p>
                <h2 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.035em] text-night-deep sm:text-5xl">
                  Reprenez le contrôle de vos paiements en ligne.
                </h2>
                <p className="mx-auto mt-4 max-w-lg text-pretty text-[15px] leading-relaxed text-night-deep/70">
                  Mode démo immédiat, ou branchez votre clé Stripe Issuing pour émettre de vraies cartes
                  virtuelles.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/inscription"
                    className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-night-deep px-7 text-[15px] font-medium text-ivory transition-colors hover:bg-night-deep/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-night-deep focus-visible:ring-offset-2 focus-visible:ring-offset-gold"
                  >
                    Créer mon compte gratuitement
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/connexion"
                    className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-night-deep/25 px-6 text-[15px] font-medium text-night-deep transition-colors hover:bg-night-deep/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-night-deep focus-visible:ring-offset-2 focus-visible:ring-offset-gold"
                  >
                    Se connecter
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================================ FOOTER ================================ */}
      <footer className="border-t border-ivory/[0.07]">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
            <div>
              <PaystoneLogo />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-ivory/45">
                Des cartes virtuelles simples, sûres et sous votre contrôle. Réutilisables ou à usage unique,
                avec des plafonds sur mesure.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory/35">Produit</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ivory/55">
                <li>
                  <a href="#fonctionnalites" className="transition-colors hover:text-ivory">
                    Fonctionnalités
                  </a>
                </li>
                <li>
                  <a href="#comment-ca-marche" className="transition-colors hover:text-ivory">
                    Comment ça marche
                  </a>
                </li>
                <li>
                  <a href="#securite" className="transition-colors hover:text-ivory">
                    Sécurité
                  </a>
                </li>
                <li>
                  <a href="#faq" className="transition-colors hover:text-ivory">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory/35">Compte</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ivory/55">
                <li>
                  <Link href="/inscription" className="transition-colors hover:text-ivory">
                    Créer un compte
                  </Link>
                </li>
                <li>
                  <Link href="/connexion" className="transition-colors hover:text-ivory">
                    Se connecter
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="transition-colors hover:text-ivory">
                    Mon tableau de bord
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory/35">Confiance</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ivory/55">
                <li><Link href="/tarifs" className="transition-colors hover:text-gold-300">Tarifs transparents</Link></li>
                <li><Link href="/statut" className="transition-colors hover:text-gold-300">Statut des services</Link></li>
                <li><Link href="/fournisseurs" className="transition-colors hover:text-gold-300">Émetteurs &amp; fournisseurs</Link></li>
                <li><Link href="/cgu" className="transition-colors hover:text-gold-300">Conditions d’utilisation</Link></li>
                <li><Link href="/confidentialite" className="transition-colors hover:text-gold-300">Confidentialité</Link></li>
                <li><Link href="/remboursements" className="transition-colors hover:text-gold-300">Remboursements</Link></li>
                <li><Link href="/assistance" className="transition-colors hover:text-gold-300">Centre d’assistance</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-12 flex flex-col gap-3 border-t border-ivory/[0.07] pt-6 text-xs text-ivory/35 sm:flex-row sm:items-center sm:justify-between">
            <p>© {year} Paystone. Tous droits réservés.</p>
            <p>Plateforme en cours de déploiement · Aucun fonds réel traité sans validation partenaire</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
