import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Symbole de marque Paystone (logo fourni dans /logo), fond noir fondu par screen-blend. */
export function PaystoneMark({ className }: { className?: string }) {
  return (
    <Image
      src="/logo-paystone-mark.png"
      alt=""
      width={935}
      height={770}
      unoptimized
      aria-hidden="true"
      className={cn("h-8 w-auto shrink-0 mix-blend-screen object-contain", className)}
    />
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
      className={cn("inline-flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-flame/60", className)}
      aria-label="Paystone — accueil"
    >
      <PaystoneMark className={cn("h-8 w-auto", markClassName)} />
      <span className={cn("text-[19px] font-semibold tracking-[-0.03em] text-white", wordmarkClassName)}>
        Paystone<span className="text-flame">.</span>
      </span>
    </Link>
  );
}
