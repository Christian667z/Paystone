import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { getSessionUser } from "@/lib/auth";
import { getNotificationPreferences, listNotifications } from "@/modules/notifications/service";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Centre d’alertes</p>
        <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">Notifications</h1>
        <p className="mt-2 text-sm text-ivory/45">
          Paiements acceptés ou refusés, cartes gelées, conversions, solde faible et alertes de sécurité.
        </p>
      </div>
      <NotificationCenter
        initial={await listNotifications(user.id)}
        preferences={await getNotificationPreferences(user.id)}
      />
    </div>
  );
}
