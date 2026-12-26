import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** État vide illustré (trait or champagne), cohérent avec l'identité PAYSTONE. */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-ivory/[0.14] bg-ivory/[0.02] px-6 py-16 text-center",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px gold-hairline opacity-60" aria-hidden="true" />
      <svg viewBox="0 0 96 96" className="h-16 w-16 text-gold/70" fill="none" aria-hidden="true">
        <rect x="10" y="24" width="76" height="48" rx="12" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="30" cy="48" r="9" stroke="currentColor" strokeWidth="1.5" />
        <path d="M48 42h26M48 52h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
        <path d="M60 16l6-6M76 18l3-8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      </svg>
      <h3 className="mt-5 text-base font-semibold text-ivory">{title}</h3>
      <p className="mt-1.5 max-w-md text-pretty text-sm leading-relaxed text-ivory/45">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
