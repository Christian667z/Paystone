import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = { title: "Remboursement et contestation" };

export default function RemboursementsPage() {
  return (
    <PublicShell eyebrow="Litiges" title="Politique de remboursement et de contestation">
      <div className="rounded-xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-gold-100">
        <strong>Statut du document :</strong> cadre procédural à compléter avec les délais contractuels des
        prestataires financiers et à valider juridiquement. Aucune garantie de remboursement n’est promise tant que les
        partenaires ne sont pas activés.
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Principe</h2>
        <p>
          Toute opération est enregistrée dans un ledger à double entrée immuable : un remboursement ne supprime jamais
          une écriture, il génère une nouvelle opération de sens contraire, traçable et réconciliable.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Contester un paiement</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Ouvrez le détail du paiement dans le Centre des transactions et relevez son identifiant.</li>
          <li>Décrivez le motif (marchand non reconnu, montant incorrect, service non fourni…).</li>
          <li>Déposez une demande depuis le centre d’assistance, avec les pièces justificatives utiles.</li>
          <li>La demande est instruite selon les règles de l’émetteur et du fournisseur financier concerné.</li>
        </ol>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Remboursements et ajustements</h2>
        <p>
          Les remboursements marchands sont visibles dans l’historique avec le statut « Remboursé ». Les ajustements
          administratifs ne sont possibles que par écriture comptable autorisée, motivée et journalisée. Les délais
          effectifs de traitement dépendent du prestataire et seront publiés une fois les accès validés.
        </p>
      </section>
    </PublicShell>
  );
}
