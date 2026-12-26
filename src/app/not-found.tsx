import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PaystoneLogo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-night-deep px-6 text-center">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_35%,rgba(217, 193, 142,0.16)_0%,transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative">
        <PaystoneLogo className="mb-10 justify-center" />
        <p className="font-mono text-sm font-medium tracking-[0.3em] text-gold">ERREUR 404</p>
        <h1 className="mt-4 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
          Cette page n&apos;existe pas (ou plus).
        </h1>
        <p className="mx-auto mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-ivory/50">
          Le lien que vous avez suivi est peut-être erroné. Revenez à l&apos;accueil pour retrouver vos cartes
          et vos transactions.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className={buttonVariants({ variant: "primary", size: "md" })}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Retour à l&apos;accueil
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "md" })}>
            Mon tableau de bord
          </Link>
        </div>
      </div>
    </div>
  );
}
