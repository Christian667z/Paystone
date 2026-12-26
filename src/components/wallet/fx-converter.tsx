"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";
import { formatMoney, parseAmountToCents } from "@/lib/format";

interface Quote {
  id: string;
  amountInMinor: number;
  amountOutMinor: number;
  rateMicro: number;
  source: string;
  marginBps: number;
  feeMinor: number;
  expiresAt: string;
}

export function FxConverter() {
  const router = useRouter();
  const [amount, setAmount] = useState("1000");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestQuote(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setQuote(null);
    const cents = parseAmountToCents(amount);
    if (cents === null || cents === "invalid" || cents <= 0) {
      setError("Saisissez un montant HTG valide.");
      return;
    }
    setBusy(true);
    try {
      const next = await apiRequest<Quote>("/api/exchange/quote", {
        method: "POST",
        body: { amountHtgMinor: cents },
      });
      setQuote(next);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Devis indisponible.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmConversion() {
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/exchange/convert", { method: "POST", body: { quoteId: quote.id } });
      toast.success("Conversion effectuée", {
        description: `${formatMoney(quote.amountInMinor, "HTG")} → ${formatMoney(quote.amountOutMinor, "USD")}`,
      });
      setQuote(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Conversion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={requestQuote} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="fx-amount">Montant à convertir (HTG)</Label>
          <Input
            id="fx-amount"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setQuote(null); }}
            inputMode="decimal"
            placeholder="1000"
          />
        </div>
        <Button type="submit" disabled={busy}>Obtenir un devis</Button>
      </form>
      {error ? <p className="rounded-xl border border-flame/25 bg-flame/[0.06] px-3 py-2 text-xs text-flame-200">{error}</p> : null}
      {quote ? (
        <div className="rounded-2xl border border-flame/25 bg-flame/[0.06] p-4">
          <p className="text-xs uppercase tracking-wider text-flame-300">Devis figé · valable jusqu&apos;à {new Date(quote.expiresAt).toLocaleTimeString("fr-FR")}</p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {formatMoney(quote.amountOutMinor, "USD")}
          </p>
          <p className="mt-1 text-xs text-white/55">
            pour {formatMoney(quote.amountInMinor, "HTG")} · frais {formatMoney(quote.feeMinor, "HTG")} · marge {quote.marginBps} bps
          </p>
          <p className="mt-1 text-[11px] text-white/40">Source du taux : {quote.source}</p>
          <Button type="button" className="mt-4" onClick={confirmConversion} disabled={busy}>
            Confirmer la conversion
          </Button>
        </div>
      ) : null}
    </div>
  );
}
