import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { PaystoneLogo } from "@/components/logo";
import { VirtualCard } from "@/components/virtual-card";

const COPY = {
  login: {
    pill: "Espace personnel",
    headline: "Bon retour parmi nous.",
    text: "Retrouvez vos cartes, vos plafonds et l’historique de vos paiements en un coup d’œil.",
    bullets: [
      "Vos cartes restent synchronisées avec Stripe",
      "Révélez un numéro en un clic, masqué après 30 secondes",
      "Gelez ou annulez une carte instantanément",
    ],
  },
  register: {
    pill: "Nouveau sur Paystone ?",
    headline: "Votre première carte virtuelle vous attend.",
    text: "Créez votre espace en quelques secondes. Aucune carte bancaire n’est demandée.",
    bullets: [
      "Mode démo immédiat, sans configuration",
      "Plafonds par paiement et mensuels",
      "Cartes réutilisables ou à usage unique",
    ],
  },
} as const;

export function AuthShell({
  variant,
  children,
}: {
  variant: "login" | "register";
  children: React.ReactNode;
}) {
  const copy = COPY[variant];
  const year = new Date().getFullYear();

  return (
    <div className="relative min-h-screen bg-night-deep lg:grid lg:grid-cols-[1.02fr_0.98fr]">
      {/* Colonne formulaire */}
      <div className="relative flex min-h-screen flex-col px-6 py-7 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between gap-4">
          <PaystoneLogo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-ivory/50 transition-colors hover:bg-ivory/[0.05] hover:text-ivory"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Retour à l’accueil</span>
            <span className="sm:hidden">Accueil</span>
          </Link>
        </div>

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>

        <p className="text-xs text-ivory/30">© {year} Paystone · Propulsé par Stripe Issuing</p>
      </div>

      {/* Colonne visuelle */}
      <aside className="relative hidden overflow-hidden border-l border-ivory/[0.07] bg-[#0d1927] lg:flex lg:flex-col lg:justify-between lg:gap-10 lg:p-14 xl:p-16">
        <div
          className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_80%_70%_at_60%_35%,#142438,transparent)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-32 -top-32 h-[520px] w-[520px] rounded-full bg-gold/[0.18] blur-[130px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-40 -left-24 h-[380px] w-[380px] rounded-full bg-gold/[0.08] blur-[120px]"
          aria-hidden="true"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.08] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-300">
            {copy.pill}
          </span>
          <h2 className="mt-6 max-w-md text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-ivory xl:text-[44px]">
            {copy.headline}
          </h2>
          <p className="mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-ivory/50">{copy.text}</p>
        </div>

        <div className="relative mx-auto w-full max-w-[460px] py-4">
          <div className="relative pb-16 pr-10">
            <div className="w-[86%] -rotate-[5deg] animate-floaty-slow">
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
            <div className="absolute bottom-0 right-0 w-[54%] rotate-[6deg] animate-floaty">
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
          </div>
        </div>

        <ul className="relative space-y-3.5">
          {copy.bullets.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm leading-snug text-ivory/65">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/15">
                <Check className="h-3 w-3 text-gold" strokeWidth={3} aria-hidden="true" />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
