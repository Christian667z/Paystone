import Link from "next/link";
import { cn } from "@/lib/utils";

/** Symbole de marque Paystone : flamme noire sur carré orange. */
export function PaystoneMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#fe5101" />
      <path
        d="M33.2 9c1.6 8.2 12.6 12.8 12.6 24.2C45.8 41.6 40 47.5 32.4 47.5c-7.7 0-13.4-5.6-13.4-13 0-5.2 2.7-9 5.5-12 .2 3.9 1.7 6.5 4.1 8.1C28.2 21 29.5 14.6 33.2 9Z"
        fill="#000000"
      />
      <path
        d="M32.6 33.2c1 3.4 4.3 5 4.3 8.4a4.6 4.6 0 0 1-9.1.4c0-2 .9-3.3 2-4.4.2 1.3.7 2.2 1.5 2.8-.2-2.6.3-5.1 1.3-7.2Z"
        fill="#fe5101"
      />
    </svg>
  );
}

/** Version monochrome (fond transparent) de la flamme, pour les cartes et overlays. */
export function PaystoneGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
      <path
        d="M33.2 9c1.6 8.2 12.6 12.8 12.6 24.2C45.8 41.6 40 47.5 32.4 47.5c-7.7 0-13.4-5.6-13.4-13 0-5.2 2.7-9 5.5-12 .2 3.9 1.7 6.5 4.1 8.1C28.2 21 29.5 14.6 33.2 9Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PaystoneLogo({
  href = "/",
  className,
  markClassName,
  wordmarkClassName,
}: {
  href?: string;
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-flame/60", className)}
      aria-label="Paystone — accueil"
    >
      <PaystoneMark className={cn("h-8 w-8", markClassName)} />
      <span className={cn("text-[19px] font-semibold tracking-[-0.03em] text-white", wordmarkClassName)}>
        Paystone<span className="text-flame">.</span>
      </span>
    </Link>
  );
}
