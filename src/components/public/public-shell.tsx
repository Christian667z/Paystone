import type { ReactNode } from "react";
import Link from "next/link";
import { PaystoneLogo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

const FOOTER_LINKS = [
  { href: "/tarifs", label: "Tarifs" },
  { href: "/cgu", label: "Conditions d'utilisation" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/remboursements", label: "Remboursements & contestations" },
  { href: "/fournisseurs", label: "Fournisseurs" },
  { href: "/statut", label: "Statut des services" },
  { href: "/assistance", label: "Assistance" },
];

export function PublicShell({ title, eyebrow, children }: { title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-night-deep text-ivory">
      <header className="sticky top-0 z-40 border-b border-ivory/[0.08] bg-night-deep/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
          <PaystoneLogo markClassName="h-7 sm:h-8" wordmarkClassName="text-[17px] sm:text-[19px]" />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation publique">
            <Link href="/tarifs" className="rounded-full px-3 py-2 text-sm text-ivory/60 hover:text-ivory">Tarifs</Link>
            <Link href="/statut" className="rounded-full px-3 py-2 text-sm text-gold-300 hover:text-gold-200">Statut</Link>
            <Link href="/assistance" className="rounded-full px-3 py-2 text-sm text-ivory/60 hover:text-ivory">Assistance</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/connexion" className={buttonVariants({ variant: "ghost", size: "sm" })}>Se connecter</Link>
            <Link href="/inscription" className={buttonVariants({ variant: "primary", size: "sm" })}>S’inscrire</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-20">
        {eyebrow ? <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">{eyebrow}</p> : null}
        <h1 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-4xl">{title}</h1>
        <div className="mt-10 space-y-8 text-sm leading-relaxed text-ivory/70">{children}</div>
      </main>

      <footer className="border-t border-ivory/[0.08] bg-night-deep py-10">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-ivory/45">
            {FOOTER_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-gold-300">{l.label}</Link>
            ))}
          </div>
          <p className="mt-5 text-xs text-ivory/35">
            © {new Date().getFullYear()} Paystone · Plateforme en cours de déploiement · Aucun fonds réel n’est traité sans validation des partenaires financiers.
          </p>
        </div>
      </footer>
    </div>
  );
}
