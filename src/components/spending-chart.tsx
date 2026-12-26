import { formatMoney } from "@/lib/format";
import type { TransactionDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DayBucket {
  key: string;
  weekday: string;
  dayNumber: string;
  total: number;
  isToday: boolean;
}

function buildBuckets(transactions: TransactionDTO[]): DayBucket[] {
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const weekdayFormatter = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });

  const buckets: DayBucket[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    buckets.push({
      key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
      weekday: weekdayFormatter.format(date).replace(".", ""),
      dayNumber: String(date.getDate()),
      total: 0,
      isToday: offset === 0,
    });
  }

  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  const endExclusive = startOfToday + 24 * 60 * 60 * 1000;

  for (const tx of transactions) {
    if (tx.status !== "captured" && tx.status !== "pending") continue;
    if (tx.amount <= 0) continue;
    const date = new Date(tx.createdAt);
    const time = date.getTime();
    if (time < startOfToday - 6 * 24 * 60 * 60 * 1000 || time >= endExclusive) continue;
    const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    const bucket = byKey.get(key);
    if (bucket) bucket.total += tx.amount;
  }

  return buckets;
}

/** Histogramme des dépenses des 7 derniers jours (composant serveur, sans dépendance). */
export function SpendingChart({
  transactions,
  currency,
}: {
  transactions: TransactionDTO[];
  currency: string;
}) {
  const buckets = buildBuckets(transactions);
  const total = buckets.reduce((sum, bucket) => sum + bucket.total, 0);
  const max = Math.max(...buckets.map((bucket) => bucket.total), 0);
  const activeDays = buckets.filter((bucket) => bucket.total > 0).length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ivory">Dépenses des 7 derniers jours</h2>
          <p className="mt-1 text-xs text-ivory/40">
            {activeDays === 0
              ? "Aucune dépense enregistrée sur la période."
              : `${activeDays} jour${activeDays > 1 ? "s" : ""} avec au moins un paiement accepté.`}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-xl font-semibold tracking-tight text-ivory tabular-nums">
            {formatMoney(total, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-ivory/40">Total sur 7 jours</p>
        </div>
      </div>

      <div className="relative mt-6 flex-1">
        <div className="flex h-44 items-end gap-2 sm:gap-3">
          {buckets.map((bucket) => {
            const heightPx = max > 0 && bucket.total > 0 ? Math.max(6, Math.round((bucket.total / max) * 132)) : 3;
            return (
              <div key={bucket.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                <div className="flex w-full flex-1 items-end justify-center" title={`${bucket.weekday} ${bucket.dayNumber} · ${formatMoney(bucket.total, currency)}`}>
                  <div
                    className={cn(
                      "w-full max-w-[38px] rounded-t-[7px] transition-all duration-500",
                      bucket.isToday
                        ? "bg-gradient-to-t from-gold to-[#ff8a4c] shadow-[0_0_24px_-4px_rgba(217, 193, 142,0.55)]"
                        : bucket.total > 0
                          ? "bg-ivory/[0.18]"
                          : "bg-ivory/[0.07]",
                    )}
                    style={{ height: `${heightPx}px` }}
                  />
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <span
                    className={cn(
                      "text-[11px] font-medium capitalize leading-none",
                      bucket.isToday ? "text-ivory" : "text-ivory/40",
                    )}
                  >
                    {bucket.weekday}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] leading-none tabular-nums",
                      bucket.isToday ? "text-gold-300" : "text-ivory/30",
                    )}
                  >
                    {bucket.dayNumber}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
