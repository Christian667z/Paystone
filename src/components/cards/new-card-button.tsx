"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Plus, Repeat, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, FormAlert, Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";
import { CARD_KINDS } from "@/lib/catalog";
import { validateLimitInput } from "@/lib/limits";
import type { CardDTO, CardKind } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FormState {
  label: string;
  kind: CardKind;
  limitPerTx: string;
  limitMonthly: string;
}

const INITIAL_FORM: FormState = { label: "", kind: "reusable", limitPerTx: "", limitMonthly: "" };

export function NewCardButton({
  autoOpen = false,
  variant = "primary",
  size = "md",
  className,
  label = "Nouvelle carte",
  showIcon = true,
}: {
  autoOpen?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  label?: string;
  showIcon?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearError(field: string) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  // Ouverture automatique depuis le bouton « Nouvelle carte » de la barre supérieure (?nouvelle=1).
  useEffect(() => {
    if (!autoOpen) return;
    setOpen(true);
    window.history.replaceState(null, "", "/dashboard/cartes");
  }, [autoOpen]);

  function handleOpenChange(next: boolean) {
    if (submitting) return;
    setOpen(next);
    if (!next) {
      setForm(INITIAL_FORM);
      setErrors({});
      setFormError(null);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (form.label.trim().length < 2) {
      nextErrors.label = "Donnez un nom à votre carte (2 caractères minimum).";
    }
    const perTx = validateLimitInput(form.limitPerTx);
    if (perTx.error) nextErrors.limitPerTx = perTx.error;
    const monthly = validateLimitInput(form.limitMonthly);
    if (monthly.error) nextErrors.limitMonthly = monthly.error;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const card = await apiRequest<CardDTO>("/api/cards", {
        method: "POST",
        body: {
          label: form.label.trim(),
          kind: form.kind,
          limitPerTx: perTx.cents,
          limitMonthly: monthly.cents,
        },
      });
      toast.success("Carte créée", {
        description: `Votre carte « ${card.label} » est prête à être utilisée.`,
      });
      setOpen(false);
      setForm(INITIAL_FORM);
      setErrors({});
      router.push(`/dashboard/cartes/${card.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
        if (err.fieldErrors) setErrors(err.fieldErrors);
      } else {
        setFormError("Une erreur inattendue est survenue. Merci de réessayer.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
      >
        {showIcon ? <Plus className="h-4 w-4" aria-hidden="true" /> : null}
        {label}
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Nouvelle carte virtuelle"
        description="Choisissez son nom, son type et, si vous le souhaitez, vos plafonds."
      >
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          {formError ? <FormAlert>{formError}</FormAlert> : null}

          <div>
            <Label htmlFor="card-label">Nom de la carte</Label>
            <Input
              id="card-label"
              name="label"
              type="text"
              maxLength={32}
              placeholder="Ex. Achats en ligne, Abonnements…"
              value={form.label}
              onChange={(event) => {
                setForm((current) => ({ ...current, label: event.target.value }));
                clearError("label");
              }}
              aria-invalid={Boolean(errors.label)}
              autoFocus
            />
            <FieldError>{errors.label}</FieldError>
          </div>

          <div>
            <Label>Type de carte</Label>
            <div role="radiogroup" aria-label="Type de carte" className="grid gap-3 sm:grid-cols-2">
              {(["reusable", "single_use"] as const).map((kind) => {
                const meta = CARD_KINDS[kind];
                const selected = form.kind === kind;
                const Icon = kind === "reusable" ? Repeat : Zap;
                return (
                  <button
                    key={kind}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setForm((current) => ({ ...current, kind }))}
                    className={cn(
                      "rounded-2xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60",
                      selected
                        ? "border-flame/60 bg-flame/[0.08] ring-1 ring-flame/30"
                        : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-xl border",
                        selected
                          ? "border-flame/40 bg-flame/15 text-flame"
                          : "border-white/10 bg-white/[0.04] text-white/55",
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="mt-3 block text-sm font-medium text-white">{meta.title}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-white/45">
                      {kind === "reusable"
                        ? "Abonnements et marchands de confiance."
                        : "S’annule après le 1er paiement accepté."}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="card-limit-tx" optional>
                Plafond par paiement (€)
              </Label>
              <Input
                id="card-limit-tx"
                name="limitPerTx"
                type="text"
                inputMode="decimal"
                placeholder="Illimité"
                value={form.limitPerTx}
                onChange={(event) => {
                  setForm((current) => ({ ...current, limitPerTx: event.target.value }));
                  clearError("limitPerTx");
                }}
                aria-invalid={Boolean(errors.limitPerTx)}
              />
              <FieldError>{errors.limitPerTx}</FieldError>
            </div>
            <div>
              <Label htmlFor="card-limit-monthly" optional>
                Plafond mensuel (€)
              </Label>
              <Input
                id="card-limit-monthly"
                name="limitMonthly"
                type="text"
                inputMode="decimal"
                placeholder="Illimité"
                value={form.limitMonthly}
                onChange={(event) => {
                  setForm((current) => ({ ...current, limitMonthly: event.target.value }));
                  clearError("limitMonthly");
                }}
                aria-invalid={Boolean(errors.limitMonthly)}
              />
              <FieldError>{errors.limitMonthly}</FieldError>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-white/35">
            Laissez vide pour ne définir aucun plafond personnalisé. En mode Stripe, les limites par défaut
            de votre programme s’appliquent alors. Vous pourrez modifier ces montants à tout moment.
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Création…
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Créer la carte
                </>
              )}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
