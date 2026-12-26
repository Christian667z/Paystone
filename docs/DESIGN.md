# Système de design PAYSTONE

## Identité

| Rôle | Token | Hex | Usage |
| --- | --- | --- | --- |
| Bleu nuit | `night` / `night-deep` / `night-soft` / `night-light` | `#142438` / `#0d1927` / `#1b2f47` / `#243c57` | Fonds, surfaces, profondeur |
| Or champagne | `gold` (300) + échelle 50–900 | `#D9C18E` | Accent principal, CTA, montants mis en avant, statuts actifs |
| Blanc ivoire | `ivory` | `#F5F2EA` | Texte principal, bordures claires, surfaces secondaires |
| Gris ardoise | `slate` / `slate-light` / `slate-dark` | `#657487` / `#8b98a8` / `#4a5768` | Métadonnées, bordures discrètes, icônes secondaires |

Contrastes vérifiés : or `#D9C18E` sur nuit `#142438` ≈ **8,7:1** (AA/AAA) ; ivoire `#F5F2EA` sur nuit ≈ **13:1**. Les textes de corps utilisent `text-ivory/55` à `text-ivory/70` (jamais `slate` pour du texte important).

## Typographie

Police système empaquetée via `--font-sans` / `--font-mono` dans `globals.css` pour fonctionner hors ligne. Pour une police de marque : déposer les `.woff2` dans `public/fonts/` et déclarer `@font-face` dans `globals.css` (aucune dépendance à `next/font/google`, ce qui garantit un build 100 % hors ligne).

Échelle : `text-[11px]` eyebrow uppercase tracking `[0.2em]` · `text-sm` corps · `text-base` titres de section · `text-2xl`/`text-3xl`/`text-4xl` titres de page et hero (tracking négatif `-0.03em`) · `font-mono tabular-nums` pour tous les montants, soldes et identifiants.

## Espacement, rayons, surfaces

- Grille : `max-w-7xl` (dashboard), `max-w-4xl` (pages publiques), `max-w-5xl` (en-têtes publics).
- Cartes : `rounded-2xl` (`16px`) avec `border border-ivory/[0.08] bg-ivory/[0.025]` ; panneaux hero `rounded-[2rem]`.
- Boutons : `rounded-full`, variantes `primary` (or + texte nuit), `secondary` (ivoire), `outline`, `ghost`, `danger`, `gold-outline`.
- Profondeur : `shadow-panel`, `shadow-gold-sm`, halos radiaux or à faible opacité.

## Mouvement

Transitions `duration-200`, animations `floaty`, `pulse-soft`, `glow-drift`, `shimmer` et `card-sheen`. `@media (prefers-reduced-motion: reduce)` désactive toutes les animations décoratives.

## Composants clés

- `PaystoneMark` / `PaystoneLogo` : logo transparent or champagne (aucun fond noir).
- `VirtualCard` / `InteractiveVirtualCard` : carte 1.586:1 responsive en `cqw`, reflet champagne au survol, recto/verso interactif sur la fiche détail, overlays gelée/annulée/utilisée.
- `Button`, `Input`, `Label`, `Select`, `FieldError`, `FormAlert`, `Dialog`, `Badge`, `CardStatusBadge`, `TransactionRow`, `Skeleton`, `EmptyState`, `AnimatedBalance`, `NotificationBell`.

## Accessibilité

-Focus visible `ring-2 ring-gold/60 ring-offset-2 ring-offset-night-deep` sur tous les éléments interactifs.
- `aria-label` sur les cartes, boutons iconiques et filtres ; `role="dialog"` / `aria-modal` sur les dialogues ; `aria-live` géré par Sonner.
- Navigation clavier complète, `prefers-reduced-motion` respecté, contrastes ≥ 4,5:1 pour le texte courant.

## Règle d’honnêteté produit

Aucun écran ne simule un service financier non connecté : les modules non activés (MonCash, NatCash, Freda Pay, recharge carte, KYC vérifié, SMTP) affichent explicitement leur statut et les prérequis. Le logo, les illustrations et les chiffres affichés doivent toujours refléter l’état réel du système.
