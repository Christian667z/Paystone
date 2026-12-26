# Paystone

**Paystone** est une application web (interface 100 % française) qui permet de créer et de piloter des cartes bancaires virtuelles : cartes **réutilisables** ou **à usage unique**, plafonds par paiement et mensuels, gel/réactivation, annulation, révélation des coordonnées pendant 30 secondes et suivi des paiements.

L’application fonctionne immédiatement en **mode démo** (sans aucune configuration) et sait basculer sur une intégration **Stripe Issuing** réelle (mode test ou production) via une simple clé API.

Palette de marque : noir jet `#000000`, blanc `#ffffff`, orange flamme `#fe5101`.

---

## Démarrage rapide

Prérequis :

- **Node.js ≥ 22.13** (testé sur Node 22.17) — la base locale utilise le module natif `node:sqlite`.
- **pnpm** (testé avec pnpm 10).

```bash
pnpm install
pnpm dev
```

Ouvrez ensuite <http://localhost:3000>.

Aucune variable d’environnement n’est nécessaire pour démarrer : sans clé Stripe, Paystone tourne en **mode démo**. Créez un compte depuis `/inscription`, complétez votre profil émetteur (bouton « Remplir avec un exemple »), puis émettez votre première carte et simulez un paiement.

### Scripts

| Commande | Rôle |
| --- | --- |
| `pnpm dev` | Serveur de développement Next.js |
| `pnpm build` | Build de production |
| `pnpm start` | Démarre le build de production |
| `pnpm lint` | Analyse ESLint |
| `pnpm typecheck` | Vérification TypeScript (`tsc --noEmit`) |

---

## Les trois modes de fonctionnement

Le mode est déduit de `STRIPE_SECRET_KEY` au démarrage du serveur :

| `STRIPE_SECRET_KEY` | Mode | Cartes | Paiements | Simulation de paiement |
| --- | --- | --- | --- | --- |
| vide | **Démo** | Simulées, stockées dans SQLite (numéros Luhn valides) | Fictifs, stockés dans SQLite | Oui (simulateur local) |
| `sk_test_…` / `rk_test_…` | **Stripe · Mode test** | Émises par Stripe Issuing (sandbox) | Autorisations de test Stripe | Oui (helpers de test Stripe) |
| `sk_live_…` / `rk_live_…` | **Stripe · Production** | Réelles | Réels | Non (désactivée) |

Le mode actif est affiché dans la barre latérale du tableau de bord et sur la page « Profil émetteur ».

> **Changement de mode sans perdre ses données.** Les profils émetteurs, cartes et transactions sont rangés par mode dans la base SQLite (`demo` d’un côté, `stripe` de l’autre). Le compte utilisateur, lui, est commun : vous pouvez donc tester le mode démo, puis ajouter une clé Stripe et retrouver un espace Stripe vierge (avec votre profil émetteur à recréer), sans que les cartes de démo n’apparaissent ni ne gênent l’émission Stripe. Il suffit de redémarrer le serveur après avoir modifié `STRIPE_SECRET_KEY`.

### Mode démo

- Toutes les données restent locales, dans `data/paystone.db` (fichier SQLite, ignoré par Git).
- Les cartes simulées ont un numéro à 16 chiffres avec clé de Luhn valide, un CVC et une date d’expiration à 3 ans.
- Une carte réutilisable reçoit automatiquement quelques paiements fictifs (Netflix, Uber Eats, Amazon…) dans la limite de ses plafonds et du mois en cours.
- Le simulateur reproduit les règles : carte gelée → refus « Carte gelée » ; plafond par paiement ou mensuel dépassé → refus ; carte à usage unique → annulation automatique après le premier paiement accepté.

### Mode Stripe (test ou production)

1. Copiez `.env.example` en `.env.local`.
2. Renseignez `STRIPE_SECRET_KEY` avec une clé secrète Stripe (`sk_test_…` pour le sandbox, `sk_live_…` pour la production — les clés restreintes `rk_…` sont aussi acceptées).
3. Vérifiez `NEXT_PUBLIC_CARD_CURRENCY` (`eur`, `usd` ou `gbp`) : la devise doit correspondre à la région de votre programme Stripe Issuing.
4. Redémarrez le serveur (`pnpm dev` ou `pnpm build && pnpm start`).

> **Important — activation Stripe Issuing.** Émettre des cartes suppose un compte Stripe avec **Stripe Issuing activé** et un programme compatible avec votre pays et la devise choisie. La création d’un cardholder peut demander des informations supplémentaires (`requirements.past_due`) : la page « Profil émetteur » les affiche le cas échéant.

Aucune dépendance au SDK Stripe n’est nécessaire : `src/lib/issuing/stripe.ts` est un petit client REST typé (requêtes `fetch` côté serveur uniquement, encodage `clé[sous-clé]=valeur`, en-tête `Stripe-Version` par défaut `2026-12-16.endive`, surchargeable via `STRIPE_API_VERSION`).

#### Ce qui est délégué à Stripe Issuing

- **Création du cardholder** : `POST /v1/issuing/cardholders` (type `individual`, identité, date de naissance, adresse, téléphone, acceptation des conditions avec date/IP/user-agent).
- **Émission des cartes** : `POST /v1/issuing/cards` (cartes virtuelles `virtual`, devise, statut `active`).
  - Plafond par paiement → `spending_controls.spending_limits` avec `interval=per_authorization`.
  - Plafond mensuel → `spending_controls.spending_limits` avec `interval=monthly`.
  - Carte à usage unique → `lifecycle_controls.cancel_after.payment_count=1` : Stripe annule lui-même la carte après le premier paiement.
  - Sans plafond personnalisé, Stripe applique les limites par défaut de votre programme (généralement 500 USD/jour) ; l’interface le rappelle dans les formulaires.
- **Révélation** : `GET /v1/issuing/cards/{id}?expand[]=number&expand[]=cvc`. **Le numéro complet et le CVC ne sont jamais enregistrés en base en mode Stripe** ; ils sont demandés à Stripe au moment de l’affichage puis oubliés dès que le compte à rebours de 30 secondes est terminé.
- **Gel / réactivation / annulation** : `POST /v1/issuing/cards/{id}` avec `status=active|inactive|canceled`.
- **Plafonds** : mise à jour via `spending_controls[spending_limits]` ; l’envoi d’une liste vide retire les plafonds personnalisés.
- **Transactions** : lecture de `GET /v1/issuing/authorizations?cardholder=…` (100 dernières autorisations). Les statuts et motifs de refus sont traduits en français (carte gelée, plafond dépassé, carte annulée, etc.).
- **Simulation (mode test uniquement)** : `POST /v1/test_helpers/issuing/authorizations` puis capture via `POST /v1/test_helpers/issuing/authorizations/{id}/capture`.

#### Synchronisation

Paystone n’utilise pas encore de webhooks. Les cartes sont resynchronisées avec Stripe (`GET /v1/issuing/cards`) et les exigences du cardholder rafraîchies à chaque chargement des pages du tableau de bord. Les cartes créées directement dans le dashboard Stripe avec le même cardholder sont importées automatiquement. Les autorisations sont lues à la volée.

#### Limites connues de l’intégration Stripe

- **Pas de webhooks** : les événements Stripe (autorisation, remboursement, mise à jour KYC) ne sont reflétés qu’au prochain chargement d’une page.
- **Pas de pagination** au-delà de 100 cartes / 100 autorisations (une seule page Stripe).
- **Cardholder non modifiable** depuis Paystone : en cas de changement d’adresse ou de pièce d’identité, passez par le dashboard Stripe.
- **Pas de carte physique**, pas de 3-D Secure, pas de remboursement déclenché depuis l’interface.
- **Production** : Paystone est une démonstration technique. Avant une mise en production réelle, ajoutez HTTPS, une gestion de secrets robuste, des webhooks signés, une limitation de débit, une base de données serveur (PostgreSQL…) et les mentions légales/PCI adaptées. N’exposez jamais `STRIPE_SECRET_KEY` côté client.

---

## Variables d’environnement

| Variable | Défaut | Description |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | *(vide)* | Clé secrète Stripe. Vide → mode démo. `sk_test_…`/`rk_test_…` → sandbox. `sk_live_…`/`rk_live_…` → production. |
| `NEXT_PUBLIC_CARD_CURRENCY` | `eur` | Devise des cartes et de l’affichage (`eur`, `usd`, `gbp`). Détermine aussi les exemples de profil émetteur (France, États-Unis, Royaume-Uni). |
| `STRIPE_API_VERSION` | `2026-12-16.endive` | Version d’API envoyée dans l’en-tête `Stripe-Version`. |
| `PAYSTONE_DB_PATH` | `./data/paystone.db` | Chemin du fichier SQLite local. |

---

## Fonctionnalités

- **Landing page** publique (hero, fonctionnalités, étapes, sécurité, FAQ, CTA).
- **Comptes** : inscription, connexion, déconnexion. Mots de passe hachés avec `scrypt` (sel aléatoire), sessions opaques stockées en base (hash SHA-256 uniquement) et cookie `httpOnly` valable 30 jours.
- **Tableau de bord** : statistiques du mois (dépenses, cartes actives, paiements acceptés/refusés), graphique des 7 derniers jours, état du profil émetteur, cartes et dernières transactions.
- **Mes cartes** : grille de cartes (visuel réaliste adaptatif), création (nom, type, plafonds optionnels), état `Active / Gelée / Annulée / Utilisée`.
- **Détail d’une carte** :
  - révélation des informations à la demande avec compte à rebours de 30 secondes et copie en un clic ;
  - gel / réactivation ;
  - modification des plafonds par paiement et mensuel (vide = aucun plafond) ;
  - annulation définitive avec confirmation ;
  - simulation de paiement (mode démo et mode test Stripe) avec présélections marchands ou marchand personnalisé ;
  - plafonds, dépenses du mois, informations et historique de la carte.
- **Transactions** : historique groupé par jour, filtrable par carte, avec statut (accepté, en attente, refusé + motif, remboursé).
- **Profil émetteur** : formulaire cardholder (identité, adresse, pays), bouton « Remplir avec un exemple » adapté à la devise, acceptation des conditions, récapitulatif et exigences Stripe.
- **UI** : thème sombre, palette stricte noir / blanc / orange flamme, responsive (tiroir mobile), toasts Sonner aux couleurs de la marque, animations respectant `prefers-reduced-motion`.

---

## Structure du projet

```text
Paystone/
├─ data/                          # base SQLite locale (créée à la demande, ignorée par Git)
├─ plans.md                       # palette de marque (fichier d'origine, non modifié)
├─ logo/                          # visuels de marque fournis (logo-paystone.png et variante sans fond)
├─ public/logo-paystone-mark.png   # marque recadrée pour l'interface, fond noir fondu (screen)
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                 # landing page
│  │  ├─ layout.tsx / globals.css / icon.png / not-found.tsx
│  │  ├─ connexion/ inscription/  # pages d'authentification
│  │  ├─ dashboard/
│  │  │  ├─ layout.tsx            # vérifie la session + coque (sidebar, topbar)
│  │  │  ├─ page.tsx              # vue d'ensemble
│  │  │  ├─ cartes/page.tsx       # liste des cartes
│  │  │  ├─ cartes/[id]/page.tsx  # détail d'une carte
│  │  │  ├─ transactions/page.tsx # historique
│  │  │  └─ profil/page.tsx       # profil émetteur
│  │  └─ api/
│  │     ├─ auth/register|login|logout
│  │     ├─ cardholder            # POST création du cardholder
│  │     ├─ cards                 # POST création d'une carte
│  │     ├─ cards/[id]            # PATCH statut/plafonds, DELETE annulation
│  │     ├─ cards/[id]/reveal     # POST révélation numéro + CVC
│  │     └─ simulate              # POST simulation de paiement
│  ├─ components/                 # UI (VirtualCard, dashboard, formulaires, dialogues…)
│  └─ lib/
│     ├─ db.ts                    # node:sqlite (schéma auto-migré, WAL, clés étrangères)
│     ├─ auth.ts                  # scrypt, sessions, cookie
│     ├─ validation.ts            # schémas zod
│     ├─ portfolio.ts             # chargement agrégé (cartes, transactions, cardholder)
│     ├─ catalog.ts / format.ts / limits.ts / test-data.ts / transactions.ts
│     └─ issuing/
│        ├─ service.ts            # couche métier unique (démo ou Stripe)
│        ├─ stripe.ts             # client REST Stripe typé
│        └─ errors.ts
├─ .env.example
├─ next.config.ts / tailwind.config.ts / postcss.config.mjs / eslint.config.mjs / tsconfig.json
└─ package.json
```

### Base de données

SQLite via `node:sqlite` (`DatabaseSync`), fichier `data/paystone.db`, mode WAL et clés étrangères activées. Le schéma est créé automatiquement au premier accès :

- `users`, `sessions` — comptes et sessions ;
- `cardholders` — profil émetteur par utilisateur et par mode (`demo` ou `stripe`) : identifiant Stripe ou simulé + payload JSON ;
- `cards` — métadonnées des cartes (mode, libellé, type, 4 derniers chiffres, expiration, statut, plafonds) ;
- `demo_card_secrets` — **mode démo uniquement** : numéro complet et CVC simulés ;
- `demo_transactions` — **mode démo uniquement** : paiements fictifs.

Pour repartir de zéro en mode démo : supprimez le dossier `data/` puis redémarrez le serveur.

### API interne

Toutes les routes renvoient `{ ok: true, data }` ou `{ ok: false, error, fieldErrors? }`.

| Méthode | Route | Rôle |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Crée un compte et ouvre une session |
| `POST` | `/api/auth/login` | Connexion |
| `POST` | `/api/auth/logout` | Déconnexion |
| `POST` | `/api/cardholder` | Crée le profil émetteur (Stripe ou simulé) |
| `POST` | `/api/cards` | Émet une carte virtuelle |
| `PATCH` | `/api/cards/:id` | Modifie le statut (`active`/`inactive`) et/ou les plafonds |
| `DELETE` | `/api/cards/:id` | Annule définitivement la carte |
| `POST` | `/api/cards/:id/reveal` | Révèle numéro, expiration et CVC |
| `POST` | `/api/simulate` | Simule un paiement (démo / test Stripe uniquement) |

---

## Dépannage

- **`ExperimentalWarning: SQLite is an experimental feature`** : message Normal de Node.js 22 lié à `node:sqlite`, sans effet sur le fonctionnement.
- **Le mode affiché ne change pas** : le mode est lu côté serveur ; redémarrez `pnpm dev` / `pnpm start` après modification de `.env.local`.
- **Erreur Stripe `Invalid API Key`** : vérifiez la clé et l’absence d’espaces dans `.env.local`.
- **Erreur Stripe liée à la devise ou au pays** : `NEXT_PUBLIC_CARD_CURRENCY` doit correspondre au programme Stripe Issuing ; les paramètres `NEXT_PUBLIC_*` sont figés au moment du build pour `pnpm start` (relancez `pnpm build` après modification).
- **Les informations de carte ne s’affichent pas en mode Stripe** : la révélation n’est possible que pour une carte virtuelle non annulée ; vérifiez aussi que l’accès réseau à `api.stripe.com` est autorisé côté serveur.
- **Réinitialiser les données** : supprimez `data/paystone.db` (et les fichiers `-wal` / `-shm` associés) puis redémarrez.
