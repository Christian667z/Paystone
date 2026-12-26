import { CircleCheck, CircleX, Snowflake } from "lucide-react";
import type { CardKind, CardStatus, CardholderDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONES = {
  active: "border-gold/30 bg-gold/10 text-gold-200",
  neutral: "border-ivory/15 bg-ivory/[0.06] text-ivory/80",
  muted: "border-ivory/10 bg-ivory/[0.03] text-ivory/45",
  outline: "border-ivory/15 text-ivory/65",
} as const;

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function CardStatusBadge({
  status,
  used,
  kind,
}: {
  status: CardStatus;
  used?: boolean;
  kind?: CardKind;
}) {
  if (status === "canceled") {
    const label = kind === "single_use" && used ? "Utilisée" : "Annulée";
    return (
      <Badge tone="muted">
        {used ? (
          <CircleCheck className="h-3 w-3" aria-hidden="true" />
        ) : (
          <CircleX className="h-3 w-3" aria-hidden="true" />
        )}
        {label}
      </Badge>
    );
  }
  if (status === "inactive") {
    return (
      <Badge tone="neutral">
        <Snowflake className="h-3 w-3" aria-hidden="true" />
        Gelée
      </Badge>
    );
  }
  return (
    <Badge tone="active">
      <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
      Active
    </Badge>
  );
}

export function CardholderStatusBadge({ status }: { status: CardholderDTO["status"] }) {
  switch (status) {
    case "active":
      return (
        <Badge tone="active">
          <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
          Actif
        </Badge>
      );
    case "restricted":
      return <Badge tone="muted">Restreint</Badge>;
    case "pending":
      return <Badge tone="neutral">En vérification</Badge>;
    default:
      return <Badge tone="neutral">Inactif</Badge>;
  }
}
