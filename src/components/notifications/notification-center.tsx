"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import type { NotificationDTO, NotificationPreferencesDTO } from "@/modules/notifications/service";

const TYPE_LABELS: Record<string, string> = {
  "payment.accepted": "Paiement accepté",
  "payment.declined": "Paiement refusé",
  "card.frozen": "Carte gelée",
  "card.reactivated": "Carte réactivée",
  "card.canceled": "Carte annulée",
  "topup.confirmed": "Recharge confirmée",
  "fx.converted": "Conversion confirmée",
  "balance.low": "Solde faible",
  "security.alert": "Alerte de sécurité",
  "mfa.enabled": "MFA activé",
  "mfa.disabled": "MFA désactivé",
};

export function NotificationCenter({
  initial,
  preferences,
}: {
  initial: NotificationDTO[];
  preferences: NotificationPreferencesDTO;
}) {
  const router = useRouter();
  const [prefs, setPrefs] = useState(preferences);
  const [busy, setBusy] = useState(false);

  async function markAll() {
    setBusy(true);
    try {
      await apiRequest("/api/notifications", { method: "PATCH", body: { all: true } });
      toast.success("Notifications marquées comme lues");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function savePrefs(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiRequest("/api/notifications/preferences", { method: "PUT", body: prefs });
      toast.success("Préférences enregistrées");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr] lg:items-start">
      <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ivory">Historique des notifications</h2>
          <Button type="button" variant="outline" size="sm" onClick={markAll} disabled={busy}>
            Tout marquer comme lu
          </Button>
        </div>
        {initial.length === 0 ? (
          <p className="mt-5 text-sm text-ivory/45">Aucune notification pour le moment.</p>
        ) : (
          <ul className="mt-4 divide-y divide-ivory/[0.06]">
            {initial.map((n) => (
              <li key={n.id} className={`py-4 ${n.readAt ? "text-ivory/60" : "text-ivory"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-gold/25 bg-gold/[0.07] px-2.5 py-0.5 text-[10px] font-medium text-gold-300">
                    {TYPE_LABELS[n.type] ?? n.type}
                  </span>
                  <span className="text-xs text-slate-light">{new Date(n.createdAt).toLocaleString("fr-FR")}</span>
                  {!n.readAt ? <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-label="Non lue" /> : null}
                </div>
                <p className="mt-1.5 text-sm font-medium">{n.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ivory/55">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
        <h2 className="text-base font-semibold text-ivory">Préférences</h2>
        <p className="mt-1 text-xs text-ivory/45">Notifications dans l’application (aucun e-mail/SMS configuré).</p>
        <form onSubmit={savePrefs} className="mt-5 space-y-4 text-sm">
          {[
            ["payments", "Paiements, cartes et conversions"],
            ["security", "Alertes de sécurité et MFA"],
            ["lowBalance", "Solde faible"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 text-ivory/80">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[key as "payments" | "security" | "lowBalance"])}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="h-4 w-4 accent-gold"
              />
            </label>
          ))}
          <div>
            <label htmlFor="low-threshold" className="text-xs text-ivory/60">
              Seuil de solde faible (en centimes)
            </label>
            <input
              id="low-threshold"
              type="number"
              min={0}
              value={prefs.lowBalanceThresholdMinor}
              onChange={(e) => setPrefs((p) => ({ ...p, lowBalanceThresholdMinor: Number(e.target.value) }))}
              className="mt-1 h-10 w-full rounded-xl border border-ivory/10 bg-ivory/[0.04] px-3 text-sm text-ivory"
            />
          </div>
          <Button type="submit" size="sm" disabled={busy}>Enregistrer</Button>
        </form>
      </section>
    </div>
  );
}
