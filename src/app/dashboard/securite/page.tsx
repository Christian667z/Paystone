import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SecuritySettings, type LoginEventDTO } from "@/components/security/security-settings";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Paramètres et sécurité" };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT id, action, user_agent, created_at
         FROM audit_logs
        WHERE actor_user_id = ?
          AND action IN ('auth.login.success','auth.login.failed','auth.logout','auth.password_changed','auth.mfa.enabled','auth.mfa.disabled')
        ORDER BY created_at DESC LIMIT 30`,
    )
    .all(user.id) as unknown as Array<{ id: string; action: string; user_agent: string | null; created_at: number }>;

  const loginHistory: LoginEventDTO[] = rows.map((r) => ({
    id: r.id,
    action: r.action,
    createdAt: new Date(r.created_at).toISOString(),
    userAgent: r.user_agent,
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Paramètres</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">Sécurité du compte</h1>
        <p className="mt-2 text-sm text-ivory/45">
          Mot de passe, authentification multifacteur, appareils connectés et historique des connexions.
        </p>
      </div>
      <SecuritySettings
        mfaEnabled={user.mfaEnabled}
        emailVerifiedAt={user.emailVerifiedAt}
        loginHistory={loginHistory}
      />
    </div>
  );
}
