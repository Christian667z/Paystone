import { dayKey, dayLabel } from "./format";
import type { TransactionDTO } from "./types";

export interface TransactionGroup {
  key: string;
  label: string;
  items: TransactionDTO[];
}

/** Regroupe des transactions (déjà triées de la plus récente à la plus ancienne) par jour. */
export function groupTransactionsByDay(transactions: TransactionDTO[]): TransactionGroup[] {
  const groups: TransactionGroup[] = [];
  const index = new Map<string, TransactionGroup>();

  for (const tx of transactions) {
    const key = dayKey(tx.createdAt);
    let group = index.get(key);
    if (!group) {
      group = { key, label: dayLabel(tx.createdAt), items: [] };
      index.set(key, group);
      groups.push(group);
    }
    group.items.push(tx);
  }

  return groups;
}
