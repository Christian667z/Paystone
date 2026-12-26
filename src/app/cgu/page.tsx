import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = { title: "Conditions générales d'utilisation" };

export default function CguPage() {
  return (
    <PublicShell eyebrow="Informations légales" title="Conditions générales d’utilisation">
      <div className="rounded-xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-gold-100">
        <strong>Statut du document :</strong> projet de conditions à faire valider par un conseil juridique avant
        toute ouverture commerciale. Ce document ne crée pas de droit à l’émission de moyens de paiement réels.
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">1. Objet</h2>
        <p>
          PAYSTONE est une plateforme technologique permettant de gérer un compte, un portefeuille numérique, des
          cartes virtuelles et des opérations de change lorsque les prestataires financiers nécessaires sont activés.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">2. Compte et sécurité</h2>
        <p>
          L’utilisateur est responsable de la confidentialité de ses identifiants et de son second facteur
          d’authentification. Les opérations sensibles peuvent exiger une vérification TOTP. Toute action est
          enregistrée dans un journal d’audit.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">3. Portefeuilles et fonds</h2>
        <p>
          Les soldes affichés correspondent aux écritures immuables du ledger. Tant qu’un prestataire de paiement
          n’est pas contractuellement activé, aucun dépôt réel n’est accepté et aucun fonds n’est détenu par PAYSTONE.
          La disponibilité des services est consultable sur la page Statut.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">4. Cartes virtuelles</h2>
        <p>
          L’émission, le gel, la réactivation et l’annulation des cartes sont réalisés par l’émetteur identifié sur la
          page Fournisseurs. PAYSTONE ne stocke jamais le numéro complet ni le CVC d’une carte émise par un émetteur
          externe.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">5. Tarifs et remboursements</h2>
        <p>
          Les frais applicables et le taux de change en vigueur sont publiés avant confirmation sur la page Tarifs.
          Les règles de remboursement et de contestation sont décrites dans la politique dédiée.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">6. Données personnelles</h2>
        <p>
          Le traitement des données est décrit dans la politique de confidentialité. Les données sensibles sont
          chiffrées au repos et les accès sont contrôlés par rôle.
        </p>
      </section>
    </PublicShell>
  );
}
