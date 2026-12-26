"use client";

import { useMemo, useState } from "react";
import { Download, FileText, Search } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { TransactionRow } from "@/components/transaction-row";
import { formatDateTime, formatMoney, pluralize } from "@/lib/format";
import { groupTransactionsByDay } from "@/lib/transactions";
import type { TransactionDTO, TransactionStatus } from "@/lib/types";

interface CardOption {
  id: string;
  label: string;
  last4: string;
}

const STATUS_LABELS: Record<TransactionStatus | "all", string> = {
  all: "Tous les statuts",
  captured: "Accepté",
  pending: "En attente",
  declined: "Refusé",
  refunded: "Remboursé",
};

export function TransactionCenter({
  transactions,
  cards,
}: {
  transactions: TransactionDTO[];
  cards: CardOption[];
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TransactionStatus | "all">("all");
  const [cardId, setCardId] = useState("all");
  const [refundsOnly, setRefundsOnly] = useState(false);
  const [selected, setSelected] = useState<TransactionDTO | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (cardId !== "all" && tx.cardId !== cardId) return false;
      if (status !== "all" && tx.status !== status) return false;
      if (refundsOnly && tx.status !== "refunded") return false;
      if (q) {
        const hay = `${tx.merchant} ${tx.cardLabel} ${tx.cardLast4} ${tx.category} ${tx.city ?? ""} ${tx.declineReason ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, status, cardId, refundsOnly]);

  const groups = groupTransactionsByDay(filtered);
  const totalAccepted = filtered
    .filter((tx) => tx.status === "captured" || tx.status === "pending")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const refundedCount = filtered.filter((tx) => tx.status === "refunded").length;

  const exportParams = new URLSearchParams();
  if (search.trim()) exportParams.set("q", search.trim());
  if (status !== "all") exportParams.set("status", status);
  if (cardId !== "all") exportParams.set("cardId", cardId);
  if (refundsOnly) exportParams.set("refunds", "1");

  return (
    <div className="space-y-6">
      {/* Barre de recherche, filtres et export */}
      <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-light" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un marchand, une carte, une catégorie…"
              aria-label="Rechercher une transaction"
              className="h-11 w-full rounded-xl border border-ivory/10 bg-ivory/[0.04] pl-10 pr-3.5 text-sm text-ivory placeholder:text-slate outline-none focus:border-gold/70"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TransactionStatus | "all")}
            aria-label="Filtrer par statut"
            className="h-11 rounded-xl border border-ivory/10 bg-night-deep px-3.5 text-sm text-ivory outline-none focus:border-gold/70"
          >
            {(Object.keys(STATUS_LABELS) as Array<TransactionStatus | "all">).map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          <select
            value={cardId}
            onChange={(e) => setCardId(e.target.value)}
            aria-label="Filtrer par carte"
            className="h-11 rounded-xl border border-ivory/10 bg-night-deep px-3.5 text-sm text-ivory outline-none focus:border-gold/70"
          >
            <option value="all">Toutes les cartes</option>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>{c.label} •••• {c.last4}</option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ivory/[0.06] pt-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-ivory/55">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={refundsOnly}
                onChange={(e) => setRefundsOnly(e.target.checked)}
                className="h-4 w-4 accent-gold"
              />
              Remboursements uniquement
            </label>
            <span>{pluralize(filtered.length, "résultat")}</span>
            <span>Acceptées : <strong className="font-mono text-ivory">{formatMoney(totalAccepted, filtered[0]?.currency || "EUR")}</strong></span>
            {refundedCount > 0 ? <span>{pluralize(refundedCount, "remboursement")}</span> : null}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/transactions/export?format=csv&${exportParams.toString()}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ivory/15 bg-ivory/[0.04] px-3.5 text-xs font-medium text-ivory/80 hover:border-gold/40 hover:text-gold-300"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <a
              href={`/api/transactions/export?format=pdf&${exportParams.toString()}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gold/35 bg-gold/[0.08] px-3.5 text-xs font-medium text-gold-300 hover:bg-gold/15"
            >
              <FileText className="h-3.5 w-3.5" /> PDF
            </a>
          </div>
        </div>
      </section>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ivory/15 bg-ivory/[0.02] px-6 py-16 text-center">
          <p className="text-sm font-medium text-ivory">Aucune transaction pour ces critères</p>
          <p className="mt-1 text-xs text-ivory/45">Ajustez votre recherche ou vos filtres.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.key} className="overflow-hidden rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025]">
              <div className="flex items-center justify-between gap-3 border-b border-ivory/[0.06] px-4 py-3 sm:px-6">
                <h2 className="text-sm font-medium text-ivory first-letter:uppercase">{group.label}</h2>
                <span className="text-xs text-ivory/35">{pluralize(group.items.length, "transaction")}</span>
              </div>
              <div className="divide-y divide-ivory/[0.06] px-4 sm:px-6">
                {group.items.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelected(tx)}
                    className="block w-full text-left transition-colors hover:bg-ivory/[0.025]"
                    aria-label={`Détails du paiement ${tx.merchant}`}
                  >
                    <TransactionRow tx={tx} />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(next) => { if (!next) setSelected(null); }}
        title="Détail du paiement"
        description="Informations complètes de l’opération enregistrée."
      >
        {selected ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-2xl border border-ivory/[0.08] bg-night-deep p-4">
              <p className="text-xs uppercase tracking-wider text-slate-light">{STATUS_LABELS[selected.status]}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ivory">
                {formatMoney(selected.amount, selected.currency)}
              </p>
              <p className="mt-1 text-ivory/70">{selected.merchant}</p>
              {selected.declineReason ? (
                <p className="mt-2 rounded-lg border border-gold/30 bg-gold/[0.08] px-3 py-2 text-xs text-gold-200">
                  Motif : {selected.declineReason}
                </p>
              ) : null}
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              {[
                ["Date", formatDateTime(selected.createdAt)],
                ["Carte", `${selected.cardLabel} •••• ${selected.cardLast4}`],
                ["Catégorie", selected.category],
                ["Lieu", [selected.city, selected.country].filter(Boolean).join(", ") || "—"],
                ["Statut", STATUS_LABELS[selected.status]],
                ["Identifiant", selected.id],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-slate-light">{label}</dt>
                  <dd className="mt-0.5 break-all font-medium text-ivory/85">{value}</dd>
                </div>
              ))}
            </dl>
            {selected.status === "declined" || selected.status === "captured" ? (
              <p className="rounded-xl border border-ivory/[0.08] bg-ivory/[0.03] px-3 py-2 text-xs text-ivory/55">
                Pour contester cette opération, citez son identifiant dans le centre d’assistance
                (voir la politique de remboursement).
              </p>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
