import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KycForm, type KycStatus } from "@/components/kyc/kyc-form";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserWallets } from "@/modules/wallet/wallet";

export const metadata: Metadata = { title: "Vérification d’identité (KYC)" };
export const dynamic = "force-dynamic";

export default async function KycPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  await getUserWallets(user.id);

  const db = await getDb();
  const row = await db
    .prepare("SELECT id, status, rejection_reason, submitted_at, updated_at FROM kyc_cases WHERE user_id = ? ORDER BY submitted_at DESC LIMIT 1")
    .get(user.id) as unknown as
    | { id: string; status: string; rejection_reason: string | null; submitted_at: number; updated_at: number }
    | undefined;

  const initial: KycStatus | null = row
    ? {
        id: row.id,
        status: row.status,
        rejectionReason: row.rejection_reason,
        submittedAt: new Date(row.submitted_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
      }
    : null;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Conformité</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">Vérification d’identité</h1>
        <p className="mt-2 text-sm text-ivory/45">
          Préparation du dossier KYC requis par les partenaires financiers et les obligations applicables.
        </p>
      </div>
      <KycForm initial={initial} />
    </div>
  );
}
