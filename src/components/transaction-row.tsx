import {
  Car,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Music,
  Plane,
  Receipt,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Utensils,
} from "lucide-react";
import { resolveCategory, type CategoryKey } from "@/lib/catalog";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { TransactionDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<CategoryKey, typeof Repeat> = {
  subscriptions: Repeat,
  restaurants: Utensils,
  shopping: ShoppingBag,
  groceries: ShoppingCart,
  travel: Plane,
  transport: Car,
  digital: Smartphone,
  music: Music,
  gaming: Gamepad2,
  health: HeartPulse,
  fitness: Dumbbell,
  education: GraduationCap,
  clothing: Shirt,
  home: Home,
  gifts: Gift,
  general: Receipt,
};

export function CategoryIcon({
  category,
  className,
}: {
  category?: string | null;
  className?: string;
}) {
  const { key } = resolveCategory(category);
  const Icon = CATEGORY_ICONS[key] ?? Receipt;
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-white/75",
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}

export function TransactionRow({
  tx,
  showCard = true,
}: {
  tx: TransactionDTO;
  showCard?: boolean;
}) {
  const declined = tx.status === "declined";
  const pending = tx.status === "pending";
  const refunded = tx.status === "refunded";
  const amount = formatMoney(tx.amount, tx.currency);
  const sign = declined || refunded ? "" : "−";

  const meta = [formatDateTime(tx.createdAt)];
  if (showCard) meta.push(`${tx.cardLabel} •••• ${tx.cardLast4}`);
  if (tx.city) meta.push(tx.city);

  return (
    <div className="flex items-center gap-3.5 py-3.5 sm:gap-4">
      <CategoryIcon category={tx.category} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-white">{tx.merchant}</p>
          {pending ? (
            <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-medium leading-none text-white/60">
              En attente
            </span>
          ) : null}
          {refunded ? (
            <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-medium leading-none text-white/60">
              Remboursé
            </span>
          ) : null}
          {declined ? (
            <span className="shrink-0 rounded-full border border-flame/30 bg-flame/10 px-2 py-0.5 text-[10px] font-medium leading-none text-flame-200">
              Refusé
            </span>
          ) : null}
        </div>
        <p className="mt-1 truncate text-xs text-white/40">{meta.join(" · ")}</p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "font-mono text-sm font-medium tabular-nums",
            declined
              ? "text-white/35 line-through decoration-flame/70"
              : refunded || pending
                ? "text-white/55"
                : "text-white",
          )}
        >
          {sign}
          {amount}
        </p>
        {declined ? (
          <p className="mt-1 max-w-[160px] truncate text-[11px] leading-none text-flame-400" title={tx.declineReason ?? undefined}>
            {tx.declineReason ?? "Paiement refusé"}
          </p>
        ) : null}
        {refunded ? <p className="mt-1 text-[11px] leading-none text-white/40">Remboursé</p> : null}
      </div>
    </div>
  );
}
