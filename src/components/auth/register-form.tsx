"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError, FormAlert, Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setFieldErrors({});
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = "Le nom doit contenir au moins 2 caractères.";
    if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = "Adresse e-mail invalide.";
    if (password.length < 8) nextErrors.password = "Le mot de passe doit contenir au moins 8 caractères.";
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name: name.trim(), email: email.trim(), password },
      });
      toast.success("Compte créé", { description: "Bienvenue sur Paystone !" });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setError("Une erreur inattendue est survenue. Merci de réessayer.");
      }
      setSubmitting(false);
    }
  }

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Créer un compte</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
        Bienvenue sur Paystone.
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-white/50">
        Quelques secondes suffisent pour créer votre espace et émettre votre première carte virtuelle.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        {error ? <FormAlert>{error}</FormAlert> : null}

        <div>
          <Label htmlFor="register-name">Nom complet</Label>
          <Input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Camille Martin"
            maxLength={80}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearFieldError("name");
            }}
            aria-invalid={Boolean(fieldErrors.name)}
            autoFocus
          />
          <FieldError>{fieldErrors.name}</FieldError>
        </div>

        <div>
          <Label htmlFor="register-email">Adresse e-mail</Label>
          <Input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="vous@exemple.fr"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("email");
            }}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          <FieldError>{fieldErrors.email}</FieldError>
        </div>

        <div>
          <Label htmlFor="register-password">Mot de passe</Label>
          <div className="relative">
            <Input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="8 caractères minimum"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearFieldError("password");
              }}
              className="pr-12"
              aria-invalid={Boolean(fieldErrors.password)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60"
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <FieldError>{fieldErrors.password}</FieldError>
          {!fieldErrors.password ? (
            <p className="mt-1.5 text-xs text-white/35">Utilisez au moins 8 caractères, idéalement une phrase de passe.</p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Création du compte…
            </>
          ) : (
            <>
              Créer mon compte
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>

        <p className="text-center text-xs leading-relaxed text-white/35">
          En créant un compte, vous acceptez que vos données soient utilisées pour fournir le service
          Paystone.
        </p>
      </form>

      <p className="mt-7 text-center text-sm text-white/45">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-medium text-flame-300 transition-colors hover:text-flame-200">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
