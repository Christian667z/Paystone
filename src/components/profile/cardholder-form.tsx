"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError, FormAlert, Input, Label, Select } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";
import { COUNTRY_OPTIONS } from "@/lib/catalog";
import type { AppMode } from "@/lib/config";
import { getCardholderPreset, type CardholderFormValues } from "@/lib/test-data";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {children}
      <FieldError>{error}</FieldError>
    </div>
  );
}

export function CardholderForm({
  userEmail,
  currency,
  mode,
}: {
  userEmail: string;
  currency: string;
  mode: AppMode;
}) {
  const router = useRouter();
  const example = getCardholderPreset(currency);

  const [values, setValues] = useState<CardholderFormValues>(() => ({
    firstName: "",
    lastName: "",
    dob: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postalCode: "",
    country: example.country,
  }));
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const maxDob = (() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 18);
    return date.toISOString().slice(0, 10);
  })();

  function update<K extends keyof CardholderFormValues>(field: K, value: CardholderFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function fillExample() {
    setValues(getCardholderPreset(currency));
    setErrors({});
    setFormError(null);
    toast("Exemple prérempli", {
      description: "Informations fictives adaptées à votre devise. Vous pouvez les modifier.",
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const nextErrors: Record<string, string> = {};
    const required: Array<[keyof CardholderFormValues, string]> = [
      ["firstName", "Le prénom est requis."],
      ["lastName", "Le nom est requis."],
      ["dob", "La date de naissance est requise."],
      ["phone", "Le numéro de téléphone est requis."],
      ["line1", "L’adresse est requise."],
      ["city", "La ville est requise."],
      ["postalCode", "Le code postal est requis."],
    ];
    for (const [field, message] of required) {
      if (!String(values[field] ?? "").trim()) nextErrors[field] = message;
    }
    if (["US", "CA"].includes(values.country) && !values.state.trim()) {
      nextErrors.state = "L’état ou la région est requis pour ce pays.";
    }
    if (!acceptTerms) {
      nextErrors.acceptTerms = "Vous devez accepter pour créer votre profil émetteur.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await apiRequest("/api/cardholder", {
        method: "POST",
        body: {
          ...values,
          email: userEmail,
          acceptTerms,
        },
      });
      toast.success("Profil émetteur créé", {
        description:
          mode === "demo"
            ? "Vous pouvez dès maintenant émettre votre première carte virtuelle."
            : "Votre cardholder Stripe est actif : vous pouvez émettre une carte.",
      });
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
    <form onSubmit={onSubmit} noValidate className="space-y-7">
      {formError ? <FormAlert>{formError}</FormAlert> : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Informations du titulaire</h2>
          <p className="mt-1 text-sm leading-relaxed text-white/45">
            Renseignez l’identité et l’adresse du titulaire. En mode Stripe, ces informations sont
            transmises à Stripe Issuing pour créer votre cardholder.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={fillExample}
          disabled={submitting}
          className="shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5 text-flame" aria-hidden="true" />
          Remplir avec un exemple
        </Button>
      </div>

      <fieldset className="space-y-4" disabled={submitting}>
        <legend className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          Identité
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ch-firstname" label="Prénom" error={errors.firstName}>
            <Input
              id="ch-firstname"
              name="firstName"
              autoComplete="given-name"
              placeholder={example.firstName}
              maxLength={24}
              value={values.firstName}
              onChange={(event) => update("firstName", event.target.value)}
              aria-invalid={Boolean(errors.firstName)}
            />
          </Field>
          <Field id="ch-lastname" label="Nom" error={errors.lastName}>
            <Input
              id="ch-lastname"
              name="lastName"
              autoComplete="family-name"
              placeholder={example.lastName}
              maxLength={24}
              value={values.lastName}
              onChange={(event) => update("lastName", event.target.value)}
              aria-invalid={Boolean(errors.lastName)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ch-dob" label="Date de naissance" error={errors.dob}>
            <Input
              id="ch-dob"
              name="dob"
              type="date"
              autoComplete="bday"
              min="1900-01-01"
              max={maxDob}
              value={values.dob}
              onChange={(event) => update("dob", event.target.value)}
              aria-invalid={Boolean(errors.dob)}
            />
          </Field>
          <Field id="ch-phone" label="Téléphone" error={errors.phone}>
            <Input
              id="ch-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder={example.phone}
              maxLength={20}
              value={values.phone}
              onChange={(event) => update("phone", event.target.value)}
              aria-invalid={Boolean(errors.phone)}
            />
          </Field>
        </div>

        <Field id="ch-email" label="E-mail de contact">
          <Input id="ch-email" name="email" type="email" value={userEmail} readOnly className="text-white/55" />
          <p className="mt-1.5 text-xs text-white/35">
            L’adresse e-mail de votre compte Paystone est utilisée pour le profil émetteur.
          </p>
        </Field>
      </fieldset>

      <fieldset className="space-y-4" disabled={submitting}>
        <legend className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Adresse
        </legend>

        <Field id="ch-line1" label="Adresse" error={errors.line1}>
          <Input
            id="ch-line1"
            name="line1"
            autoComplete="address-line1"
            placeholder={`Ex. ${example.line1}`}
            maxLength={120}
            value={values.line1}
            onChange={(event) => update("line1", event.target.value)}
            aria-invalid={Boolean(errors.line1)}
          />
        </Field>

        <div>
          <Label htmlFor="ch-line2" optional>
            Complément d’adresse
          </Label>
          <Input
            id="ch-line2"
            name="line2"
            autoComplete="address-line2"
            placeholder="Appartement, bâtiment, étage…"
            maxLength={120}
            value={values.line2}
            onChange={(event) => update("line2", event.target.value)}
          />
          <FieldError>{errors.line2}</FieldError>
        </div>

        <div className="grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <Field id="ch-postal" label="Code postal" error={errors.postalCode}>
              <Input
                id="ch-postal"
                name="postalCode"
                autoComplete="postal-code"
                placeholder={example.postalCode}
                maxLength={16}
                value={values.postalCode}
                onChange={(event) => update("postalCode", event.target.value)}
                aria-invalid={Boolean(errors.postalCode)}
              />
            </Field>
          </div>
          <div className="sm:col-span-4">
            <Field id="ch-city" label="Ville" error={errors.city}>
              <Input
                id="ch-city"
                name="city"
                autoComplete="address-level2"
                placeholder={example.city}
                maxLength={60}
                value={values.city}
                onChange={(event) => update("city", event.target.value)}
                aria-invalid={Boolean(errors.city)}
              />
            </Field>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ch-country">Pays</Label>
            <Select
              id="ch-country"
              name="country"
              value={values.country}
              onChange={(event) => update("country", event.target.value)}
            >
              {COUNTRY_OPTIONS.map((country) => (
                <option key={country.code} value={country.code} className="bg-[#0c0c0c]">
                  {country.label}
                </option>
              ))}
            </Select>
            <FieldError>{errors.country}</FieldError>
          </div>
          <div>
            <Label htmlFor="ch-state" optional>
              État / région
            </Label>
            <Input
              id="ch-state"
              name="state"
              autoComplete="address-level1"
              placeholder={["US", "CA"].includes(values.country) ? "Requis pour ce pays (ex. CA)" : "Si applicable"}
              maxLength={60}
              value={values.state}
              onChange={(event) => update("state", event.target.value)}
              aria-invalid={Boolean(errors.state)}
            />
            <FieldError>{errors.state}</FieldError>
          </div>
        </div>
      </fieldset>

      <div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition-colors hover:border-white/[0.14]">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(event) => {
              setAcceptTerms(event.target.checked);
              setErrors((current) => {
                if (!current.acceptTerms) return current;
                const next = { ...current };
                delete next.acceptTerms;
                return next;
              });
            }}
            disabled={submitting}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#fe5101]"
          />
          <span className="text-sm leading-relaxed text-white/60">
            Je certifie que ces informations sont exactes et j’accepte qu’elles soient transmises{" "}
            {mode === "demo"
              ? "pour créer mon profil émetteur simulé."
              : "à Stripe Issuing pour créer mon profil émetteur (cardholder)."}
          </span>
        </label>
        <FieldError>{errors.acceptTerms}</FieldError>
      </div>

      <div className="space-y-3">
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Création du profil…
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Créer mon profil émetteur
            </>
          )}
        </Button>
        <p className="text-center text-xs leading-relaxed text-white/35">
          Vous pourrez émettre des cartes virtuelles dès que votre profil sera actif.
          {mode === "stripe_live"
            ? " En production, Stripe peut demander des justificatifs complémentaires."
            : ""}
        </p>
      </div>
    </form>
  );
}
