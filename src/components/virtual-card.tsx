import { CircleCheck, CircleX, Snowflake, Wifi } from "lucide-react";
import { formatCardNumber, formatExpiry } from "@/lib/format";
import type { CardKind, CardStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PaystoneGlyph } from "./logo";

export interface VirtualCardProps {
  kind: CardKind;
  status?: CardStatus;
  /** Carte à usage unique ayant déjà servi (annulée après un paiement accepté). */
  used?: boolean;
  label?: string;
  last4: string;
  expMonth: number;
  expYear: number;
  holderName: string;
  brand?: string;
  /** Coordonnées révélées : affiche le numéro complet et le CVC. */
  revealed?: { number: string; cvc: string } | null;
  className?: string;
}

function CardChip({ tone }: { tone: "gold" | "black" }) {
  const gold = tone === "gold";
  return (
    <div
      className={cn(
        "relative h-[9.2cqw] w-[12.6cqw] shrink-0 overflow-hidden rounded-[2cqw] border shadow-[inset_0_1px_0_rgba(245, 242, 234,0.25)]",
        gold ? "border-ivory/25" : "border-night-deep/40",
      )}
      style={{
        background: gold
          ? "linear-gradient(135deg, #f2e9d5 0%, #D9C18E 46%, #c9ad74 70%, #9b7f49 100%)"
          : "linear-gradient(135deg, #243c57 0%, #142438 48%, #1b2f47 74%, #0d1927 100%)",
      }}
      aria-hidden="true"
    >
      <div className={cn("absolute inset-x-0 top-1/2 h-px -translate-y-1/2", gold ? "bg-night-deep/30" : "bg-ivory/20")} />
      <div className={cn("absolute inset-y-0 left-1/2 w-px -translate-x-1/2", gold ? "bg-night-deep/25" : "bg-ivory/15")} />
      <div
        className={cn(
          "absolute inset-x-[22%] inset-y-0 rounded-[1.4cqw] border-x",
          gold ? "border-night-deep/25" : "border-ivory/15",
        )}
      />
    </div>
  );
}

/**
 * Carte bancaire virtuelle purement présentationnelle (utilisable en Server Component).
 * Toutes les tailles internes utilisent `cqw` : la carte s'adapte à la largeur de son conteneur.
 */
export function VirtualCard({
  kind,
  status = "active",
  used = false,
  label,
  last4,
  expMonth,
  expYear,
  holderName,
  brand = "Visa",
  revealed = null,
  className,
}: VirtualCardProps) {
  const singleUse = kind === "single_use";
  const canceled = status === "canceled";
  const inactive = status === "inactive";
  const showNumber = Boolean(revealed);
  const numberText = showNumber ? formatCardNumber(revealed!.number) : `•••• •••• •••• ${last4}`;
  const brandLabel = brand.toLowerCase().includes("master") ? "Mastercard" : "VISA";
  const isMastercard = brandLabel === "Mastercard";

  const ariaStatus = canceled ? (used ? "utilisée" : "annulée") : inactive ? "gelée" : "active";
  const ariaLabel = `Carte virtuelle ${singleUse ? "à usage unique" : "réutilisable"}${label ? ` « ${label} »` : ""}, se terminant par ${last4}, ${ariaStatus}.`;

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className={cn(
        "vcard vcard-sheen relative aspect-[1.586/1] w-full select-none overflow-hidden rounded-[22px]",
        singleUse ? "text-night-deep" : "text-ivory",
        className,
      )}
    >
      {/* ------------------------------ Fond ------------------------------ */}
      {singleUse ? (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(135deg,#f2e9d5_0%,#D9C18E_46%,#9b7f49_100%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(90%_120%_at_0%_0%,rgba(245, 242, 234,0.28)_0%,transparent_55%)]" />
          <div className="absolute -bottom-[38cqw] -right-[16cqw] h-[74cqw] w-[74cqw] rounded-full border border-night-deep/15" />
          <div className="absolute -bottom-[48cqw] -right-[26cqw] h-[94cqw] w-[94cqw] rounded-full border border-night-deep/10" />
          <div className="vcard-noise absolute inset-0 opacity-[0.08] mix-blend-multiply" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(140deg,#243c57_0%,#0d1927_46%,#142438_100%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(95%_130%_at_100%_0%,rgba(217, 193, 142,0.62)_0%,rgba(217, 193, 142,0.16)_36%,transparent_62%)]" />
          <div className="absolute -bottom-[42cqw] -left-[18cqw] h-[76cqw] w-[76cqw] rounded-full border border-ivory/[0.07]" />
          <div className="absolute -bottom-[52cqw] -left-[28cqw] h-[96cqw] w-[96cqw] rounded-full border border-ivory/[0.05]" />
          <div className="vcard-noise absolute inset-0 opacity-[0.08] mix-blend-overlay" />
        </>
      )}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 rounded-[22px] border",
          singleUse ? "border-night-deep/10" : "border-ivory/10",
        )}
      />

      {/* ----------------------------- Contenu ---------------------------- */}
      <div className="relative z-10 flex h-full flex-col justify-between p-[6.4cqw]">
        <div className="flex items-start justify-between gap-[2cqw]">
          <div className="flex items-center gap-[2cqw]">
            <PaystoneGlyph
              className={cn("h-[5.2cqw] w-[5.2cqw]", singleUse ? "text-night-deep" : "text-gold")}
            />
            <span className="text-[4.4cqw] font-semibold leading-none tracking-[-0.03em]">
              Paystone<span className={singleUse ? "text-night-deep/50" : "text-gold"}>.</span>
            </span>
          </div>
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-[2.8cqw] py-[1.2cqw] text-[2.5cqw] font-semibold uppercase leading-none tracking-[0.16em]",
              singleUse
                ? "border-night-deep/25 bg-night-deep/10 text-night-deep/80"
                : "border-ivory/15 bg-ivory/[0.06] text-ivory/80",
            )}
          >
            {singleUse ? "Usage unique" : "Réutilisable"}
          </span>
        </div>

        <div>
          <div className="flex items-center gap-[3.2cqw]">
            <CardChip tone={singleUse ? "black" : "gold"} />
            <Wifi
              className={cn("h-[5.8cqw] w-[5.8cqw] rotate-90", singleUse ? "text-night-deep/60" : "text-ivory/60")}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-[4.2cqw]">
            {label ? (
              <div
                className={cn(
                  "mb-[1.4cqw] truncate text-[2.6cqw] font-semibold uppercase leading-none tracking-[0.2em]",
                  singleUse ? "text-night-deep/60" : "text-ivory/50",
                )}
              >
                {label}
              </div>
            ) : null}
            <div className="whitespace-nowrap font-mono text-[5.5cqw] font-medium leading-none tracking-[0.09em] tabular-nums">
              {numberText}
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-[3cqw]">
          <div className="min-w-0">
            <div
              className={cn(
                "text-[2.2cqw] font-medium uppercase leading-none tracking-[0.2em]",
                singleUse ? "text-night-deep/55" : "text-ivory/45",
              )}
            >
              Titulaire
            </div>
            <div className="mt-[1.1cqw] truncate text-[3.3cqw] font-medium uppercase leading-none tracking-[0.06em]">
              {holderName || "Titulaire"}
            </div>
          </div>
          <div className="shrink-0">
            <div
              className={cn(
                "text-[2.2cqw] font-medium uppercase leading-none tracking-[0.2em]",
                singleUse ? "text-night-deep/55" : "text-ivory/45",
              )}
            >
              Expire
            </div>
            <div className="mt-[1.1cqw] whitespace-nowrap font-mono text-[3.3cqw] font-medium leading-none tracking-[0.06em] tabular-nums">
              {formatExpiry(expMonth, expYear)}
            </div>
          </div>
          <div
            className={cn(
              "ml-auto shrink-0 select-none leading-none",
              isMastercard
                ? "text-[4.4cqw] font-bold tracking-[-0.04em]"
                : "text-[6.4cqw] font-black italic tracking-[-0.06em]",
            )}
          >
            {brandLabel}
          </div>
        </div>
      </div>

      {/* ------------------------ Statuts (overlays) ---------------------- */}
      {!showNumber && inactive ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-[1.5cqw] bg-night-deep/65 backdrop-blur-[5px]">
          <div className="flex h-[11.5cqw] w-[11.5cqw] items-center justify-center rounded-full border border-ivory/20 bg-ivory/10">
            <Snowflake className="h-[5.4cqw] w-[5.4cqw] text-ivory" aria-hidden="true" />
          </div>
          <div className="text-[4.2cqw] font-semibold leading-none tracking-tight text-ivory">Carte gelée</div>
          <div className="text-[2.7cqw] leading-none text-ivory/60">Les paiements sont temporairement refusés</div>
        </div>
      ) : null}

      {!showNumber && canceled ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-[1.5cqw] bg-night-deep/72 backdrop-blur-[5px]">
          <div className="flex h-[11.5cqw] w-[11.5cqw] items-center justify-center rounded-full border border-ivory/20 bg-ivory/10">
            {used ? (
              <CircleCheck className="h-[5.6cqw] w-[5.6cqw] text-gold" aria-hidden="true" />
            ) : (
              <CircleX className="h-[5.6cqw] w-[5.6cqw] text-ivory/80" aria-hidden="true" />
            )}
          </div>
          <div className="text-[4.2cqw] font-semibold leading-none tracking-tight text-ivory">
            {used ? "Utilisée" : "Annulée"}
          </div>
          <div className="text-[2.7cqw] leading-none text-ivory/60">
            {used ? "Carte à usage unique consommée" : "Cette carte ne peut plus être utilisée"}
          </div>
        </div>
      ) : null}
    </div>
  );
}
