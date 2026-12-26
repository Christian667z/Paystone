import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlert, CreditCard, Repeat, UserRound, Zap } from "lucide-react";
import { CardTile, EmptyPanel } from "@/components/cards/card-tile";
import { NewCardButton } from "@/components/cards/new-card-button";
import { Badge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { pluralize } from "@/lib/format";
import { loadPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Mes cartes" };
export const dynamic = "force-dynamic";

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ nouvelle?: string | string[] }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const params = await searchParams;
  const autoOpen = params.nouvelle === "1";
  const { cardholder, cards, warning } = await loadPortfolio(user.id);

  const activeCount = cards.filter((card) => card.status === "active").length;
  const frozenCount = cards.filter((card) => card.status === "inactive").length;
  const canceledCount = cards.filter((card) => card.status === "canceled").length;

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Cartes virtuelles</p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-white">Mes cartes</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/45">
            Émettez des cartes réutilisables ou à usage unique, fixez vos plafonds et pilotez-les en un clic.
          </p>
        </div>
        {cardholder && cards.length > 0 ? (
          <NewCardButton autoOpen={autoOpen} label="Nouvelle carte" className="shrink-0 self-start sm:self-auto" />
        ) : null}
      </div>

      {warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-flame/25 bg-flame/[0.06] px-4 py-3 text-sm leading-snug text-flame-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-flame" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      ) : null}

      {!cardholder ? (
        <EmptyPanel
          icon={UserRound}
          title="Créez d’abord votre profil émetteur"
          description="Pour émettre une carte virtuelle, Paystone a besoin de l’identité et de l’adresse du titulaire (le cardholder). Cela prend moins de deux minutes."
        >
          <Link href="/dashboard/profil" className={buttonVariants({ variant: "primary", size: "md" })}>
            Compléter mon profil
          </Link>
        </EmptyPanel>
      ) : cards.length === 0 ? (
        <EmptyPanel
          icon={CreditCard}
          title="Émettez votre première carte virtuelle"
          description="Choisissez un nom, un type — réutilisable ou usage unique — et, si vous le souhaitez, un plafond par paiement ou mensuel."
        >
          <NewCardButton autoOpen={autoOpen} label="Créer une carte" />
        </EmptyPanel>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{pluralize(cards.length, "carte")}</Badge>
            <Badge tone="active">{activeCount} active{activeCount > 1 ? "s" : ""}</Badge>
            {frozenCount > 0 ? <Badge tone="neutral">{frozenCount} gelée{frozenCount > 1 ? "s" : ""}</Badge> : null}
            {canceledCount > 0 ? (
              <Badge tone="muted">{canceledCount} annulée{canceledCount > 1 ? "s" : ""}</Badge>
            ) : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <CardTile key={card.id} card={card} />
            ))}
          </div>

          <div className="grid gap-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:grid-cols-2 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-flame/25 bg-flame/10 text-flame">
                <Zap className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-white">Carte à usage unique</p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/45">
                  Elle s’annule automatiquement après le premier paiement accepté. Idéale pour les essais et
                  les marchands que vous ne connaissez pas encore.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-white/70">
                <Repeat className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-white">Carte réutilisable</p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/45">
                  Elle reste active jusqu’à son expiration ou son annulation : parfaite pour les abonnements
                  et les marchands de confiance.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
