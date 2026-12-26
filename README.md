# Paystone

**Paystone** est une base logicielle Fintech (interface 100 % française) partie du marché haïtien : comptes sécurisés, portefeuilles numériques HTG/USD, ledger comptable à double entrée, conversion de devises traçable, cartes virtuelles et fondations d'intégration des moyens de paiement locaux (MonCash, NatCash) et d'émetteurs de cartes (Freda Pay, Stripe Issuing).

> **État réel et honnête.** Le MVP de cartes virtuelles fonctionne (démo locale ou Stripe Issuing en mode test). Les portefeuilles, le ledger à double entrée, la conversion HTG/USD, le MFA, le RBAC, la limitation de débit et le journal d'audit sont **opérationnels en base locale**. **Aucun fonds réel n'est traité** : MonCash, NatCash et Freda Pay sont des adaptateurs explicitement **non opérationnels** tant que leur documentation, leurs accès et leur validation contractuelle/réglementaire n'ont pas été obtenus. Ce dépôt ne constitue pas une déclaration de conformité réglementaire ni PCI-DSS.

Identité de marque appliquée : **bleu nuit `#142438`**, **or champagne `#D9C18E`**, **blanc ivoire `#F5F2EA`**, **gris ardoise `#657487`**. Le fichier historique `plans.md` (palette d’origine) est conservé tel quel.

Documentation : [`docs/API.md`](docs/API.md) · [`docs/DESIGN.md`](docs/DESIGN.md) · [`openapi.json`](openapi.json).

---

## Démarrage rapide

Prérequis : **Node.js ≥ 22.13** (`node:sqlite`), **pnpm**.

```bash
pnpm install
pnpm dev
```

<http://localhost:3000> — sans configuration, Paystone démarre en **mode démo** : créez un compte, complétez le profil émetteur, émettez une carte et simulez un paiement. Un compte est crédité automatiquement de portefeuilles vides `HTG` et `USD` à l'inscription.

| Commande | Rôle |
| --- | --- |
| `pnpm dev` | Serveur de développement |
| `pnpm build` / `pnpm start` | Build et serveur de production |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Tests automatisés Vitest (ledger, TOTP, sécurité, webhooks, jobs, dialecte PostgreSQL) |
| `pnpm test:e2e` | Parcours de bout en bout HTTP sur le build de production |
| `pnpm db:migrate` | Applique `db/migrations/001_init.sql` sur `DATABASE_URL` |
| `pnpm db:verify` | Contrôle de réconciliation du ledger sur le moteur configuré |
| `PAYSTONE_ADMIN_EMAIL=… node scripts/bootstrap-admin.mjs` | Promouvoir un compte existant en administrateur (SQLite) |

---

## Architecture modulaire

```text
src/modules/
├─ identity/        # (socle dans src/lib/auth.ts) comptes, sessions, MFA, KYC à venir
├─ wallet/          # portefeuilles HTG/USD (disponible / réservé)
├─ ledger/          # double entrée immuable, idempotence, réconciliation
├─ exchange/        # devis HTG→USD figés, taux et marge administrés
├─ pricing/         # configuration des frais, ventilation des revenus
├─ payments/        # adaptateurs MonCash / NatCash + webhooks signés (non opérationnels)
├─ cards/providers/ # interface CardIssuer : StripeIssuingAdapter, FredaPayIssuer (stub)
├─ admin/           # vue d'ensemble, réconciliation, taux, frais, ajustements
└─ platform/        # pool PostgreSQL optionnel (DATABASE_URL)
```

Chaque prestataire financier est derrière une interface (`PaymentProvider`, `CardIssuer`) : changer d'émetteur ou de moyen de paiement ne requiert pas de réécrire le domaine ni le ledger.

### Ledger comptable à double entrée

- Aucune opération ne modifie un solde sans écritures `DEBIT`/`CREDIT` équilibrées dans la même transaction `BEGIN IMMEDIATE`.
- `financial_transactions.idempotency_key` **UNIQUE** : un webhook, un devis ou un ajustement rejoué ne peut jamais débiter/créditer deux fois.
- `ledger_entries` et `audit_logs` sont **append-only** (déclencheurs SQLite `BEFORE UPDATE/DELETE` et triggers PostgreSQL).
- `reconcileLedger()` vérifie l'équilibre de chaque transaction et la concordance de chaque solde avec le sommier.
- Les portefeuilles utilisateurs ont une contrainte `available_balance >= 0` ; les comptes système (`SYSTEM_CLEARING_HTG`, `SYSTEM_CLEARING_USD`, `SYSTEM_REVENUE_USD`, `SYSTEM_CARD_FUNDING_USD`) servent de contrepartie et de réconciliation.

### Portefeuille & conversion HTG/USD

- Chaque utilisateur possède un portefeuille `HTG` et un portefeuille `USD` avec identifiant unique, devise, solde disponible, solde réservé, statut et date de création.
- **Aucun taux n'est inventé.** Tant qu'un administrateur n'a pas enregistré un taux (`source` + `rate_micro` + `margin_bps`), `POST /api/exchange/quote` répond `503 rate_unavailable`.
- Le devis fige pendant 15 minutes le montant exact en USD que l'utilisateur recevra (taux, source, horodatage, marge, frais). La confirmation exécute une conversion atomique à deux jambes et marque le devis comme consommé (anti-réutilisation).

### Dépôts MonCash / NatCash

Le flux implémenté exige, dans cet ordre : demande serveur avec clé d'idempotence → paiement utilisateur chez le prestataire → **webhook avec signature vérifiée** → anti-rejeu via `webhook_events` → **vérification auprès du prestataire** → écriture idempotente au ledger → crédit du portefeuille. **Un dépôt n'est jamais crédité sur une capture d'écran ou une affirmation du client.**

Les adaptateurs `MonCashProvider` et `NatCashProvider` lèvent `503 provider_not_configured` avec la liste exacte des prérequis (documentation officielle, identifiants, secret de signature, KYC marchand, sandbox). Aucun endpoint ni paramètre n'a été inventé.

### Cartes virtuelles et émetteurs

- Types `reusable` et `single_use` ; plafonds par paiement et mensuels en centimes (1 € – 50 000 €).
- Révélation à la demande (30 s, `Cache-Control: no-store`) : **aucun PAN/CVC n'est stocké en base**, y compris en mode démo (dérivation HMAC déterministe à partir de `PAYSTONE_MASTER_KEY`, table `demo_card_secrets` supprimée par la migration 2).
- `FredaPayIssuer` : interface prête, **non opérationnelle** sans contrat ni documentation technique.
- `StripeIssuingAdapter` : réutilise le client REST `src/lib/issuing/stripe.ts`. L'émission avec `sk_live_`/`rk_live_` est **bloquée par défaut** (`503 live_issuing_not_allowed`) jusqu'à validation de l'éligibilité géographique/contractuelle et `PAYSTONE_ALLOW_STRIPE_LIVE=1`.

| `STRIPE_SECRET_KEY` | Mode | Cartes | Paiements |
| --- | --- | --- | --- |
| vide | Démo | Simulées (Luhn valide, dérivées) | Fictifs (`demo_transactions`) |
| `sk_test_…` / `rk_test_…` | Stripe · Mode test | Émises par Stripe Issuing sandbox | Autorisations de test Stripe |
| `sk_live_…` / `rk_live_…` | Stripe · Production | **Bloqué** sans `PAYSTONE_ALLOW_STRIPE_LIVE=1` | Simulation désactivée |

> Les profils, cartes et transactions sont séparés par mode (`demo` / `stripe`) dans la base, même si les comptes sont communs.

---

## Sécurité

- **Authentification** : `scrypt` avec sel aléatoire + `timingSafeEqual` ; hash factice exécuté en cas d'e-mail inconnu (anti-énumération par timing) ; limitation de débit persistante (IP + compte) ; verrouillage de compte après 5 échecs ; contrôle d'origine `Origin` sur les mutations ; cookies `httpOnly` + `SameSite=Strict` + `Secure` en production ; révocation par appareil ou globale.
- **MFA TOTP (RFC 6238)** : `/api/auth/mfa/setup|enable|disable`, step-up obligatoire sur révélation de carte, conversion, dépôt et actions administratives lorsque activé.
- **E-mail vérifié** : jetons horodatés et endpoint de validation ; **aucun SMTP n'est intégré** (le jeton n'est renvoyé qu'en test ou avec `PAYSTONE_EXPOSE_VERIFICATION_TOKEN=1`, et `delivered: false`).
- **RBAC** : rôle `user` / `admin` ; `requireRole` sur l'espace `/admin` et toutes les routes `/api/admin/*` ; promotion explicite via `scripts/bootstrap-admin.mjs`, journalisée.
- **Journal d'audit** immuable : authentification, cartes, révélation, ledger, taux, frais, accès admin ; IP hachée HMAC et champs sensibles masqués (`[redacted]`).
- **PII** : données du profil émetteur chiffrées en AES-256-GCM au repos ; clé maîtresse via `PAYSTONE_MASTER_KEY` (KMS en production).
- **En-têtes HTTP** : `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` sur `/api/*`, HSTS optionnel.

> **Conformité** : le KYC/KYB documentaire, les contrôles AML/sanctions, les obligations réglementaires haïtiennes et la certification PCI-DSS ne sont **pas** couverts par l'implémentation technique actuelle et doivent faire l'objet d'un programme dédié avec des partenaires agréés.

---

## Base de données & PostgreSQL

Une **couche de données unique** (`src/lib/db.ts`) expose `getDb()` / `withTransaction()` pour toute l'application (auth, cartes, portefeuilles, ledger, notifications, admin) :

- **Sans `DATABASE_URL`** : pilote `node:sqlite` (`BEGIN IMMEDIATE`, migrations versionnées `schema_migrations`, WAL).
- **Avec `DATABASE_URL`** : pilote **`pg` / PostgreSQL** réellement actif — pool avec `AsyncLocalStorage` pour router automatiquement les requêtes vers la transaction courante, isolation `SERIALIZABLE`, traduction des placeholders `?` → `$n` et de `INSERT OR IGNORE` → `ON CONFLICT DO NOTHING`, application automatique de `db/migrations/001_init.sql` au premier démarrage.

Démarrage local avec PostgreSQL :

```bash
docker compose up -d postgres
DATABASE_URL=postgresql://paystone:paystone_dev_only@127.0.0.1:5432/paystone pnpm db:migrate
DATABASE_URL=postgresql://paystone:paystone_dev_only@127.0.0.1:5432/paystone pnpm dev
```

Le schéma PostgreSQL comporte des contraintes `CHECK`, `UNIQUE(idempotency_key)` et des triggers d'immutabilité sur `ledger_entries` et `audit_logs`. La vérification d'intégrité se fait avec `pnpm db:verify` (et dans `/admin` ou `/statut`). Ce choix est motivé par la concurrence transactionnelle, la réplication/PITR et la montée en charge d'un ledger — pas par une mode.

---

## Administration

Espace distinct `/admin`, réservé au rôle `admin` :

- réconciliation comptable et comptes système ;
- configuration du taux HTG/USD (valeur, source, marge) et des frais ;
- journal d'audit et demande de dépôts ;
- ajustements administratifs **uniquement par écritures ledger**, avec motif obligatoire et audit.

Promotion d'un compte :

```bash
PAYSTONE_ADMIN_EMAIL=vous@exemple.fr PAYSTONE_DB_PATH=./data/paystone.db node scripts/bootstrap-admin.mjs
```

---

## Variables d'environnement

Voir `.env.example` pour la liste complète et commentée : `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_CARD_CURRENCY`, `STRIPE_API_VERSION`, `PAYSTONE_ALLOW_STRIPE_LIVE`, `PAYSTONE_DB_PATH`, `DATABASE_URL`, `PAYSTONE_MASTER_KEY`, `PAYSTONE_SECURE_COOKIES`, `PAYSTONE_INSECURE_HTTP`, `PAYSTONE_HSTS`, `PAYSTONE_TRUST_PROXY`, `PAYSTONE_PUBLIC_HOST`, `PAYSTONE_TRUSTED_ORIGINS`, `PAYSTONE_REQUIRE_EMAIL_VERIFICATION`, `PAYSTONE_EXPOSE_VERIFICATION_TOKEN`, `PAYSTONE_ENABLE_MONCASH`/`NATCASH` et leurs secrets.

---

## API principale

| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Comptes, sessions, limitation de débit |
| POST | `/api/auth/mfa/setup\|enable\|disable` | Authentification TOTP |
| GET / DELETE | `/api/auth/sessions` | Appareils et révocation |
| POST | `/api/auth/verification-token`, `/api/auth/verify-email` | Vérification d'e-mail (sans SMTP) |
| GET | `/api/wallet` | Portefeuilles, taux, frais, écritures |
| POST | `/api/exchange/quote`, `/api/exchange/convert` | Devis figé et conversion atomique |
| GET / POST | `/api/deposits` | Demandes de dépôt (prestataires non configurés) |
| POST | `/api/webhooks/[provider]` | Webhook signé + vérification fournisseur |
| POST | `/api/cardholder`, `/api/cards` | Profil émetteur et cartes |
| PATCH / DELETE | `/api/cards/[id]` | Gel, plafonds, annulation |
| POST | `/api/cards/[id]/reveal` | Révélation (step-up MFA, `no-store`) |
| POST | `/api/simulate` | Simulation (démo / test Stripe) |
| GET | `/api/admin/overview` | Réconciliation, audit, taux, frais (admin) |
| POST | `/api/admin/fx-rates`, `/api/admin/fees`, `/api/admin/adjustments` | Administration journalisée |

---

## API & CI

- Documentation détaillée : [`docs/API.md`](docs/API.md) — enveloppes, codes de statut, authentification, MFA, idempotence, ledger et liste exhaustive des routes.
- Spécification OpenAPI 3.1 : [`openapi.json`](openapi.json).
- Fiabilité production : webhooks Stripe signés (`STRIPE_WEBHOOK_SECRET`, HMAC `t=...,v1=...`, anti-rejeu), synchronisation paginée Stripe, file de tâches persistée avec retry à backoff, logs JSON corrélés par `X-Request-Id`, MFA admin obligatoire (`PAYSTONE_REQUIRE_ADMIN_MFA=1`), règle des quatre yeux (`PAYSTONE_ADMIN_DUAL_CONTROL=1`), clé maîtresse obligatoire en production (KMS), gestion utilisateurs et décisions KYC administrées.
- Design system : `docs/DESIGN.md`, carte interactive recto/verso avec reflet champagne, états vides illustrés, skeletons, soldes animés (respectant `prefers-reduced-motion`), image OpenGraph dynamique et `apple-icon.png`, logo transparent sans fond.
- Intégration continue : `.github/workflows/ci.yml` exécute sur chaque push/PR `typecheck`, `lint`, `test`, `build`, `test:e2e`, `db:verify`, **et un job PostgreSQL 16 réel** (`db:migrate` + tests d'intégration du ledger + `db:verify` sous `SERIALIZABLE`).

## Tests

`pnpm test` exécute la suite Vitest : vecteurs RFC 6238 du TOTP, atomicité/idempotence/immutabilité du ledger, réconciliation, conversion HTG→USD avec et sans taux, limitation de débit, dérivation des secrets de démo (Luhn), verrouillage de compte, RBAC, dialecte PostgreSQL et **test d'intégration PostgreSQL réel** dès que `TEST_DATABASE_URL` est fourni.

```bash
docker compose up -d postgres
TEST_DATABASE_URL=postgresql://paystone:paystone_dev_only@127.0.0.1:5432/paystone pnpm test
```

Des campagnes fonctionnelles de bout en bout sur build de production ont par ailleurs vérifié les parcours auth, cartes, portefeuilles, MFA, notifications, exports CSV/PDF, KYC, administration et conformité.

---

## Espace client & pages publiques

- **Portefeuille** (`/dashboard/portefeuille`) : soldes disponibles et fonds réservés HTG/USD, dépôts, recharges de cartes (non opérationnelles en attendant un émetteur compatible), conversion HTG→USD et écritures du ledger.
- **Centre des transactions** (`/dashboard/transactions`) : recherche, filtres par statut/carte, remboursements, détail de chaque paiement et **export CSV / PDF** (`/api/transactions/export`).
- **Notifications** (`/dashboard/notifications`) : paiements acceptés/refusés, carte gelée, conversion confirmée, solde faible, alertes de sécurité, avec préférences et marquage comme lu.
- **Paramètres et sécurité** (`/dashboard/securite`) : changement de mot de passe, MFA TOTP, vérification d’e-mail, appareils connectés et historique des connexions.
- **Vérification d’identité** (`/dashboard/kyc`) : dépôt de dossier chiffré `pending_review`, sans vérification automatisée ni validation réglementaire.
- **Pages publiques de confiance** : `/tarifs` (tarification transparente lue depuis la configuration), `/cgu`, `/confidentialite`, `/remboursements`, `/fournisseurs` (émetteur et prestataires financiers), `/statut` (contrôles réels), `/assistance` (FAQ + tickets enregistrés localement).

## Limites connues

- Pas de webhooks Stripe opérationnels : les cartes et autorisations Stripe sont synchronisées au chargement des pages (100 derniers enregistrements, sans pagination).
- Pas de SMTP / canal de support humain, pas de KYC/AML automatisé ni de conformité réglementaire obtenue, pas de recharge de carte depuis le portefeuille (en attente d’un émetteur compatible).
- MonCash, NatCash et Freda Pay restent non opérationnels jusqu’à obtention de leur documentation, accès et validation contractuelle.
- Les paiements fictifs de démo (`seedDemoTransactions`) ne doivent jamais être activés en production.
