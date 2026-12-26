import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CardStatusBadge } from "@/components/status-badge";
import { VirtualCard } from "@/components/virtual-card";
import { kindLabel } from "@/lib/catalog";
import { formatMoney, pluralize } from "@/lib/format";
import type { CardWithStats } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Tuile de carte utilisée dans les grilles (vue d’ensemble et page « Mes cartes »). */
export function CardTile({ card, className }: { card: CardWithStats; className?: string }) {
  const monthlyPct =
    card.limitMonthly !== null && card.limitMonthly > 0
      ? Math.min(100, Math.round((card.spentMonth / card.limitMonthly) * 100))
      : null;

  return (
    <Link
      href={`/dashboard/cartes/${card.id}`}
      className={cn(
        "group flex flex-col rounded-3xl border border-white/[0.08] bg-white/[0.025] p-4 transition-all duration-300 hover:border-white/[0.16] hover:bg-white/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60",
        className,
      )}
    >
      <VirtualCard
        kind={card.kind}
        status={card.status}
        used={card.used}
        label={card.label}
        last4={card.last4}
        expMonth={card.expMonth}
        expYear={card.expYear}
        holderName={card.holderName}
        brand={card.brand}
        className="transition-transform duration-500 group-hover:-translate-y-1"
      />

      <div className="mt-4 flex items-start justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium text-white">{card.label}</p>
          <p className="mt-0.5 text-xs text-white/40">
            {kindLabel(card.kind)} · •••• {card.last4}
          </p>
        </div>
        <CardStatusBadge status={card.status} used={card.used} kind={card.kind} />
      </div>

      <div className="mt-4 space-y-2 px-0.5">
        {card.limitMonthly !== null ? (
          <>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-white/40">Dépensé ce mois-ci</span>
              <span className="font-mono text-white/75 tabular-nums">
                {formatMoney(card.spentMonth, card.currency)}
                <span className="text-white/30"> / {formatMoney(card.limitMonthly, card.currency)}</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-flame transition-all duration-500"
                style={{ width: `${Math.max(monthlyPct ?? 0, card.spentMonth > 0 ? 4 : 0)}%` }}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-white/40">Dépensé ce mois-ci</span>
            <span className="font-mono text-white/75 tabular-nums">
              {formatMoney(card.spentMonth, card.currency)}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] px-0.5 pt-3.5 text-xs text-white/40">
        <span className="truncate">{pluralize(card.transactionsCount, "transaction")}</span>
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-white/60 transition-colors group-hover:text-flame-300">
          Gérer
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/** Petite tuile pour les états vides (profil manquant). */
export function EmptyPanel({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof ArrowUpRight;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.02] px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-white/60">
        <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h2 className="mt-5 text-lg font-semibold tracking-tight text-white">{title}</h2>
      <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-white/45">{description}</p>
      {children ? <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div> : null}
    </div>
  );
}
