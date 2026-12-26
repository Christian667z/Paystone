"use client";

import { useState } from "react";
import { RotateCw } from "lucide-react";
import { VirtualCard, type VirtualCardProps } from "@/components/virtual-card";
import { formatExpiry } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Carte interactive avec recto/verso : un clic retourne la carte pour voir le dos. */
export function InteractiveVirtualCard({ className, ...props }: VirtualCardProps) {
  const [flipped, setFlipped] = useState(false);
  const singleUse = props.kind === "single_use";

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        aria-label={flipped ? "Afficher le recto de la carte" : "Afficher le verso de la carte"}
        className="group block w-full rounded-[22px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-night-deep"
      >
        <div className="relative" style={{ perspective: "1200px" }}>
          <div
            className="relative transition-transform duration-700"
            style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
          >
            <div style={{ backfaceVisibility: "hidden" }}>
              <VirtualCard {...props} />
            </div>
            <div
              className={cn(
                "vcard absolute inset-0 overflow-hidden rounded-[22px] border",
                singleUse ? "border-night-deep/15 bg-[linear-gradient(135deg,#f2e9d5_0%,#D9C18E_55%,#c9ad74_100%)] text-night-deep" : "border-ivory/10 bg-[linear-gradient(140deg,#243c57_0%,#0d1927_50%,#142438_100%)] text-ivory",
              )}
              style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
            >
              <div className="vcard-noise absolute inset-0 opacity-[0.08] mix-blend-overlay" aria-hidden="true" />
              <div className="relative flex h-full flex-col justify-between p-[6.4cqw]">
                <div className="-mx-[6.4cqw] -mt-[6.4cqw] h-[11cqw] w-[calc(100%+12.8cqw)] bg-night-deep/90" aria-hidden="true" />
                <div className="flex items-center gap-[3cqw]">
                  <div className="flex h-[11cqw] w-[60cqw] items-center rounded-[1.4cqw] bg-ivory/85 px-[3cqw] font-mono text-[3.2cqw] tracking-[0.14em] text-night-deep">
                    {props.revealed?.cvc ? props.revealed.cvc : "•••"}
                  </div>
                  <div className={cn("text-[2.2cqw] font-medium uppercase tracking-[0.2em]", singleUse ? "text-night-deep/60" : "text-ivory/45")}>
                    CVC
                  </div>
                </div>
                <div className="flex items-end justify-between gap-[3cqw]">
                  <div className="min-w-0">
                    <div className={cn("text-[2cqw] uppercase tracking-[0.2em]", singleUse ? "text-night-deep/55" : "text-ivory/40")}>
                      Titulaire
                    </div>
                    <div className="mt-[1cqw] truncate text-[2.9cqw] font-medium uppercase tracking-[0.06em]">
                      {props.holderName}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-[2.8cqw] tabular-nums">
                    {formatExpiry(props.expMonth, props.expYear)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        className="absolute -bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-ivory/15 bg-night-deep/95 px-3 py-1.5 text-[11px] font-medium text-ivory/70 shadow-panel transition-colors hover:border-gold/40 hover:text-gold-300"
      >
        <RotateCw className="h-3 w-3" aria-hidden="true" />
        {flipped ? "Recto" : "Retourner"}
      </button>
    </div>
  );
}
