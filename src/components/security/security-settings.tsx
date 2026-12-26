"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";

interface SessionItem {
  id: string;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  userAgent: string | null;
  current: boolean;
}

function messageOf(err: unknown): string {
  return err instanceof ApiClientError ? err.message : "Une erreur est survenue.";
}

export function SecuritySettings({
  mfaEnabled,
  emailVerifiedAt,
}: {
  mfaEnabled: boolean;
  emailVerifiedAt: string | null;
}) {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadSessions() {
    try {
      const data = await apiRequest<{ sessions: SessionItem[] }>("/api/auth/sessions");
      setSessions(data.sessions);
    } catch {
      // Session expirée : le rafraîchissement utilisateur suffit.
    }
  }

  useEffect(() => {
    void loadSessions();
  }, []);

  async function startMfaSetup() {
    setBusy(true);
    setError(null);
    try {
      setSetup(await apiRequest("/api/auth/mfa/setup", { method: "POST" }));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function enableMfa(event: FormEvent) {
    event.preventDefault();
    if (!setup) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/auth/mfa/enable", { method: "POST", body: { secret: setup.secret, code } });
      toast.success("Authentification à deux facteurs activée");
      setSetup(null);
      setCode("");
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function disableMfa(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/auth/mfa/disable", { method: "POST", body: { code } });
      toast.success("Authentification à deux facteurs désactivée");
      setCode("");
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function revokeSession(id?: string) {
    setBusy(true);
    try {
      await apiRequest("/api/auth/sessions", { method: "DELETE", body: id ? { id } : { all: true } });
      toast.success(id ? "Session révoquée" : "Toutes les sessions ont été révoquées");
      await loadSessions();
      if (!id) window.location.assign("/connexion");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function issueVerificationToken() {
    setBusy(true);
    setError(null);
    try {
      const data = await apiRequest<{ token?: string; warning?: string }>("/api/auth/verification-token", {
        method: "POST",
      });
      setIssuedToken(data.token ?? null);
      if (data.warning) toast.warning(data.warning);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmail(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/auth/verify-email", { method: "POST", body: { token } });
      toast.success("Adresse e-mail vérifiée");
      setToken("");
      setIssuedToken(null);
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? <p className="rounded-xl border border-flame/25 bg-flame/[0.06] px-4 py-3 text-sm text-flame-200">{error}</p> : null}

      {/* MFA */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
        <h2 className="text-base font-semibold text-white">Authentification à deux facteurs (TOTP)</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-white/45">
          {mfaEnabled
            ? "Un code TOTP valide est exigé pour révéler les coordonnées d'une carte, confirmer une conversion ou un dépôt."
            : "Renforcez la protection des opérations sensibles avec une application d'authentification."}
        </p>
        {mfaEnabled ? (
          <form onSubmit={disableMfa} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="mfa-disable-code">Code TOTP à 6 chiffres</Label>
              <Input id="mfa-disable-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} required />
            </div>
            <Button type="submit" variant="outline" disabled={busy}>Désactiver le MFA</Button>
          </form>
        ) : setup ? (
          <form onSubmit={enableMfa} className="mt-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-black/40 p-4">
              <p className="text-xs text-white/50">Secret à saisir dans votre application :</p>
              <p className="mt-1 break-all font-mono text-sm text-flame-300">{setup.secret}</p>
              <p className="mt-2 break-all font-mono text-[11px] text-white/35">{setup.otpauthUri}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="mfa-enable-code">Code TOTP à 6 chiffres</Label>
                <Input id="mfa-enable-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} required />
              </div>
              <Button type="submit" disabled={busy}>Activer le MFA</Button>
            </div>
          </form>
        ) : (
          <Button type="button" className="mt-5" onClick={startMfaSetup} disabled={busy}>
            Configurer le MFA
          </Button>
        )}
      </section>

      {/* E-mail vérifié */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
        <h2 className="text-base font-semibold text-white">Vérification de l&apos;adresse e-mail</h2>
        <p className="mt-1.5 text-xs text-white/45">
          {emailVerifiedAt
            ? `Vérifiée le ${new Date(emailVerifiedAt).toLocaleString("fr-FR")}.`
            : "Aucun fournisseur SMTP n'est intégré : la vérification est possible en environnement de test."}
        </p>
        {!emailVerifiedAt ? (
          <div className="mt-5 space-y-3">
            <Button type="button" variant="outline" onClick={issueVerificationToken} disabled={busy}>
              Générer un jeton de vérification
            </Button>
            {issuedToken ? <p className="break-all font-mono text-xs text-flame-300">Jeton de test : {issuedToken}</p> : null}
            <form onSubmit={verifyEmail} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="verify-email-token">Jeton</Label>
                <Input id="verify-email-token" value={token} onChange={(e) => setToken(e.target.value)} required />
              </div>
              <Button type="submit" disabled={busy}>Valider</Button>
            </form>
          </div>
        ) : null}
      </section>

      {/* Sessions */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-white">Appareils et sessions actives</h2>
          <Button type="button" variant="danger" size="sm" onClick={() => revokeSession()} disabled={busy}>
            Déconnecter tous les appareils
          </Button>
        </div>
        <ul className="mt-4 divide-y divide-white/[0.06]">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <p className="font-medium text-white/80">
                  {s.current ? "Session actuelle" : `Session ${s.id}`}
                </p>
                <p className="text-white/40">
                  Créée le {new Date(s.createdAt).toLocaleString("fr-FR")} · {s.userAgent?.slice(0, 90) ?? "Agent inconnu"}
                </p>
              </div>
              {!s.current ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => revokeSession(s.id)} disabled={busy}>
                  Révoquer
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
