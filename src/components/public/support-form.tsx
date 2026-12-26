"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { ApiClientError, apiRequest } from "@/lib/api-client";

export function SupportForm({ defaultEmail }: { defaultEmail?: string }) {
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await apiRequest<{ warning: string }>("/api/support", {
        method: "POST",
        body: { email, subject, body },
      });
      toast.success("Demande enregistrée", { description: data.warning });
      setSubject("");
      setBody("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-ivory/[0.08] bg-night p-6">
      {error ? <p className="rounded-xl border border-gold/25 bg-gold/[0.06] px-3 py-2 text-xs text-gold-100">{error}</p> : null}
      <div>
        <Label htmlFor="support-email">Adresse e-mail</Label>
        <Input id="support-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="support-subject">Objet</Label>
        <Input id="support-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="support-body">Description</Label>
        <textarea
          id="support-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          required
          className="w-full rounded-xl border border-ivory/10 bg-ivory/[0.04] px-3.5 py-2.5 text-sm text-ivory outline-none focus:border-gold/70"
        />
      </div>
      <Button type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer la demande"}</Button>
    </form>
  );
}
