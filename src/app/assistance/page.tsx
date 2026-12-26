import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import { SupportForm } from "@/components/public/support-form";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Centre d’assistance" };
export const dynamic = "force-dynamic";

const FAQ = [
  {
    q: "Paystone traite-t-il de l’argent réel aujourd’hui ?",
    a: "Non. En mode démo, les cartes et paiements sont simulés localement. Les intégrations MonCash, NatCash et Freda Pay ne sont pas encore activées ; aucun fonds réel n’est débité ni crédité.",
  },
  {
    q: "Pourquoi la conversion HTG → USD est-elle indisponible ?",
    a: "Aucun taux de change n’est inventé par l’application. Un administrateur doit d’abord enregistrer un taux sourcé avec sa marge ; ensuite un devis fige le montant exact avant confirmation.",
  },
  {
    q: "Mes données de carte sont-elles stockées ?",
    a: "Le numéro complet et le CVC ne sont jamais conservés par Paystone. En mode démo ils sont dérivés de façon déterministe sans table de secrets ; en mode Stripe ils sont demandés à la source au moment de la révélation.",
  },
  {
    q: "Comment sécuriser mon compte ?",
    a: "Activez l’authentification à deux facteurs (TOTP) dans Paramètres et sécurité, vérifiez votre adresse e-mail si un canal est configuré, et révoquez les appareils inconnus depuis la liste des sessions.",
  },
  {
    q: "Comment contester un paiement ou demander un remboursement ?",
    a: "Consultez la politique dédiée puis déposez une demande ci-dessous en indiquant l’identifiant de la transaction visible dans le Centre des transactions.",
  },
];

export default async function AssistancePage() {
  const user = await getSessionUser();

  return (
    <PublicShell eyebrow="Aide" title="Centre d’assistance">
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { href: "/tarifs", label: "Tarifs transparents" },
          { href: "/statut", label: "Statut des services" },
          { href: "/fournisseurs", label: "Émetteurs & fournisseurs" },
          { href: "/remboursements", label: "Remboursements & contestations" },
          { href: "/cgu", label: "Conditions d’utilisation" },
          { href: "/confidentialite", label: "Confidentialité" },
        ].map((link) => (
          <Link key={link.href} href={link.href} className="rounded-xl border border-ivory/[0.08] bg-night px-4 py-3 text-gold-300 hover:border-gold/35">
            {link.label} →
          </Link>
        ))}
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ivory">Questions fréquentes</h2>
        {FAQ.map((item) => (
          <details key={item.q} className="rounded-xl border border-ivory/[0.08] bg-night px-5 py-4">
            <summary className="cursor-pointer font-medium text-ivory">{item.q}</summary>
            <p className="mt-3 text-ivory/65">{item.a}</p>
          </details>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ivory">Déposer une demande</h2>
        <p className="text-xs text-ivory/55">
          Les demandes sont enregistrées et consultables dans l’administration. Aucun canal humain ni envoi d’e-mail
          n’est encore configuré.
        </p>
        <SupportForm defaultEmail={user?.email} />
      </section>
    </PublicShell>
  );
}
