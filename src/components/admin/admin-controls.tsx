"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";

function ErrorText({ value }: { value: string | null }) {
  return value ? <p className="mt-2 text-xs text-flame-300">{value}</p> : null;
}

export function FxRateForm({ currentRateMicro }: { currentRateMicro: number | null }) {
  const router = useRouter();
  const [rate, setRate] = useState(currentRateMicro ? String(currentRateMicro) : "");
  const [source, setSource] = useState("");
  const [marginBps, setMarginBps] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/admin/fx-rates", {
        method: "POST",
        body: { rateMicro: Number(rate), source, marginBps: Number(marginBps) },
      });
      toast.success("Taux de change enregistré", { description: "Source et marge tracées dans le journal d'audit." });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-xs leading-relaxed text-white/45">
        Taux exprimé en micro-unités : <code className="text-white/70">7874</code> signifie 1 HTG = 0,007874 USD
        (soit ~127 HTG pour 1 USD). Aucun taux n&apos;est inventé par l&apos;application.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="fx-rate">Taux (micro)</Label>
          <Input id="fx-rate" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="numeric" required />
        </div>
        <div>
          <Label htmlFor="fx-margin">Marge PAYSTONE (bps)</Label>
          <Input id="fx-margin" value={marginBps} onChange={(e) => setMarginBps(e.target.value)} inputMode="numeric" />
        </div>
        <div>
          <Label htmlFor="fx-source">Source du taux</Label>
          <Input id="fx-source" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Ex. accord partenaire" required />
        </div>
      </div>
      <ErrorText value={error} />
      <Button type="submit" size="sm" disabled={busy}>
        {busy ? "Enregistrement…" : "Enregistrer le taux"}
      </Button>
    </form>
  );
}

export function FeeForm() {
  const router = useRouter();
  const [code, setCode] = useState("FX_CONVERSION");
  const [label, setLabel] = useState("Frais de conversion HTG/USD");
  const [amountMinor, setAmountMinor] = useState("0");
  const [percentBps, setPercentBps] = useState("0");
  const [currency, setCurrency] = useState("HTG");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/admin/fees", {
        method: "POST",
        body: { code, label, amountMinor: Number(amountMinor), percentBps: Number(percentBps), currency },
      });
      toast.success("Tarif configuré");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="fee-code">Code</Label>
          <Input id="fee-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
        </div>
        <div>
          <Label htmlFor="fee-label">Libellé</Label>
          <Input id="fee-label" value={label} onChange={(e) => setLabel(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="fee-currency">Devise</Label>
          <select
            id="fee-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm text-white"
          >
            <option value="HTG">HTG</option>
            <option value="USD">USD</option>
          </select>
        </div>
        <div>
          <Label htmlFor="fee-fixed">Montant fixe (centimes)</Label>
          <Input id="fee-fixed" value={amountMinor} onChange={(e) => setAmountMinor(e.target.value)} inputMode="numeric" />
        </div>
        <div>
          <Label htmlFor="fee-bps">Pourcentage (bps)</Label>
          <Input id="fee-bps" value={percentBps} onChange={(e) => setPercentBps(e.target.value)} inputMode="numeric" />
        </div>
      </div>
      <ErrorText value={error} />
      <Button type="submit" size="sm" disabled={busy}>
        {busy ? "Enregistrement…" : "Enregistrer le tarif"}
      </Button>
    </form>
  );
}
