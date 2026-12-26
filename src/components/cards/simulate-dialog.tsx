"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, FormAlert, Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";
import { MERCHANT_PRESETS } from "@/lib/catalog";
import type { AppMode } from "@/lib/config";
import { centsToInput, formatMoney, parseAmountToCents } from "@/lib/format";
import type { CardDTO, TransactionDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface SimulateResult {
  transaction: TransactionDTO;
  card: CardDTO;
}

export function SimulateDialog({
  open,
  onOpenChange,
  card,
  mode,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardDTO;
  mode: AppMode;
  onSuccess: (result: SimulateResult) => void;
}) {
  const firstPreset = MERCHANT_PRESETS[0];
  const [presetIndex, setPresetIndex] = useState<number | "custom">(0);
  const [merchant, setMerchant] = useState(firstPreset.merchant);
  const [amount, setAmount] = useState(centsToInput(firstPreset.amount));
  const [category, setCategory] = useState<string>(firstPreset.category);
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

  // Réinitialise le formulaire à chaque ouverture.
  useEffect(() => {
    if (!open) return;
    setPresetIndex(0);
    setMerchant(firstPreset.merchant);
    setAmount(centsToInput(firstPreset.amount));
    setCategory(firstPreset.category);
    setErrors({});
    setFormError(null);
    setSubmitting(false);
  }, [open, firstPreset]);

  function selectPreset(index: number | "custom") {
    setPresetIndex(index);
    setErrors((current) => (current.merchant || current.amount ? {} : current));
    if (index === "custom") {
      setCategory("general");
      return;
    }
    const preset = MERCHANT_PRESETS[index];
    setMerchant(preset.merchant);
    setAmount(centsToInput(preset.amount));
    setCategory(preset.category);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!merchant.trim()) nextErrors.merchant = "Le nom du marchand est requis.";
    const parsed = parseAmountToCents(amount);
    let cents: number | null = null;
    if (parsed === "invalid" || parsed === null) {
      nextErrors.amount = "Montant invalide (exemple : 13,49).";
    } else if (parsed < 50) {
      nextErrors.amount = "Le montant minimum est de 0,50 €.";
    } else if (parsed > 5000 * 100) {
      nextErrors.amount = "Le montant maximum est de 5 000 €.";
    } else {
      cents = parsed;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || cents === null) return;

    setSubmitting(true);
    try {
      const result = await apiRequest<SimulateResult>("/api/simulate", {
        method: "POST",
        body: {
          cardId: card.id,
          merchant: merchant.trim(),
          amount: cents / 100,
          category,
        },
      });

      const tx = result.transaction;
      if (tx.status === "captured") {
        toast.success("Paiement accepté", {
          description: `${tx.merchant} · ${formatMoney(tx.amount, tx.currency)}`,
        });
      } else if (tx.status === "declined") {
        toast.error("Paiement refusé", {
          description: `${tx.merchant} · ${tx.declineReason ?? "Paiement refusé"}`,
        });
      } else if (tx.status === "pending") {
        toast("Paiement en attente", {
          description: `${tx.merchant} · ${formatMoney(tx.amount, tx.currency)}`,
        });
      } else {
        toast("Paiement remboursé", {
          description: `${tx.merchant} · ${formatMoney(tx.amount, tx.currency)}`,
        });
      }

      onOpenChange(false);
      onSuccess(result);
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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && submitting) return;
        onOpenChange(next);
      }}
      title="Simuler un paiement"
      description={
        mode === "stripe_test"
          ? "Une autorisation de test Stripe est créée puis capturée. Aucun montant réel n’est débité."
          : "Un paiement fictif est envoyé à cette carte et ajouté à son historique."
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        {card.status === "inactive" ? (
          <div className="rounded-xl border border-flame/25 bg-flame/[0.07] px-4 py-3 text-sm leading-relaxed text-flame-100">
            Votre carte est gelée : ce paiement sera refusé.
          </div>
        ) : null}

        <div>
          <Label>Marchand</Label>
          <div className="flex flex-wrap gap-2">
            {MERCHANT_PRESETS.map((preset, index) => {
              const selected = presetIndex === index;
              return (
                <button
                  key={preset.merchant}
                  type="button"
                  onClick={() => selectPreset(index)}
                  aria-pressed={selected}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60",
                    selected
                      ? "border-flame/60 bg-flame/10 text-flame-200"
                      : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:text-white",
                  )}
                >
                  {preset.merchant}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => selectPreset("custom")}
              aria-pressed={presetIndex === "custom"}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60",
                presetIndex === "custom"
                  ? "border-flame/60 bg-flame/10 text-flame-200"
                  : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:text-white",
              )}
            >
              Autre marchand
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <div>
            <Label htmlFor="simulate-merchant">Nom du marchand</Label>
            <Input
              id="simulate-merchant"
              name="merchant"
              type="text"
              maxLength={48}
              placeholder="Ex. Boulangerie du coin"
              value={merchant}
              onChange={(event) => {
                setMerchant(event.target.value);
                clearError("merchant");
                if (presetIndex !== "custom") {
                  setPresetIndex("custom");
                  setCategory("general");
                }
              }}
              aria-invalid={Boolean(errors.merchant)}
            />
            <FieldError>{errors.merchant}</FieldError>
          </div>
          <div>
            <Label htmlFor="simulate-amount">Montant (€)</Label>
            <Input
              id="simulate-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              placeholder="13,49"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                clearError("amount");
              }}
              aria-invalid={Boolean(errors.amount)}
            />
            <FieldError>{errors.amount}</FieldError>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
            Annuler
          </Button>
          <Button type="submit" variant="flame-outline" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Traitement…
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                Simuler le paiement
              </>
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
