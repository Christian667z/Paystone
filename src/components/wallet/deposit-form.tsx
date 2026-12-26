"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";

export function DepositForm() {
  const router = useRouter();
  const [provider, setProvider] = useState<"moncash" | "natcash">("moncash");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() => `dep-${crypto.randomUUID()}`);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const cents = Math.round(Number(amount.replace(",", ".")) * 100);
    try {
      await apiRequest("/api/deposits", {
        method: "POST",
        body: {
          provider,
          amountHtgMinor: cents,
          idempotencyKey,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        },
      });
      toast.success("Demande enregistrée", { description: "Aucun fonds n'est crédité avant confirmation du prestataire." });
      setIdempotencyKey(`dep-${crypto.randomUUID()}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Dépôt indisponible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="deposit-provider">Moyen de paiement</Label>
          <select
            id="deposit-provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as "moncash" | "natcash")}
            className="h-11 w-full rounded-xl border border-ivory/10 bg-night-deep px-3.5 text-sm text-ivory"
          >
            <option value="moncash">MonCash (HTG)</option>
            <option value="natcash">NatCash (HTG)</option>
          </select>
        </div>
        <div>
          <Label htmlFor="deposit-amount">Montant (HTG)</Label>
          <Input id="deposit-amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="500" required />
        </div>
        <div>
          <Label htmlFor="deposit-phone" optional>Téléphone</Label>
          <Input id="deposit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+509 ..." />
        </div>
      </div>
      {error ? <p className="rounded-xl border border-gold/25 bg-gold/[0.06] px-3 py-2 text-xs leading-relaxed text-gold-100">{error}</p> : null}
      <Button type="submit" disabled={busy}>{busy ? "Vérification…" : "Initier un dépôt"}</Button>
    </form>
  );
}
