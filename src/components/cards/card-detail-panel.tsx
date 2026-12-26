"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CircleCheck,
  CircleX,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Power,
  SlidersHorizontal,
  Snowflake,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { SimulateDialog, type SimulateResult } from "@/components/cards/simulate-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, FormAlert, Input, Label } from "@/components/ui/form";
import { InteractiveVirtualCard } from "@/components/cards/interactive-virtual-card";
import { ApiClientError, apiRequest } from "@/lib/api-client";
import type { AppMode } from "@/lib/config";
import { centsToInput, formatCardNumber, formatExpiry } from "@/lib/format";
import { validateLimitInput } from "@/lib/limits";
import type { CardDTO, CardSecretDTO, CardWithStats } from "@/lib/types";

const REVEAL_DURATION_MS = 30_000;

function toastError(err: unknown, fallback = "Une erreur inattendue est survenue. Merci de réessayer.") {
  if (err instanceof ApiClientError) toast.error(err.message);
  else toast.error(fallback);
}

function SecretRow({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-ivory/[0.08] bg-night-deep/30 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-ivory/40">{label}</p>
        <p className="mt-0.5 truncate font-mono text-sm font-medium text-ivory tabular-nums">{value}</p>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ivory/50 transition-colors hover:bg-ivory/[0.08] hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
        aria-label={`Copier : ${label}`}
        title="Copier"
      >
        {copied ? (
          <Check className="h-4 w-4 text-gold" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

export function CardDetailPanel({
  card,
  mode,
  mfaEnabled = false,
}: {
  card: CardWithStats;
  mode: AppMode;
  mfaEnabled?: boolean;
}) {
  const router = useRouter();

  const [revealed, setRevealed] = useState<CardSecretDTO | null>(null);
  const [revealExpiresAt, setRevealExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [busy, setBusy] = useState<null | "reveal" | "status" | "limits" | "cancel">(null);
  const [mfaCode, setMfaCode] = useState("");

  const [limitsOpen, setLimitsOpen] = useState(false);
  const [limitsForm, setLimitsForm] = useState({ limitPerTx: "", limitMonthly: "" });
  const [limitsErrors, setLimitsErrors] = useState<Record<string, string>>({});
  const [limitsFormError, setLimitsFormError] = useState<string | null>(null);

  function clearLimitsError(field: string) {
    setLimitsErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  const [cancelOpen, setCancelOpen] = useState(false);
  const [simulateOpen, setSimulateOpen] = useState(false);

  const canceled = card.status === "canceled";
  const inactive = card.status === "inactive";

  /* Compte à rebours de la révélation (30 s). */
  useEffect(() => {
    if (!revealed || revealExpiresAt === null) return;
    const tick = () => {
      const remaining = revealExpiresAt - Date.now();
      if (remaining <= 0) {
        setRevealed(null);
        setRevealExpiresAt(null);
        setSecondsLeft(0);
      } else {
        setSecondsLeft(Math.ceil(remaining / 1000));
      }
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [revealed, revealExpiresAt]);

  /* Masque immédiatement les informations si la carte est annulée (rafraîchissement serveur). */
  useEffect(() => {
    if (!canceled) return;
    setRevealed(null);
    setRevealExpiresAt(null);
    setSecondsLeft(0);
  }, [canceled]);

  function hideReveal() {
    setRevealed(null);
    setRevealExpiresAt(null);
    setSecondsLeft(0);
  }

  async function copyValue(key: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1600);
      toast.success(`${label} copié`);
    } catch {
      toast.error("Copie impossible", { description: "Votre navigateur a refusé l’accès au presse-papiers." });
    }
  }

  async function handleReveal() {
    if (busy) return;
    setBusy("reveal");
    try {
      const secret = await apiRequest<CardSecretDTO>(`/api/cards/${card.id}/reveal`, {
        method: "POST",
        headers: mfaEnabled ? { "x-mfa-code": mfaCode.trim() } : undefined,
      });
      setRevealed(secret);
      setRevealExpiresAt(Date.now() + REVEAL_DURATION_MS);
      setSecondsLeft(Math.ceil(REVEAL_DURATION_MS / 1000));
    } catch (err) {
      toastError(err);
      if (err instanceof ApiClientError && err.status === 409) router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleStatus() {
    if (busy || canceled) return;
    const next = inactive ? "active" : "inactive";
    setBusy("status");
    try {
      await apiRequest<CardDTO>(`/api/cards/${card.id}`, { method: "PATCH", body: { status: next } });
      toast.success(next === "inactive" ? "Carte gelée" : "Carte réactivée", {
        description:
          next === "inactive"
            ? "Les paiements seront refusés jusqu’à sa réactivation."
            : "La carte peut de nouveau être utilisée.",
      });
      router.refresh();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(null);
    }
  }

  function openLimitsDialog() {
    setLimitsForm({
      limitPerTx: centsToInput(card.limitPerTx),
      limitMonthly: centsToInput(card.limitMonthly),
    });
    setLimitsErrors({});
    setLimitsFormError(null);
    setLimitsOpen(true);
  }

  async function handleSaveLimits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const nextErrors: Record<string, string> = {};
    const perTx = validateLimitInput(limitsForm.limitPerTx);
    if (perTx.error) nextErrors.limitPerTx = perTx.error;
    const monthly = validateLimitInput(limitsForm.limitMonthly);
    if (monthly.error) nextErrors.limitMonthly = monthly.error;
    setLimitsErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy("limits");
    setLimitsFormError(null);
    try {
      await apiRequest<CardDTO>(`/api/cards/${card.id}`, {
        method: "PATCH",
        body: { limitPerTx: perTx.cents, limitMonthly: monthly.cents },
      });
      toast.success("Plafonds mis à jour", {
        description: "Les nouveaux plafonds s’appliquent immédiatement.",
      });
      setLimitsOpen(false);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setLimitsFormError(err.message);
        if (err.fieldErrors) setLimitsErrors(err.fieldErrors);
      } else {
        setLimitsFormError("Une erreur inattendue est survenue. Merci de réessayer.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleCancelCard() {
    if (busy) return;
    setBusy("cancel");
    try {
      await apiRequest<CardDTO>(`/api/cards/${card.id}`, { method: "DELETE" });
      toast.success("Carte annulée", { description: "Cette carte ne peut plus être utilisée." });
      setCancelOpen(false);
      hideReveal();
      router.refresh();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(null);
    }
  }

  function handleSimulated(result: SimulateResult) {
    if (result.card.status === "canceled") hideReveal();
    router.refresh();
  }

  const canSimulate = mode !== "stripe_live";

  return (
    <>
      <div>
        <InteractiveVirtualCard
          kind={card.kind}
          status={card.status}
          used={card.used}
          label={card.label}
          last4={card.last4}
          expMonth={card.expMonth}
          expYear={card.expYear}
          holderName={card.holderName}
          brand={card.brand}
          revealed={revealed}
          className="shadow-panel"
        />

        {revealed ? (
          <div className="mt-4 rounded-2xl border border-gold/25 bg-gold/[0.06] p-4 duration-200 animate-in fade-in-0 slide-in-from-top-1">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-300">
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                Masqué dans {secondsLeft} s
              </p>
              <button
                type="button"
                onClick={hideReveal}
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-ivory/60 transition-colors hover:bg-ivory/[0.06] hover:text-ivory"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Masquer
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <SecretRow
                label="Numéro de carte"
                value={formatCardNumber(revealed.number)}
                copied={copiedKey === "number"}
                onCopy={() => copyValue("number", revealed.number, "Numéro de carte")}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <SecretRow
                  label="Expiration"
                  value={formatExpiry(revealed.expMonth, revealed.expYear)}
                  copied={copiedKey === "expiry"}
                  onCopy={() =>
                    copyValue("expiry", formatExpiry(revealed.expMonth, revealed.expYear), "Date d’expiration")
                  }
                />
                <SecretRow
                  label="CVC"
                  value={revealed.cvc}
                  copied={copiedKey === "cvc"}
                  onCopy={() => copyValue("cvc", revealed.cvc, "Code CVC")}
                />
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-ivory/40">
              Ne partagez ces informations avec personne. Elles disparaîtront automatiquement à la fin du
              compte à rebours.
            </p>
            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-ivory/10">
              <div
                className="h-full rounded-full bg-gold transition-[width] duration-300 ease-linear"
                style={{ width: `${Math.max(0, Math.min(100, (secondsLeft / 30) * 100))}%` }}
              />
            </div>
          </div>
        ) : null}

        {/* Actions */}
        <div className="mt-5 space-y-2.5">
          {canceled ? (
            <div className="flex items-start gap-3 rounded-2xl border border-ivory/[0.08] bg-ivory/[0.03] px-4 py-4 text-sm leading-relaxed text-ivory/50">
              {card.kind === "single_use" && card.used ? (
                <>
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <span>
                    Cette carte à usage unique a été utilisée : elle s’est annulée automatiquement après le
                    paiement accepté.
                  </span>
                </>
              ) : (
                <>
                  <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-ivory/45" aria-hidden="true" />
                  <span>
                    Cette carte est annulée : elle ne peut plus être utilisée et ses informations ne sont plus
                    disponibles.
                  </span>
                </>
              )}
            </div>
          ) : (
            <>
              {!revealed ? (
                <>
                  {mfaEnabled ? (
                    <div className="rounded-xl border border-ivory/10 bg-ivory/[0.03] px-3 py-2.5">
                      <label htmlFor="reveal-mfa" className="text-[11px] font-medium text-ivory/55">
                        Code d&apos;authentification à deux facteurs
                      </label>
                      <input
                        id="reveal-mfa"
                        value={mfaCode}
                        onChange={(event) => setMfaCode(event.target.value)}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="123456"
                        className="mt-1 h-9 w-full rounded-lg border border-ivory/10 bg-night-deep/40 px-3 font-mono text-sm tracking-widest text-ivory outline-none focus:border-gold/70"
                      />
                    </div>
                  ) : null}
                  <Button
                    type="button"
                    onClick={handleReveal}
                    disabled={busy !== null || (mfaEnabled && mfaCode.trim().length !== 6)}
                    className="w-full"
                  >
                  {busy === "reveal" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                  {busy === "reveal" ? "Révélation…" : "Afficher les informations"}
                  </Button>
                </>
              ) : null}

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleToggleStatus}
                  disabled={busy !== null}
                  className="px-3.5"
                >
                  {busy === "status" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : inactive ? (
                    <Power className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Snowflake className="h-4 w-4" aria-hidden="true" />
                  )}
                  {inactive ? "Réactiver" : "Geler la carte"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={openLimitsDialog}
                  disabled={busy !== null}
                  className="px-3.5"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  Plafonds
                </Button>
              </div>

              {canSimulate ? (
                <Button
                  type="button"
                  variant="gold-outline"
                  onClick={() => setSimulateOpen(true)}
                  disabled={busy !== null}
                  className="w-full"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Simuler un paiement
                  <span className="rounded-full border border-current/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-70">
                    Test
                  </span>
                </Button>
              ) : (
                <p className="rounded-xl border border-ivory/[0.07] bg-ivory/[0.02] px-3.5 py-2.5 text-center text-[11px] leading-relaxed text-ivory/35">
                  La simulation de paiement est désactivée en mode production.
                </p>
              )}

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-ivory/40 transition-colors hover:bg-gold/[0.08] hover:text-gold-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 disabled:opacity-50"
                >
                  <CircleX className="h-3.5 w-3.5" aria-hidden="true" />
                  Annuler définitivement cette carte
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Dialogue : plafonds */}
      <Dialog
        open={limitsOpen}
        onOpenChange={(next) => {
          if (!next && busy === "limits") return;
          setLimitsOpen(next);
        }}
        title="Modifier les plafonds"
        description="Laissez un champ vide pour retirer le plafond correspondant."
      >
        <form onSubmit={handleSaveLimits} className="space-y-5" noValidate>
          {limitsFormError ? <FormAlert>{limitsFormError}</FormAlert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="limits-tx" optional>
                Plafond par paiement (€)
              </Label>
              <Input
                id="limits-tx"
                name="limitPerTx"
                type="text"
                inputMode="decimal"
                placeholder="Illimité"
                value={limitsForm.limitPerTx}
                onChange={(event) => {
                  setLimitsForm((current) => ({ ...current, limitPerTx: event.target.value }));
                  clearLimitsError("limitPerTx");
                }}
                aria-invalid={Boolean(limitsErrors.limitPerTx)}
                autoFocus
              />
              <FieldError>{limitsErrors.limitPerTx}</FieldError>
            </div>
            <div>
              <Label htmlFor="limits-monthly" optional>
                Plafond mensuel (€)
              </Label>
              <Input
                id="limits-monthly"
                name="limitMonthly"
                type="text"
                inputMode="decimal"
                placeholder="Illimité"
                value={limitsForm.limitMonthly}
                onChange={(event) => {
                  setLimitsForm((current) => ({ ...current, limitMonthly: event.target.value }));
                  clearLimitsError("limitMonthly");
                }}
                aria-invalid={Boolean(limitsErrors.limitMonthly)}
              />
              <FieldError>{limitsErrors.limitMonthly}</FieldError>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-ivory/35">
            Les plafonds s’appliquent immédiatement. En mode Stripe, retirer tous les plafonds personnalisés
            réapplique les limites par défaut de votre programme.
          </p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setLimitsOpen(false)}
              disabled={busy === "limits"}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={busy === "limits"}>
              {busy === "limits" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Enregistrement…
                </>
              ) : (
                "Enregistrer"
              )}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Dialogue : annulation */}
      <Dialog
        open={cancelOpen}
        onOpenChange={(next) => {
          if (!next && busy === "cancel") return;
          setCancelOpen(next);
        }}
        title="Annuler cette carte ?"
        description="Cette action est définitive et ne peut pas être annulée."
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-ivory/55">
            La carte <span className="font-medium text-ivory">« {card.label} »</span> (•••• {card.last4}) sera
            annulée immédiatement. Toutes les tentatives de paiement seront refusées et ses informations ne
            pourront plus être révélées.
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCancelOpen(false)}
              disabled={busy === "cancel"}
            >
              Conserver la carte
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleCancelCard}
              disabled={busy === "cancel"}
            >
              {busy === "cancel" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Annulation…
                </>
              ) : (
                <>
                  <CircleX className="h-4 w-4" aria-hidden="true" />
                  Confirmer l’annulation
                </>
              )}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Dialogue : simulation */}
      <SimulateDialog
        open={simulateOpen}
        onOpenChange={setSimulateOpen}
        card={card}
        mode={mode}
        onSuccess={handleSimulated}
      />
    </>
  );
}
