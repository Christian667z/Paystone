import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} aria-hidden="true" />;
}

export function WalletSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2" aria-label="Chargement des portefeuilles" role="status">
      {[0, 1].map((i) => (
        <div key={i} className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-5 h-9 w-40" />
          <Skeleton className="mt-3 h-3 w-44" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Chargement des cartes">
      <Skeleton className="aspect-[1.586/1] w-full rounded-[22px]" />
      <Skeleton className="h-11 w-full rounded-full" />
    </div>
  );
}
