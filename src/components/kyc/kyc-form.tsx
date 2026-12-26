"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";

export interface KycStatus {
  id: string;
  status: string;
  rejectionReason: string | null;
  submittedAt: string;
  updatedAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  pending_review: "En attente de revue manuelle",
  rejected: "Refusé",
  awaiting_provider: "En attente du prestataire agréé",
  verified: "Vérifié par un prestataire",
};

export function KycForm({ initial }: { initial: KycStatus | null }) {
  const router = useRouter();
  const [values, setValues] = useState({
    fullName: "",
    dob: "",
    country: "HT",
    idType: "national_id",
    idNumber: "",
    addressLine: "",
    city: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await apiRequest<{ warning: string }>("/api/kyc", { method: "POST", body: values });
      toast.success("Dossier enregistré", { description: data.warning });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {initial ? (
        <div className="rounded-2xl border border-gold/25 bg-gold/[0.06] p-5">
          <p className="text-xs uppercase tracking-wider text-gold-300">Dossier {initial.id.slice(0, 8)}</p>
          <p className="mt-1 text-base font-semibold text-ivory">
            {STATUS_LABELS[initial.status] ?? initial.status}
          </p>
          <p className="mt-1 text-xs text-ivory/55">Soumis le {new Date(initial.submittedAt).toLocaleString("fr-FR")}</p>
          {initial.rejectionReason ? <p className="mt-2 text-xs text-gold-200">Motif : {initial.rejectionReason}</p> : null}
        </div>
      ) : null}

      <div className="rounded-xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-xs leading-relaxed text-gold-100">
        <strong>Information importante :</strong> ce formulaire enregistre un dossier chiffré en attente de revue.
        Il n’effectue <strong>aucune vérification d’identité</strong> et ne constitue pas une validation KYC ou une
        déclaration de conformité réglementaire. Aucune pièce justificative n’est téléversée ni transmise à un
        prestataire agréé à ce stade.
      </div>

      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-ivory/[0.08] bg-ivory/[0.025] p-6">
        {error ? <p className="rounded-xl border border-gold/25 bg-gold/[0.06] px-3 py-2 text-xs text-gold-100">{error}</p> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="kyc-name">Nom complet (tel qu’sur la pièce)</Label>
            <Input id="kyc-name" value={values.fullName} onChange={(e) => setValues((v) => ({ ...v, fullName: e.target.value }))} required />
          </div>
          <div>
            <Label htmlFor="kyc-dob">Date de naissance</Label>
            <Input id="kyc-dob" type="date" value={values.dob} onChange={(e) => setValues((v) => ({ ...v, dob: e.target.value }))} required />
          </div>
          <div>
            <Label htmlFor="kyc-country">Pays de résidence</Label>
            <select id="kyc-country" value={values.country} onChange={(e) => setValues((v) => ({ ...v, country: e.target.value }))} className="h-11 w-full rounded-xl border border-ivory/10 bg-night-deep px-3.5 text-sm text-ivory">
              <option value="HT">Haïti</option>
              <option value="FR">France</option>
              <option value="US">États-Unis</option>
              <option value="CA">Canada</option>
              <option value="BE">Belgique</option>
            </select>
          </div>
          <div>
            <Label htmlFor="kyc-type">Type de pièce</Label>
            <select id="kyc-type" value={values.idType} onChange={(e) => setValues((v) => ({ ...v, idType: e.target.value }))} className="h-11 w-full rounded-xl border border-ivory/10 bg-night-deep px-3.5 text-sm text-ivory">
              <option value="national_id">Carte d’identité nationale</option>
              <option value="passport">Passeport</option>
              <option value="driver_license">Permis de conduire</option>
            </select>
          </div>
          <div>
            <Label htmlFor="kyc-number">Numéro de pièce</Label>
            <Input id="kyc-number" value={values.idNumber} onChange={(e) => setValues((v) => ({ ...v, idNumber: e.target.value }))} required />
          </div>
          <div>
            <Label htmlFor="kyc-address">Adresse</Label>
            <Input id="kyc-address" value={values.addressLine} onChange={(e) => setValues((v) => ({ ...v, addressLine: e.target.value }))} required />
          </div>
          <div>
            <Label htmlFor="kyc-city">Ville</Label>
            <Input id="kyc-city" value={values.city} onChange={(e) => setValues((v) => ({ ...v, city: e.target.value }))} required />
          </div>
        </div>
        <Button type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Soumettre le dossier"}</Button>
      </form>
    </div>
  );
}
