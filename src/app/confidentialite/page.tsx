import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function ConfidentialitePage() {
  return (
    <PublicShell eyebrow="Protection des données" title="Politique de confidentialité">
      <div className="rounded-xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-gold-100">
        <strong>Statut du document :</strong> projet à valider avec un référent protection des données avant toute
        collecte de données réelles en production.
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Données collectées</h2>
        <p>
          Identité et coordonnées du compte (nom, adresse e-mail), données du profil émetteur si saisies (nom, date de
          naissance, adresse, téléphone), données d’authentification (hash de mot de passe, empreinte d’appareil,
          journaux de connexion), opérations du ledger et notifications.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Finalités</h2>
        <p>
          Fourniture du service, sécurité des comptes, prévention de la fraude, exécution et réconciliation des
          opérations, respect des obligations légales applicables et support.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Mesures techniques</h2>
        <p>
          Mots de passe hachés avec scrypt et sel aléatoire ; sessions opaques stockées sous forme de hash SHA-256 ;
          cookies httpOnly / SameSite=Strict ; chiffrement AES-256-GCM des données personnelles au repos ; secrets de
          carte de démonstration dérivés sans stockage en clair ; journal d’audit immuable ; limitation de débit et MFA
          optionnel.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Partage et conservation</h2>
        <p>
          Aucune donnée n’est vendue. Le partage avec un prestataire financier n’intervient qu’après activation
          contractuelle de son intégration et strictement pour l’opération demandée. Les durées de conservation
          définitives seront fixées par la politique de conformité avant l’ouverture au public.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ivory">Vos droits</h2>
        <p>
          Accès, rectification, suppression et opposition aux traitements peuvent être demandés via le centre
          d’assistance. Un canal dédié et une réponse dans des délais définis seront mis en place avant le lancement
          commercial.
        </p>
      </section>
    </PublicShell>
  );
}
