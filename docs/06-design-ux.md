# 06 — Design et expérience utilisateur

L'ambition est un outil **remarquable** : beau, rare, et si intuitif qu'on n'a pas besoin de formation. Le design visuel (identité, palette, typographie, maquettes des écrans clés) est produit dans une **étape dédiée** et livré ensuite dans `docs/design/`.

**Le design est livré** (16/12/2026) : direction « Le mouvement d'abord », aux couleurs d'ODS, dans `docs/design/` (lire `docs/design/README.md`). Il est appliqué à l'application : tokens définitifs, polices auto-hébergées, composants signature (`apps/web/src/components/signature/` : `PictoMeteo`, `BarreAvancement`, `Delta`, `ChangementMeteo`, `PlaqueCode`, `Logo`) et `ModeProjection` pour l'écran de réunion, toujours sombre. Les composants continuent de respecter **strictement** le contrat de tokens ci-dessous.

---

## Principes d'expérience

1. **Ce qui a changé passe avant le reste.** Partout où c'est pertinent, on montre le mouvement (`80 % → 98 %`, `Vert → Rouge`, `+31 j`) et pas seulement la valeur actuelle. C'est la signature visuelle de PILOT DPI.
2. **On voit tout de suite ce qui demande de l'attention.** Gravité encodée par la forme **et** la couleur (pastille, bandeau, icône), jamais par la couleur seule.
3. **Deux minutes pour mettre à jour une fiche.** Formulaire pré-rempli, valeurs précédentes visibles, « Rien de nouveau » en un clic, enregistrement sans friction.
4. **Zéro saisie inutile.** Valeurs par défaut intelligentes : échéance « prochaine réunion », responsable du projet proposé, date du jour.
5. **Rien ne se perd.** Enregistrement automatique en réunion, brouillons conservés, confirmation avant toute action irréversible (clôture, envoi du compte rendu).
6. **Projetable.** L'écran de réunion se lit à 3 mètres : grands chiffres, contrastes forts, mode plein écran.
7. **Rapide même avec une connexion moyenne.** Pages chargées à la demande, squelettes de chargement plutôt que des écrans blancs, pas d'image décorative lourde.
8. **Clavier d'abord pour le coordinateur.** Raccourcis en réunion, recherche `Ctrl+K`, focus toujours visible.

## Langage visuel des états (sens fixé, apparence à définir)

| Sens | Usage |
|---|---|
| Météo Vert / Orange / Rouge | État d'un projet. Ces trois couleurs sont **réservées** à la météo et à la gravité. Elles ne servent jamais de décoration ni d'accent de marque. |
| Accent de marque | Actions principales, sélection, liens. Distinct des couleurs de météo. |
| Progression (avancement) | Barre ou anneau. Le recul doit être visible (marque de la valeur précédente). |
| Nouveau | Badge distinct des météos |
| Delta positif / négatif | Signe, flèche et couleur, avec le vrai signe moins (−) |

## Contrat de tokens (`apps/web/src/design/tokens.css`)

Tous les composants utilisent **uniquement** ces variables. Les variables de shadcn/ui (`--background`, `--primary`…) sont déclarées dans le même fichier et pointent vers ces tokens.

```css
:root {
  /* Couleurs de base */
  --couleur-fond; --couleur-surface; --couleur-surface-2; --couleur-bordure;
  --couleur-texte; --couleur-texte-doux; --couleur-texte-inverse;
  --couleur-accent; --couleur-accent-doux; --couleur-accent-texte;

  /* Sémantique (réservée) */
  --meteo-vert; --meteo-vert-fond;
  --meteo-orange; --meteo-orange-fond;
  --meteo-rouge; --meteo-rouge-fond;
  --couleur-nouveau; --couleur-nouveau-fond;
  --delta-hausse; --delta-baisse;

  /* Typographie */
  --police-titre; --police-texte; --police-chiffres;
  --taille-xs; --taille-s; --taille-m; --taille-l; --taille-xl; --taille-2xl; --taille-affiche;

  /* Formes et espaces */
  --rayon-s; --rayon-m; --rayon-l;
  --ombre-1; --ombre-2;
  --espace-1 … --espace-10;

  /* Mouvement */
  --duree-rapide; --duree-normale; --courbe-standard;
}
/* Thème sombre : mêmes noms, redéfinis sous [data-theme="dark"] et prefers-color-scheme */
```

Valeurs définitives : `docs/design/tokens.css`, copié dans `apps/web/src/design/tokens.css`. Nouveaux tokens : `--couleur-bordure-forte`, `--couleur-texte-faible`, `--couleur-accent-survol`, `--couleur-marque*` (logo uniquement), `--couleur-navigation*`, `--meteo-x-texte`, `--delta-ancienne-valeur`, `--taille-legende`, `--interlettrage-*`, `--rayon-pilule`, `--anneau-focus`, `--cible-tactile`.

Règles d'usage (détail dans `docs/design/README.md`) :

- `--meteo-x` colore les **pictogrammes**, barres et traits, **jamais du texte** ; le texte posé sur `--meteo-x-fond` utilise `--meteo-x-texte` (classes `text-meteo-x-texte`).
- L'orange ODS (`--couleur-marque*`) ne sert **qu'au logo** : jamais un bouton, un badge ou un état.
- Chiffres, codes projet, dates et écarts en `--police-chiffres` (classe `chiffres`) ; espace fine insécable avant `%` ; vrai signe moins « − ».
- Étiquettes de section en capitales : classe `etiquette`.

## Exigences non négociables

- **Accessibilité** : contraste AA minimum ; navigation complète au clavier ; libellés sur tous les champs ; respect de `prefers-reduced-motion`.
- **Responsive** : de 360 px (téléphone) à l'écran de projection. Mise à jour de fiche et « Mes actions » parfaitement utilisables sur mobile. Écran de réunion optimisé pour un ordinateur ou une projection.
- **Thèmes clair et sombre**, avec un sélecteur et le thème système par défaut.
- **États prévus pour chaque écran** : chargement (squelette), vide (avec l'action à faire, par exemple « Aucune réunion planifiée · Planifier »), erreur (ce qui s'est passé et comment réessayer).
- **Chiffres en `tabular-nums`** dans les tableaux et les compteurs (classe `chiffres`).
- **Écran de réunion toujours en thème sombre** (`data-theme="dark"`, composant `ModeProjection`), quel que soit le thème choisi.

## Ton des textes

- Français simple, phrases courtes, vouvoiement neutre ou formulations impersonnelles (« Mettre à jour », « Aucune action en retard »).
- Les boutons disent exactement ce qu'ils font : « Clôturer la réunion », « Envoyer à 18 participants ».
- Messages d'erreur : ce qui ne va pas et comment corriger (« Un projet au rouge doit avoir au moins une action ouverte. Ajoutez une action ci-dessous. »).
- Pas de jargon technique dans l'interface : on dit « fiche », pas « enregistrement » ; « photo de la réunion », pas « snapshot ».

## Livrables attendus de l'étape Design

- Direction visuelle (palette clair et sombre, typographie, iconographie, mouvement)
- `tokens.css` définitif
- Maquettes de 4 écrans clés : Tableau de bord · Écran de réunion · Fiche projet avec son panneau de mise à jour · Mes actions (mobile)
- Gabarit du compte rendu (HTML et PDF)
- Gabarit des e-mails
