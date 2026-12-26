import { CircleCheck, CircleX, Snowflake } from "lucide-react";
import type { CardKind, CardStatus, CardholderDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONES = {
  active: "border-flame/30 bg-flame/10 text-flame-200",
  neutral: "border-white/15 bg-white/[0.06] text-white/80",
  muted: "border-white/10 bg-white/[0.03] text-white/45",
  outline: "border-white/15 text-white/65",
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
      <span className="h-1.5 w-1.5 rounded-full bg-flame" aria-hidden="true" />
      Active
    </Badge>
  );
}

export function CardholderStatusBadge({ status }: { status: CardholderDTO["status"] }) {
  switch (status) {
    case "active":
      return (
        <Badge tone="active">
          <span className="h-1.5 w-1.5 rounded-full bg-flame" aria-hidden="true" />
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
