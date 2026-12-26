"use client";

import { useState } from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { TransactionRow } from "@/components/transaction-row";
import { buttonVariants } from "@/components/ui/button";
import { pluralize } from "@/lib/format";
import type { TransactionGroup } from "@/lib/transactions";
import { cn } from "@/lib/utils";

interface CardOption {
  id: string;
  label: string;
  last4: string;
}

const chipBase =
  "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60";

export function TransactionsBrowser({
  groups,
  cards,
  totalCount,
}: {
  groups: TransactionGroup[];
  cards: CardOption[];
  totalCount: number;
}) {
  const [filter, setFilter] = useState<string>("all");

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: filter === "all" ? group.items : group.items.filter((tx) => tx.cardId === filter),
    }))
    .filter((group) => group.items.length > 0);

  if (totalCount === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.02] px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-white/60">
          <Receipt className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-lg font-semibold tracking-tight text-white">Aucune transaction pour le moment</h2>
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-white/45">
          Vos paiements — acceptés, en attente ou refusés — apparaîtront ici dès qu’une de vos cartes sera
          utilisée.
        </p>
        <Link href="/dashboard/cartes" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-6" })}>
          Gérer mes cartes
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filtres par carte */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer par carte">
        <button
          type="button"
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
          className={cn(
            chipBase,
            filter === "all"
              ? "border-flame/60 bg-flame/10 text-flame-200"
              : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white",
          )}
        >
          Toutes les cartes
          <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] leading-none", filter === "all" ? "bg-flame/20 text-flame-100" : "bg-white/[0.07] text-white/45")}>
            {totalCount}
          </span>
        </button>
        {cards.map((card) => {
          const selected = filter === card.id;
          const count = groups.reduce(
            (sum, group) => sum + group.items.filter((tx) => tx.cardId === card.id).length,
            0,
          );
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setFilter(card.id)}
              aria-pressed={selected}
              className={cn(
                chipBase,
                selected
                  ? "border-flame/60 bg-flame/10 text-flame-200"
                  : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white",
              )}
            >
              <span className="max-w-[150px] truncate">{card.label}</span>
              <span className="font-mono text-[10px] opacity-60">•••• {card.last4}</span>
              <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] leading-none", selected ? "bg-flame/20 text-flame-100" : "bg-white/[0.07] text-white/45")}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {visibleGroups.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] px-6 py-12 text-center">
          <p className="text-sm text-white/50">Aucune transaction pour cette carte.</p>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="mt-3 text-sm font-medium text-flame-300 transition-colors hover:text-flame-200"
          >
            Voir toutes les transactions
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleGroups.map((group) => (
            <section
              key={group.key}
              className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-6">
                <h2 className="text-sm font-medium text-white first-letter:uppercase">{group.label}</h2>
                <span className="text-xs text-white/35">{pluralize(group.items.length, "transaction")}</span>
              </div>
              <div className="divide-y divide-white/[0.06] px-4 sm:px-6">
                {group.items.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} showCard={filter === "all"} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
