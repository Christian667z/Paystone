import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { TransactionCenter } from "@/components/transactions/transaction-center";
import { getSessionUser } from "@/lib/auth";
import { loadPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Transactions" };
export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const { cards, transactions, warning } = await loadPortfolio(user.id);
  const cardOptions = cards.map((card) => ({ id: card.id, label: card.label, last4: card.last4 }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Historique</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">Transactions</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ivory/45">
          Suivez chaque autorisation — acceptée, en attente ou refusée — avec le marchand, la carte utilisée
          et le motif de refus éventuel.
        </p>
      </div>

      {warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-sm leading-snug text-gold-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      ) : null}

      <TransactionCenter transactions={transactions} cards={cardOptions} />
    </div>
  );
}
