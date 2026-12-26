import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { TransactionsBrowser } from "@/components/transactions-browser";
import { getSessionUser } from "@/lib/auth";
import { loadPortfolio } from "@/lib/portfolio";
import { groupTransactionsByDay } from "@/lib/transactions";

export const metadata: Metadata = { title: "Transactions" };
export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const { cards, transactions, warning } = await loadPortfolio(user.id);
  const groups = groupTransactionsByDay(transactions);
  const cardOptions = cards.map((card) => ({ id: card.id, label: card.label, last4: card.last4 }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Historique</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-white">Transactions</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/45">
          Suivez chaque autorisation — acceptée, en attente ou refusée — avec le marchand, la carte utilisée
          et le motif de refus éventuel.
        </p>
      </div>

      {warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-flame/25 bg-flame/[0.06] px-4 py-3 text-sm leading-snug text-flame-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-flame" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      ) : null}

      <TransactionsBrowser groups={groups} cards={cardOptions} totalCount={transactions.length} />
    </div>
  );
}
