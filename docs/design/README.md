# Design PILOT DPI — « Le mouvement d'abord »

Livrable de l'étape Design (16/12/2026), validé par Bachir. Ce dossier complète `docs/06-design-ux.md` (principes et contrat de tokens) : ici, la direction visuelle définitive et les maquettes des écrans clés.

| Fichier | Contenu |
|---|---|
| `tokens.css` | **Tokens définitifs.** Remplacent `apps/web/src/design/tokens.css`. |
| `captures/*.png` | Rendu des 5 planches, avec les vraies polices |
| `maquettes/*.dc.html` | Source des planches : structure, espacements et tailles exacts, en styles en ligne. C'est une **référence de mise en page**, pas du code à copier : dans l'application, tout passe par les tokens. |

Maquettes : `direction-visuelle` · `ecran-de-reunion` (mode projection) · `tableau-de-bord` · `fiche-projet` (avec le panneau de mise à jour ouvert) · `mes-actions-mobile` (390 px).

Toutes les données des maquettes sont **fictives**.

---

## 1. L'idée

L'outil existe pour montrer **ce qui a changé** depuis la dernière réunion. Le design en fait sa signature : partout où c'est utile, on montre l'avant, l'après et l'écart, pas seulement la valeur du jour.

## 2. Couleurs (couleurs d'ODS)

| Rôle | Token | Clair | Usage |
|---|---|---|---|
| Bleu nuit ODS | `--couleur-texte`, `--couleur-navigation` | `#212857` | Texte, titres, barre latérale, bannière de réunion |
| Bleu ODS vif | `--couleur-accent` | `#3647BA` | Boutons principaux, liens, sélection, hausse du delta |
| Orange ODS | `--couleur-marque`, `--couleur-marque-logo` | `#E99949`, `#F39221` | **Logo et identité uniquement** |
| Fond | `--couleur-fond` | `#F2F4F7` | Fond des pages |

**Règle stricte : l'orange ODS n'est jamais un bouton, un badge ou un état.** Dans l'application, l'orange veut dire « météo orange, vigilance ». Un bouton orange brouillerait ce message.

La météo garde ses propres couleurs, plus soutenues que celles de la marque :

| Météo | Pictogramme | `--meteo-x` (forme) | `--meteo-x-texte` sur `--meteo-x-fond` |
|---|---|---|---|
| Vert | **cercle** | `#1E8E5A` | `#136B43` sur `#E3F4EB` |
| Orange | **triangle** | `#CC6A12` | `#95520F` sur `#FBEEDD` |
| Rouge | **losange** | `#D2373C` | `#A8242A` sur `#FBE3E3` |

- La **forme** est obligatoire à côté de la couleur : elle reste lisible pour un daltonien et en noir et blanc.
- `--meteo-x` sert aux pictogrammes, barres et traits, **jamais au texte** (contraste insuffisant). Le texte utilise `--meteo-x-texte`.
- « Nouveau » : `--couleur-nouveau` (bleu canard), badge en capitales `NOUVEAU`.

## 3. Typographie

| Rôle | Police | Token |
|---|---|---|
| Titres | **Familjen Grotesk** 600, interlettrage −0,02 em | `--police-titre` |
| Texte | **Geist** 400 / 500 / 600 | `--police-texte` |
| Chiffres, codes projet, dates, deltas | **Geist Mono**, chiffres tabulaires | `--police-chiffres` |

- **Auto-hébergées** : paquets npm `@fontsource-variable/familjen-grotesk`, `@fontsource-variable/geist` et `@fontsource-variable/geist-mono`, importés dans le web. Aucun appel à Google Fonts en production.
- Échelle : légende 11 · xs 13 · **s 15 (texte courant)** · m 17 · l 22 · xl 28 · 2xl 40 · affiche 64.
- **Espace fine insécable (U+202F) avant `%`** : `98 %`. En police monospace, une espace normale crée un trou disgracieux.
- Le signe moins est le vrai « − » (U+2212), jamais le tiret `-`.
- Étiquettes de section en capitales : `--taille-legende` ou `--taille-xs`, graisse 600, interlettrage `--interlettrage-capitales`, couleur `--couleur-texte-doux`.

## 4. Composants signature

À créer une fois dans `apps/web/src/components/` et à réutiliser partout.

### `PictoMeteo`
Un SVG de 14 px par défaut, taille réglable : cercle (vert), triangle (orange), losange (rouge), rempli de `--meteo-x`. `aria-hidden` quand le libellé est écrit à côté, sinon `role="img"` + `aria-label="Météo rouge"`.

### `BarreAvancement`
- Piste : `--couleur-surface-2`, hauteur 10 px, rayon pilule.
- **Hausse** : remplissage `--couleur-texte` jusqu'à l'ancienne valeur, puis segment `--delta-hausse` jusqu'à la nouvelle. Trait vertical de 2 px en `--delta-ancienne-valeur` à l'ancienne valeur, qui dépasse de 4 px en haut et en bas.
- **Recul** : remplissage jusqu'à la nouvelle valeur, puis hachures `--delta-baisse` / `--meteo-rouge-fond` jusqu'à l'ancienne, et trait vertical en `--delta-baisse` à l'ancienne valeur.
- Sans ancienne valeur (nouveau projet) : barre simple.
- Libellé au-dessus, en `--police-chiffres` : `80 → 98 % +18`, ou `99 → 95 % −4` en `--delta-baisse`.

### `Delta`
Badge ou texte en `--police-chiffres` : `+18` en `--delta-hausse`, `−4` en `--delta-baisse`. Pour une date : `+31 j` en badge `--meteo-orange-fond` / `--meteo-orange-texte`.

### `ChangementMeteo`
`[picto ancien] Vert → [picto nouveau] Rouge`. L'ancien libellé est barré et atténué. Fond du badge = fond de la nouvelle météo.

### `PlaqueCode`
Code projet (`P001`) en `--police-chiffres` 600, bordure 1,5 px `--couleur-texte`, rayon `--rayon-s`, fond transparent. C'est l'identifiant visuel d'un projet partout dans l'application.

### Boutons
- Principal : fond `--couleur-accent`, texte `--couleur-accent-texte`, rayon `--rayon-m`, hauteur ≥ 44 px, graisse 600.
- Secondaire : fond `--couleur-surface`, bordure 1,5 px `--couleur-bordure-forte`.
- Discret : texte `--couleur-accent`, sans fond (« + Action »).
- Focus visible : `--anneau-focus` sur tous les éléments interactifs.

### Cartes
Fond `--couleur-surface`, bordure 1 px `--couleur-bordure`, rayon `--rayon-l`, sans ombre. On ne met jamais de bordure colorée à gauche d'une carte.

## 5. Écrans

- **Navigation** : barre latérale `--couleur-navigation` avec le logo (carré bleu nuit et courbe montante en `--couleur-marque-logo`), les entrées avec leurs compteurs, et l'utilisateur en bas. Sur téléphone, barre d'onglets en bas (voir `mes-actions-mobile`).
- **Tableau de bord** : bannière de la prochaine réunion, 4 chiffres clés cliquables, « À regarder en premier » (picto, plaque, titre, raison, niveau), avancement moyen, charge par personne.
- **Écran de réunion** : **toujours en thème sombre** (`data-theme="dark"` sur cet écran), pour la projection. Ordre de passage à gauche, projet en cours au centre avec changement de météo, 3 tuiles (avancement, fin prévue, ouvert) en grands chiffres, fait marquant en 20 px, deux zones de saisie, décisions et actions, puis « Traité · Projet suivant → » en bas à droite.
- **Fiche projet** : en-tête (plaque, statut, météo depuis quand, dernière mise à jour), barre d'avancement avec delta, onglets, frise des jalons. Le panneau « Mettre à jour ma fiche » s'ouvre à droite (plein écran sur téléphone). Chaque champ rappelle la valeur de la dernière réunion. RG-07 s'affiche sur place : passer au rouge ouvre la saisie d'une action.
- **Mes actions** (mobile d'abord) : groupes En retard, Cette semaine, Plus tard ; case à cocher de 26 px dans une zone tactile de 44 px ; « Faite à l'instant · Annuler ».

## 6. À ne pas faire

- Pas d'orange ODS sur un bouton, un badge ou un état.
- Pas de vert, d'orange ou de rouge pour décorer.
- Pas de dégradés, pas d'emoji, pas de bordure colorée à gauche des cartes.
- Pas de couleur, de taille ni de police en dur dans les composants : uniquement des tokens (règle d'or n° 6).
- Pas de faux contenu : les états vides disent ce qu'il faut faire (« Aucune réunion planifiée · Planifier »).
