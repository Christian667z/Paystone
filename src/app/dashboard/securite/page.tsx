import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SecuritySettings } from "@/components/security/security-settings";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sécurité" };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-flame">Sécurité</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-white">Compte et accès</h1>
        <p className="mt-2 text-sm text-white/45">
          Authentification multifacteur, vérification d&apos;adresse e-mail et gestion des sessions.
        </p>
      </div>
      <SecuritySettings mfaEnabled={user.mfaEnabled} emailVerifiedAt={user.emailVerifiedAt} />
    </div>
  );
}
