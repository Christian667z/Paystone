# Documentation de l’API PAYSTONE 2.0

Base URL : `/api` · Format : JSON · Encodage : UTF-8 · Toutes les réponses incluent `Cache-Control: no-store`.

## Convention d’enveloppe

```json
{ "ok": true, "data": { ... } }
{ "ok": false, "error": "Message en français", "fieldErrors": { "email": "..." }, "code": "..." }
```

| Code | Signification |
| --- | --- |
| `200` / `201` | Succès / ressource créée |
| `400` | Requête invalide, origine refusée ou webhook non vérifié |
| `401` | Session absente, expirée ou révoquée |
| `403` | Rôle insuffisant, MFA requis ou origine cross-site |
| `404` | Ressource introuvable hors du périmètre de l’utilisateur |
| `409` | Conflit métier (idempotence, solde insuffisant, carte annulée, devis consommé) |
| `422` | Validation Zod (`fieldErrors`) |
| `429` | Limitation de débit (`Retry-After`) ou compte verrouillé |
| `500` | Erreur interne (message générique, détails jamais exposés) |
| `502` | Prestataire externe injoignable |
| `503` | Prestataire financier non configuré ou taux non défini |

## Authentification & sécurité

- Session : cookie `paystone_session` (`httpOnly`, `SameSite=Strict`, `Secure` en production), token opaque de 32 octets aléatoires ; seul son hash SHA-256 est stocké.
- Mot de passe : `scrypt` + sel aléatoire, comparaison en temps constant ; hash factice pour un e-mail inconnu.
- Mutations : vérification d’origine `Origin` (`PAYSTONE_PUBLIC_HOST` / `PAYSTONE_TRUSTED_ORIGINS`).
- Limitation de débit persistante par IP et par compte, verrouillage après 5 échecs.
- MFA TOTP (RFC 6238) : en-tête `X-MFA-Code` exigé sur les opérations sensibles dès activation.
- Journal d’audit immuable : toutes les actions sensibles sont tracées avec acteur, IP hachée, agent et métadonnées masquées.

## Routes publiques (sans session)

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Crée un compte + portefeuilles HTG/USD, émet la session |
| `POST` | `/api/auth/login` | Authentifie, applique rate limit / verrouillage, émet la session |
| `POST` | `/api/webhooks/:provider` | Notification prestataire : signature HMAC, anti-rejeu, vérification fournisseur puis ledger. `moncash`/`natcash` renvoient `503` tant que non configurés |

## Comptes & sécurité

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/logout` | Révoque la session courante |
| `POST` | `/api/auth/password` | Change le mot de passe (`currentPassword`, `newPassword`) et révoque les autres sessions |
| `GET` / `DELETE` | `/api/auth/sessions` | Liste les appareils / révoque `{id}` ou `{all:true}` |
| `POST` | `/api/auth/mfa/setup` | Génère un secret TOTP non activé + URI `otpauth://` |
| `POST` | `/api/auth/mfa/enable` | Active le MFA (`secret`, `code`) |
| `POST` | `/api/auth/mfa/disable` | Désactive le MFA (`code`) |
| `POST` | `/api/auth/verification-token` | Émet un jeton de test (`delivered:false` ; aucun SMTP intégré) |
| `POST` | `/api/auth/verify-email` | Consomme un jeton (`token`) |

## Portefeuilles, change et dépôts

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/wallet` | Soldes disponibles/réservés HTG/USD, taux actif, frais et écritures |
| `POST` | `/api/exchange/quote` | Fige un devis HTG→USD 15 min (`amountHtgMinor`) ; `503 rate_unavailable` sans taux admin |
| `POST` | `/api/exchange/convert` | Exécute un devis (`quoteId`) par écritures atomiques ; interdit la réutilisation |
| `GET` / `POST` | `/api/deposits` | Liste / crée une demande (`provider`, `amountHtgMinor`, `idempotencyKey`, `phone?`) ; `503 provider_not_configured` si le prestataire n’est pas activé |

## Cartes & paiements

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/cardholder` | Crée le profil émetteur (identité, adresse, `acceptTerms`) |
| `POST` | `/api/cards` | Émet une carte `reusable` / `single_use` avec plafonds en centimes |
| `PATCH` / `DELETE` | `/api/cards/:id` | Gel/réactivation, plafonds, annulation définitive |
| `POST` | `/api/cards/:id/reveal` | Révèle coordonnées + CVC (30 s, `no-store`, step-up MFA) |
| `POST` | `/api/simulate` | Paiement fictif (démo) ou autorisation de test Stripe ; désactivé en `stripe_live` |
| `GET` | `/api/transactions/export?format=csv\|pdf` | Export CSV ou PDF filtrable (`q`, `cardId`, `status`, `refunds`) |

## Notifications, KYC et assistance

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` / `PATCH` | `/api/notifications` | Liste + `unreadCount` / marque comme lu (`{id}` ou `{all:true}`) |
| `GET` / `PUT` | `/api/notifications/preferences` | Préférences (`payments`, `security`, `lowBalance`, `lowBalanceThresholdMinor`) |
| `GET` / `POST` | `/api/kyc` | Statut du dossier / dépôt chiffré `pending_review` (aucune vérification automatisée) |
| `POST` | `/api/support` | Enregistre un ticket localement (aucun canal humain configuré) |

## Administration (rôle `admin`)

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/admin/overview` | Réconciliation, comptes système, KYC, tickets, conformité, audit |
| `POST` | `/api/admin/fx-rates` | Configure le taux (`rateMicro`, `source`, `marginBps`) |
| `POST` | `/api/admin/fees` | Configure un tarif (`code`, `label`, `amountMinor`, `percentBps`, `currency`) |
| `POST` | `/api/admin/adjustments` | Ajustement par écriture ledger obligatoire (`userId`, `currency`, `amountMinor`, `direction`, `reason`) |

## Idempotence et ledger

- Toute écriture financière passe par `postTransfer` ou `postFxConversion` dans une transaction ACID (`BEGIN IMMEDIATE` sur SQLite, `SERIALIZABLE` sur PostgreSQL), avec `idempotency_key` unique et exactement deux écritures immuables (`DEBIT` / `CREDIT`).
- Vérification d’intégrité : `pnpm db:verify` (ou `reconcileLedger()`), également exposée dans `/admin` et `/statut`.
- Les montants sont toujours des entiers en unité minimale (centimes HTG / USD) ; aucun flottant n’est stocké.

## Spécification machine-readable

`openapi.json` à la racine du dépôt décrit les schémas et les réponses principales (OpenAPI 3.1).
