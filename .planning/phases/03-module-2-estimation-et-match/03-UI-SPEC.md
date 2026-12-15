---
phase: "03"
slug: "module-2-estimation-et-match"
status: approved
reviewed_at: "2026-12-11"
shadcn_initialized: false
preset: none
created: "2026-12-11"
---

# Phase 03 — UI Design Contract

> Contrat visuel et d'interaction de la phase 3 : le module 2, en deux sections de la page unique, `#estimation` (historique simulé, naïf contre EM, étape E, courbe de log-vraisemblance, répétitions) et `#match` (meilleure réponse de J2 à l'estimation, match contre Nash et l'oracle). Généré par gsd-ui-researcher, vérifié par gsd-ui-checker (7/7, 2026-12-11).
>
> **Ce contrat étend 02-UI-SPEC.md (approuvé le 2026-12-08), lui-même extension de 01-UI-SPEC.md, et ne les redéfinit pas.** Tout ce qui n'est pas dit ici est hérité tel quel : jetons de `web/src/styles/tokens.css` (relus le 2026-12-11, inchangés), échelle d'espacement, quatre tailles et deux graisses, palette, `Frac`, bandeau fixe, cibles de 44 px, anneau de focus, conteneurs de tableaux défilants, `PlayerControls`, mouvement réduit, règle « couleur jamais seule ».
>
> Convention de lecture : **[contexte]** = décision verrouillée de 03-CONTEXT.md (D-01 à D-14) ; **[phase 1]** / **[phase 2]** = règle héritée ; **[choix Claude]** = valeur choisie ici dans la latitude laissée (aucune question posée à l'utilisateur : tout ce qui n'était pas verrouillé reçoit un défaut cohérent avec la phase 2) ; **[plan]** = point que le plan du moteur ou de l'interface doit respecter ou mesurer.
>
> Principe directeur (valeur centrale du projet) : une animation, une courbe ou un nombre faux ou approximatif sans le dire serait pire que pas d'animation. Cette phase introduit **un risque nouveau** : pour la première fois, la page affiche côte à côte des **fractions exactes** (vraie CPD, espérances) et des **nombres en virgule flottante ou aléatoires** (estimations naïve et EM, poids de l'étape E, moyennes observées, intervalles de confiance). Donc : (1) toute valeur flottante passe par un unique composant `Flt` qui la rend visiblement différente d'une fraction (voir « Exact ou flottant ») ; (2) toute valeur exacte passe par `Frac` ; (3) un paramètre sans donnée n'est jamais un nombre ; (4) chaque graphique est une illustration d'un tableau HTML qui porte toutes les valeurs ; (5) la couleur n'est jamais le seul signal ; (6) tout se fait au clavier ; (7) la préférence « mouvement réduit » est respectée ; (8) 390 px reste utilisable ; (9) aucun résultat périmé n'est affiché sans le dire.

---

## Couverture des exigences

| Exigence | Où le contrat la satisfait |
|----------|----------------------------|
| EST-01 profil de J1, nombre de donnes, stratégie de J2 de l'historique | `#est-reglages` : `SetupPanel` (profils, six curseurs de J1 au douzième, six curseurs de J2, nombre de donnes) |
| EST-02 parcourir l'historique, cartes cachées comprises | `#est-historique` : `HistoryBrowser` paginé, filtre « carte cachée », option « vraie carte » |
| EST-03 naïf, EM, vraie CPD, mains informatives | `#est-comparaison` : `EstimateTable` + `EstimatePlot` (losange / carré creux / disque) |
| EST-04 courbe de log-vraisemblance, critère d'arrêt | `#est-em` : `EmCurve` pilotée par `PlayerControls` (préfixe `em`), arrêt ou « non convergé » marqué |
| EST-05 étape E : main cachée en complétions pondérées | `#est-etape-e` : `EStepPanel`, poids flottants qui somment à 1, calculés aux paramètres de l'itération affichée |
| EST-06 répéter 100 à 500 fois | `#est-repetitions` : `RepetitionPlot` (nuage de points par taille d'historique) + tableau de statistiques |
| EST-07 meilleure réponse à la CPD estimée, « indifférent » | `#match-reponse` : `BestResponseTable`, même composant de décision que le calculateur |
| EST-08 match, espérances exactes, IC, écart à Nash | `#match-partie` : `MatchTable`, `GainCurve`, `DealBrowser`, `DealDetail` |
| WEB-05 graine visible et rejouable | `SeedField` : champ, « Nouveau tirage », flux aléatoires séparés, rappel dans `#match` |
| WEB-06 / WEB-08 (hérités) | Courbe EM pilotée par le lecteur de phase 2 ; clavier, mouvement réduit, couleur non seule : sections dédiées |

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none **[phase 1]** (pile Svelte 5 + Vite + TypeScript ; shadcn/ui est réservé à React ; aucun paquet npm ajouté en phase 3 : les graphiques sont du SVG fait main, ensemble verrouillé par le plan 01-01) |
| Preset | not applicable |
| Component library | none : composants Svelte 5 maison, CSS à portée de composant, jetons en propriétés CSS personnalisées **[phase 1]** |
| Icon library | none : SVG en ligne fait main (viewBox 24, trait 2 px `currentColor`, extrémités arrondies, `aria-hidden="true"`). Nouvelles icônes de la phase : œil barré (carte cachée), tiret cerclé (aucune donnée), losange, carré, disque, triangle (marqueurs de légende, mêmes formes que dans les graphiques), page précédente, page suivante, interrupteur (option « vraie carte »), dé (nouveau tirage), croix (annuler) |
| Font | pile système, `font-variant-numeric: tabular-nums` **[phase 1]** |
| Jetons | `web/src/styles/tokens.css`. **Aucune nouvelle couleur, aucun nouveau jeton de durée.** Un jeton de gabarit est ajouté : `--chart-marker: 8px` (côté ou diamètre d'un marqueur de graphique) |
| Thème | clair uniquement **[phase 1]** |
| Component inventory | `Tool: none` : aucun système de composants installé, donc rien à énumérer côté bibliothèque. Les composants maison **existants** sont énumérés, avec leur provenance (`ls web/src/ui/*.svelte | wc -l`, 26 composants, svelte@5.60.2, 2026-12-11), dans « Composants réutilisés (existants) » ; les composants **à écrire** sont dans « Nouveaux composants ». Liste non exhaustive, jamais une liste fermée |

---

## Spacing Scale

Échelle héritée, multiples de 4 uniquement : xs 4 · sm 8 · md 16 · lg 24 · xl 32 · 2xl 48 · 3xl 64.

Usage propre à la phase 3 :

| Token | Usage dans le module |
|-------|----------------------|
| xs 4px | écart icône-libellé, écart entre marqueur de légende et son texte, indices `<sub>` |
| sm 8px | écart entre pastilles, padding des cellules de tables, écart entre un graphique et sa légende |
| md 16px | padding des blocs et des cadres de graphique, marge latérale de page sur téléphone, écart entre champs de réglage |
| lg 24px | écart entre blocs d'une sous-section |
| xl 32px | écart entre les deux colonnes à partir de 960 px ; écart entre sous-sections sur téléphone |
| 2xl 48px | écart entre sous-sections à partir de 640 px ; écart entre les deux sections `#estimation` et `#match` |
| 3xl 64px | inchangé (bas de page) |

Exceptions (toutes multiples de 4) :
- Cible tactile minimale **44 px** pour : pastilles (profil, nombre de donnes, filtre, paramètre, nombre de répétitions, taille du match), curseurs de J1 et de J2, curseur d'étape, curseur de donne, boutons de page, bouton « Nouveau tirage », champ de graine, interrupteur « vraie carte », boutons « Voir l'étape E », « Ouvrir la donne », « Répéter l'expérience », « Arrêter le calcul », bascule du tableau des itérations, liens de la navigation interne.
- Gabarits des graphiques SVG (largeur de `viewBox` toujours **360**, comme les figures de phase 2, donc texte ≥ 14 px à 390 px ; largeur 100 %, max 560 px) : `EstimatePlot` `0 0 360 240` ; `EmCurve` `0 0 360 240` ; `RepetitionPlot` `0 0 360 288` ; `GainCurve` `0 0 360 264`. Marge gauche des graphiques 48 px (noms de paramètres, de méthodes), marge basse 28 px (axe).
- Marqueurs : **8 px** de côté ou de diamètre (`--chart-marker`) ; trait des séries 2 px, série d'emphase 3 px ; quadrillage 1 px `--border`.
- Barre de découpage de l'étape E : hauteur 8 px, rayon 4 px (précédent : barres de taille de phase 2).
- Tables : hauteur maximale 320 px avec défilement vertical interne et en-tête collant, dans un conteneur `role="region" tabindex="0"` **[phase 2]** ; les tables larges (comparaison, match, donnes) défilent en horizontal à 390 px, **première colonne collante** (fond `--surface`, filet droit 1 px).
- Filets : 1 px (séparateurs, quadrillage) ; 2 px (bordure d'élément actif, de badge, de focus) ; 3 px (bordure active de ligne ou de marqueur courant).
- `scroll-margin-top: 76px` s'applique à toutes les `<section id>` du module, sous-sections comprises. Points de rupture inchangés : 480, 640, 960.

---

## Typography

Exactement **quatre tailles et deux graisses**, héritées : Body 16/400 (interligne 1,5) · Label 14/400 et 14/600 (1,4) · Heading 20/600 (1,2) · Display 28/600 (1,2). Aucune taille ni graisse nouvelle. **L'italique n'est pas une graisse** : il est utilisé comme marque des valeurs flottantes (voir « Exact ou flottant »).

| Élément | Taille / graisse |
|---------|------------------|
| `<h2>` des deux sections (`est.title`, `mt.title`) | Heading 20/600 |
| `<h3>` de sous-section | 16/600 |
| `<h4>` de bloc (réglages de J1, de J2, tableau des itérations…) | Label 14/600 |
| Phrases de la page, légendes d'étape de l'EM, lectures calculées | Body 16/400 |
| Notations des en-têtes (`θ_V`, `φ_D`, `q`), notes, légendes de graphique, textes de marqueurs, badges (« exact », « ≈ flottant ») | Label 14/400 ; badges, en-têtes de colonne et noms de séries en 14/600 |
| **Valeur focale de `#match`** : gain exact de l'EM sur Nash (`mt-focal`) | Display 28/600 (le `Frac` hérite de la taille du conteneur) |
| Nombres des tables (Frac, Flt, entiers) | Body 16/400 ; 16/600 pour la ligne de total et pour le poids de l'étape E. Le gras ne désigne jamais la « meilleure » valeur d'une colonne (il ne classe pas) |
| Texte SVG (noms de paramètres, méthodes, tailles, graduations) | 14/400 ; noms de séries et étiquettes directes 14/600 ; viewBox de 360 de large |

Règles propres :
- Indices : mêmes règles qu'en phase 2 (`<sub>` à `--size-label`, `withSubscripts` de `web/src/ui/notation.ts`). Les noms de paramètres sont des **symboles indépendants de la langue** : `θ_V`, `θ_D`, `θ_R` (J1 mise) et `φ_V`, `φ_D`, `φ_R` (J1 suit après un check suivi d'une mise de J2) **[phase 1]**. La **graphie « chapeau » n'est pas utilisée** (un `θ̂` combinant se rend mal selon les polices) : une estimation se distingue de la vraie valeur par sa colonne, son marqueur et son badge, jamais par un accent combinant.
- Puissances de dix (critère d'arrêt, gains minuscules) : `<sup>` forcé à `--size-label`, produit par `formatSci` (voir `Flt`).
- Signe moins U+2212 ; séparateur de milliers : espace fine insécable en français, virgule en anglais ; séparateur décimal selon la langue (`format.ts`).

---

## Color

Répartition 60 / 30 / 10 **[phase 1]**, inchangée. **Aucune couleur n'est ajoutée.**

| Role | Value | Usage dans le module |
|------|-------|----------------------|
| Dominant (60 %) | `--bg #FAF9F6`, `--surface #FFFFFF` | fond de page, cellules de tables |
| Secondary (30 %) | `--panel #EFF2F6`, `--border-strong #6F7A8C` | fond des graphiques SVG et des blocs de réglage, en-têtes de tables, cartes cachées dans l'historique |
| Accent (10 %) | `--accent #1D5FD1`, `--accent-soft #E4EDFB` | voir la liste réservée ci-dessous |
| Destructive | `--destructive #B42318` | **non utilisé** : aucune action destructive (« Nouveau tirage » et « Répéter » remplacent des résultats que la graine permet de recalculer ; rien n'est perdu ; aucune confirmation) |

**Accent reserved for** (liste de phase 2 : les points 1 à 6 sont inchangés, le 7 est étendu, les 9 et 10 sont nouveaux **[choix Claude]**) :
1. l'état sélectionné des cartes de J2 et des jetons d'action de J1 ;
2. les pastilles cochées (profils, vitesse, **nombre de donnes, filtre de l'historique, paramètre affiché, nombre de répétitions, taille du match**), bordure 2 px + fond `--accent-soft` ;
3. remplissage et pouce des curseurs (`accent-color`), y compris les curseurs de J1, de J2, d'itération et de donne ;
4. l'anneau de focus clavier ;
5. les boutons primaires : `hand-analyse`, lecture/pause des animations **et `Répéter l'expérience`** ;
6. les liens du texte et de la navigation ;
7. l'élément « en cours » : **l'itération affichée sur la courbe EM** (trait vertical 3 px et marqueur) ;
8. (phase 2) l'accent n'est jamais utilisé pour un nombre, un titre, un badge de type ou un état de concordance ;
9. **la donne sélectionnée** : ligne de l'historique dont l'étape E est affichée, ligne du parcours de donnes ouverte (fond `--accent-soft`, bordure gauche 3 px, mot « affichée » en texte) ;
10. **le curseur de donne sur `GainCurve`** (trait vertical 3 px) ;
11. **les séries de graphiques n'utilisent jamais l'accent** (ni la série « EM », ni aucune autre) : seulement `--text`, `--text-muted` et `--border-strong` (voir « Graphiques ») ;
12. aucun autre usage.

Couleurs sémantiques :

| Role | Value | Usage |
|------|-------|-------|
| Success | `--success` / `--success-soft` | **non utilisé** dans le module |
| Warning | `--warning` sur `--warning-soft`, bordure `--warning-border` | **uniquement** le bloc `impossible` (étape E impossible, EM interrompu : `ImpossibleBlock`) et le bloc de bogue défensif `est.em.bug`. **Extension explicite de la liste héritée de 02-UI-SPEC.md**, qui ne couvrait que le bloc `impossible` et le bloc d'écart de concordance : `est.em.bug` suit le même principe que ce dernier (un bogue du simulateur est rendu visible, jamais masqué). **Pas** pour « périmé », « valeur de départ », « aucune donnée » : ces états sont neutres (texte + icône sur `--panel`) |

### Exact ou flottant : un langage visuel qui ne repose pas sur la couleur

Règle unique, **pilotée par le type de la valeur**, jamais par sa taille ou sa précision (WEB-07 : aucune valeur arrondie n'est présentée comme exacte). Trois types, distingués par le composant, l'italique (réservé aux flottants) et la bordure du badge ; le glyphe « ≈ » signifie seulement « valeur approchée » :

| Type | Objets | Rendu | Badge d'en-tête |
|------|--------|-------|-----------------|
| **exact** | vraie CPD de J1, CPD de J2, espérances exactes, marges de l'oracle, gains entiers d'une donne | `Frac` (fraction empilée ou décimale selon la bascule du bandeau ; « ≈ » si la décimale est tronquée) | glyphe « = » + `est.kind.exact`, bordure **pleine** 1 px |
| **flottant** | estimations naïve et EM, poids de l'étape E, vraisemblances, moyennes observées, écarts-types, biais, IC, log-vraisemblance, marges des stratégies préparées | `Flt` : **« ≈ » toujours en préfixe**, décimale uniquement (3 chiffres), **italique**, jamais de fraction empilée, **ne suit pas la bascule fraction/décimal** | glyphe « ≈ » + `est.kind.float`, bordure **pointillée** 2 px `--border-strong` |
| **effectif** | nombre de donnes, de mains informatives, de répétitions, itérations | entier localisé (`formatCount`), sans « ≈ » | aucun badge |

- **Le « ≈ » a le même sens dans les deux cas : « valeur approchée ».** Il est hérité des phases 1 et 2 (WEB-07 : la décimale tronquée d'une valeur exacte porte « ≈ », y compris dans `Frac`) et n'est pas modifié, pour ne pas changer un comportement livré. Un `Frac` en mode décimal peut donc afficher « ≈ 0,0556 » ; ce n'est pas un flottant. **La distinction exact / flottant ne repose pas sur le « ≈ »** mais sur trois marques cumulées : le **composant** (`Frac` ou `Flt`, visible dans `data-kind`), l'**italique** (réservé à `Flt`) et le **badge à bordure pointillée** de l'en-tête (contre bordure pleine pour l'exact).
- Un **badge de type** apparaît dans l'en-tête de chaque colonne ou de chaque bloc qui porte des flottants (le badge exact n'est mis que là où exact et flottant cohabitent : table de comparaison, table du match). La note `est.kind.float.note` est visible une fois par sous-section qui affiche des flottants.
- **Interdits** : une fraction empilée pour un flottant ; un flottant rendu sans « ≈ » ; un flottant « arrondi » à une fraction simple pour faire joli (0,5 reste « ≈ 0,500 ») ; comparer visuellement un exact et un flottant en les alignant dans la **même** cellule ; un flottant dans un `<title>` ou `aria-label` sans « environ » (le texte parlé suit `frac.approx`).
- Un **paramètre sans donnée** (`null`) est rendu par `Flt` comme **tiret cerclé + texte `est.nodata`**, jamais comme un nombre, un zéro ni un « NaN » **[contexte D-06]**. Dans un graphique, aucune marque n'est dessinée et le texte `est.nodata` figure sur la ligne.
- Un **écart entre un exact et un flottant** n'est jamais affiché comme une égalité : la différence est un flottant (`Flt`).
- **Valeur de départ** (D-06) : quand une décision de J2 s'appuie sur un paramètre sans donnée, la valeur 1/2 est affichée comme un `Frac` (c'est la valeur de départ de l'EM, exacte par définition), avec le texte `mt.br.start` et la marque « † » ; jamais comme une estimation.

### Graphiques (SVG fait main)

- Fond `--panel`, rayon 8 px, padding 16 px autour de la zone ; quadrillage 1 px `--border` ; axes 1 px `--border-strong` ; texte `--text-muted` (≥ 6:1 sur `--panel`, recalculé depuis `tokens.css`) sauf noms de séries en `--text`.
- Séries : **forme + trait + étiquette directe + légende HTML**, jamais teinte seule. Palette admise : `--text`, `--text-muted`, `--border-strong` (≥ 3:1 sur `--panel` pour les tracés). Les points d'un nuage ont une opacité de 0,6 (contraste ≥ 4:1 sur `--panel`) pour lire la densité ; la **forme** reste la marque.
- Encodage des séries (même grammaire sur toute la page) :

| Série | Marqueur (8 px) | Trait (courbes) |
|-------|-----------------|-----------------|
| vraie valeur / oracle | losange plein `--text` | plein 3 px |
| EM | disque plein `--text` | plein 2 px |
| naïf | carré creux (contour 2 px `--text-muted`) | pointillé court `2 4`, 2 px |
| Nash | triangle plein `--text-muted` | tirets `8 6`, 2 px |

  Les tirets et pointillés des graphiques **n'encodent que des séries** ; le trait tireté des **boîtes** (`raw`, phase 2) reste réservé aux masses non normalisées et n'est pas utilisé dans ce module.
- **Aucun nombre de donnée n'est écrit dans un SVG** : seuls des noms (paramètres, méthodes, stratégies), des mots traduits et des **graduations d'axe** (constantes du moteur formatées par `format.ts`) y figurent. Chaque valeur est dans une table HTML associée (`<table>` visible ou dépliable), et chaque graphique a `role="img"` + `aria-labelledby` (titre + `…chart.alt`).
- Aucun survol requis, aucune info-bulle : un graphique est une illustration, pas une commande.
- Contraste vérifié : `--text` sur `--panel` ≈ 12:1, `--text-muted` sur `--panel` ≈ 6,4:1, `--border-strong` sur `--panel` ≈ 3,6:1 (≥ 3:1 pour les tracés non textuels).

---

## Copywriting Contract

Chaque texte existe en français ET en anglais (WEB-02) ; les paramètres `{x}` sont identiques dans les deux langues (test de parité). **Aucun nombre du jeu n'est écrit dans un texte** : tailles, seuils (`{tol}`), graine maximale (`{max}`), tailles d'historique, valeurs estimées viennent du moteur ou des constantes exportées. Vocabulaire **[phase 1]** : Valet / Dame / Roi (EN Jack / Queen / King), « mise / check / suit / couche » (EN bet / check / call / fold), joueurs **J1 / J2** (EN **P1 / P2**). Typographie française : U+00A0 devant « : ; ? ! » et à l'intérieur des guillemets « … ».

| Element | Copy |
|---------|------|
| Primary CTA | FR : **Répéter l'expérience** (`est.rep.run`) — EN : **Repeat the experiment**. Seul bouton primaire nouveau (les autres actions du module sont des réglages ou des pastilles). Lecture de la courbe EM : `ctl.play` de phase 2 |
| Secondary CTA | **Nouveau tirage** / **New draw** (`est.seed.new`) ; **Arrêter le calcul** / **Stop the computation** (`est.rep.cancel`) pendant le calcul des répétitions |
| Empty state heading | Répétitions : **Pas encore de répétitions** / **No repetitions yet** (`est.rep.empty.title`). Étape E : **Rien à découper** / **Nothing to split** (`est.e.none.title`) |
| Empty state body | Répétitions : « Choisissez le nombre de répétitions, puis lancez l'expérience. Le calcul se fait dans votre navigateur et peut prendre quelques secondes. » Étape E : « Aucune donne de cet historique n'a de carte cachée. Choisissez un autre profil ou une autre stratégie de J2, ou changez la graine. » (`est.rep.empty.body`, `est.e.none.body`) |
| Error state | **Observation impossible** (`bayes.impossible.title`, clé de phase 1) suivie du corps propre (`est.e.impossible`, `est.em.error`) : le problème (aucune carte ne produit ces coups avec ces paramètres) et la sortie (changer l'itération affichée, le profil de J1 ou la graine). Aucune division par zéro, aucun repli uniforme, jamais « NaN ». Second état d'erreur, défensif : `est.em.bug` (la log-vraisemblance a baissé : bogue du simulateur) |
| Destructive confirmation | Aucune action destructive, aucune confirmation. « Nouveau tirage » et « Répéter » remplacent des résultats recalculables depuis la graine ; la zone de statut annonce le remplacement (`est.status.*`) |

### Catalogue bilingue

« (nouvelle) » = clé à ajouter à `fr.ts` et `en.ts`. Les clés des phases 1 et 2 réutilisées ne sont pas répétées : `action.*`, `card.*`, `profile.*.name`, `profile.*.why`, `table.j1`, `table.j2`, `bayes.impossible.title`, `frac.*`, `out.p2.group`, `out.p2.call`, `out.p2.bet`, `out.p2.nash`, `out.p2.isnash`, `ctl.*`, `fig.legend.title`. Toutes les clés suivantes sont nouvelles.

**Navigation et sections**

| Clé | Français | English |
|-----|----------|---------|
| `nav.estimation` | Estimation | Estimation |
| `nav.match` | Match | Match |
| `est.title` | Estimation : apprendre J1 depuis un historique | Estimation: learning P1 from a history |
| `est.lead` | J1 joue toujours de la même façon, mais on ne connaît pas sa stratégie. On observe un historique de donnes. Quand une main se termine par une couche, la carte de J1 reste cachée. On estime alors sa CPD de deux façons : en comptant seulement les cartes révélées (le naïf), ou en pondérant les cartes cachées (l'EM). | P1 always plays the same way, but we do not know its strategy. We observe a history of deals. When a hand ends with a fold, P1's card stays hidden. We then estimate its CPD in two ways: counting only the revealed cards (the naive one), or weighting the hidden cards (EM). |
| `est.nonbayes` | Ce module n'est pas bayésien : l'EM cherche le maximum de vraisemblance, sans prior. Le prior arrive au module 3. | This module is not Bayesian: EM looks for the maximum likelihood, without a prior. The prior comes in module 3. |
| `est.nav.aria` | Parties du module Estimation | Parts of the Estimation module |
| `est.nav.setup` | Réglages | Settings |
| `est.nav.history` | Historique | History |
| `est.nav.compare` | Comparaison | Comparison |
| `est.nav.em` | Courbe EM | EM curve |
| `est.nav.estep` | Étape E | E-step |
| `est.nav.reps` | Répétitions | Repetitions |
| `est.busy` | Calcul en cours… | Computing… |

**Réglages, graine**

| Clé | Français | English |
|-----|----------|---------|
| `est.setup.title` | Réglages de l'expérience | Experiment settings |
| `est.j1.title` | Stratégie de J1 : la vérité cachée | P1's strategy: the hidden truth |
| `est.j1.lead` | C'est la CPD que l'on cherche à retrouver. Trop prudent par défaut : c'est un J1 que l'on peut exploiter, et le biais du naïf y coûte cher. Réglez chaque probabilité au douzième. | This is the CPD we try to recover. Overcautious by default: this is a P1 we can exploit, and the naive bias is costly here. Set each probability in twelfths. |
| `est.j1.group` | Les six probabilités de J1 | P1's six probabilities |
| `est.j1.bet` | J1 mise avec {name} | P1 bets with {name} |
| `est.j1.call` | J1 suit avec {name} (après un check, puis une mise de J2) | P1 calls with {name} (after a check, then a P2 bet) |
| `est.j1.nash.tag` | rien à exploiter | nothing to exploit |
| `est.j2.title` | Stratégie de J2 qui produit l'historique | P2's strategy that produces the history |
| `est.j2.lead` | Nash par défaut. Un réglage extrême peut laisser un paramètre de J1 sans aucune donnée. | Nash by default. An extreme setting can leave a P1 parameter without any data. |
| `est.n.title` | Nombre de donnes de l'historique | Number of deals in the history |
| `est.n.group` | Choix du nombre de donnes | Choice of the number of deals |
| `est.n.option` | {n} donnes | {n} deals |
| `est.seed.label` | Graine | Seed |
| `est.seed.hint` | Même graine : même historique, mêmes répétitions, même match. | Same seed: same history, same repetitions, same match. |
| `est.seed.new` | Nouveau tirage | New draw |
| `est.seed.invalid` | La graine doit être un entier de 0 à {max}. La valeur précédente est conservée. | The seed must be an integer from 0 to {max}. The previous value is kept. |
| `est.seed.changed` | Nouvelle graine : {seed}. L'historique, les estimations et le match sont recalculés ; les répétitions déjà calculées sont périmées. | New seed: {seed}. The history, the estimates and the match are recomputed; repetitions already computed are out of date. |
| `est.status.history` | Historique recalculé : {n} donnes. | History recomputed: {n} deals. |
| `est.nodata.warn` | Aucune main informative pour {params} : ces paramètres s'afficheront « aucune donnée ». | No informative hand for {params}: these parameters will show “no data”. |

**Historique (EST-02)**

| Clé | Français | English |
|-----|----------|---------|
| `est.hist.title` | Historique des donnes | History of the deals |
| `est.hist.lead` | Chaque ligne est une donne, vue du côté de J2. La carte de J1 n'est connue que si elle a été montrée. | Each row is a deal, seen from P2's side. P1's card is known only if it was shown. |
| `est.hist.summary` | {hidden} donnes sur {n} ont la carte de J1 cachée. | {hidden} deals out of {n} have P1's card hidden. |
| `est.hist.filter.group` | Filtre de l'historique | History filter |
| `est.hist.filter.all` | Toutes | All |
| `est.hist.filter.hidden` | Carte cachée | Card hidden |
| `est.hist.filter.shown` | Carte révélée | Card revealed |
| `est.hist.reveal` | Voir la vraie carte cachée (l'estimateur ne la voit jamais) | Show the true hidden card (the estimator never sees it) |
| `est.hist.caption` | Historique : une ligne par donne, du point de vue de J2 | History: one row per deal, from P2's point of view |
| `est.col.n` | N° | No. |
| `est.col.c2` | Carte de J2 | P2's card |
| `est.col.moves` | Coups | Moves |
| `est.col.c1` | Carte de J1 | P1's card |
| `est.col.estep` | Étape E | E-step |
| `est.c1.hidden` | cachée | hidden |
| `est.c1.hidden.true` | cachée (vraie carte : {card}) | hidden (true card: {card}) |
| `est.hist.estep` | Voir l'étape E de la donne {n} | Show the E-step of deal {n} |
| `est.hist.selected` | affichée | shown |
| `est.hist.range` | Donnes {from} à {to} | Deals {from} to {to} |
| `est.hist.page` | Page {k} sur {p} | Page {k} of {p} |
| `est.hist.prev` | Page précédente | Previous page |
| `est.hist.next` | Page suivante | Next page |
| `est.hist.empty` | Aucune donne ne correspond à ce filtre. | No deal matches this filter. |
| `est.moves.aria` | Coups : {moves} | Moves: {moves} |

**Comparaison (EST-03)**

| Clé | Français | English |
|-----|----------|---------|
| `est.cmp.title` | Naïf, EM et vraie CPD | Naive, EM and true CPD |
| `est.cmp.lead` | Le naïf ne compte que les donnes où la carte de J1 a été montrée. L'EM utilise toutes les donnes et pèse les cartes cachées. | The naive one counts only the deals where P1's card was shown. EM uses all the deals and weighs the hidden cards. |
| `est.kind.exact` | exact (fraction) | exact (fraction) |
| `est.kind.float` | estimation (≈, virgule flottante) | estimate (≈, floating point) |
| `est.kind.float.note` | ≈ signifie « valeur approchée ». Les nombres en italique, sous le badge pointillé, sont calculés en virgule flottante : ce sont des estimations, pas des fractions exactes. Ils ne suivent pas la bascule fraction/décimal. | ≈ means “approximate value”. Numbers in italics, under the dotted badge, are computed in floating point: they are estimates, not exact fractions. They do not follow the fraction/decimal switch. |
| `est.cmp.caption` | Vraie valeur, estimation naïve et estimation EM de chacun des six paramètres | True value, naive estimate and EM estimate of each of the six parameters |
| `est.col.param` | Paramètre | Parameter |
| `est.col.true` | Vraie valeur | True value |
| `est.col.naive` | Naïf | Naive |
| `est.col.em` | EM | EM |
| `est.col.nnaive` | Mains informatives (naïf) | Informative hands (naive) |
| `est.col.wem` | Poids total (EM) | Total weight (EM) |
| `est.col.def` | Une main est informative pour un paramètre si sa carte de J1 est révélée et si J1 a eu à jouer ce coup. Le poids total de l'EM additionne les poids des cartes cachées. | A hand is informative for a parameter if P1's card is revealed and P1 had to make that move. EM's total weight adds up the weights of the hidden cards. |
| `est.param.bet` | J1 mise avec {card} | P1 bets with {card} |
| `est.param.call` | J1 suit avec {card} | P1 calls with {card} |
| `est.nodata` | aucune donnée | no data |
| `est.nodata.long` | Aucune main informative : ce paramètre ne peut pas être estimé avec cet historique. | No informative hand: this parameter cannot be estimated with this history. |
| `est.plot.title` | Comparaison sur l'axe de 0 à 1 | Comparison on the axis from 0 to 1 |
| `est.plot.alt` | Graphique : pour chacun des six paramètres, vraie valeur, estimation naïve et estimation EM sur l'axe de 0 à 1. Les mêmes valeurs sont dans le tableau. | Chart: for each of the six parameters, true value, naive estimate and EM estimate on the axis from 0 to 1. The same values are in the table. |
| `est.mark.true` | vraie valeur (losange plein) | true value (filled diamond) |
| `est.mark.naive` | naïf (carré creux) | naive (hollow square) |
| `est.mark.em` | EM (disque plein) | EM (filled disc) |

**Courbe EM (EST-04)**

| Clé | Français | English |
|-----|----------|---------|
| `est.em.title` | Courbe de log-vraisemblance de l'EM | EM log-likelihood curve |
| `est.em.lead` | À chaque itération, l'EM pèse les cartes cachées (étape E), puis recalcule les six paramètres (étape M). La log-vraisemblance observée ne peut que monter. | At each iteration, EM weighs the hidden cards (E-step), then recomputes the six parameters (M-step). The observed log-likelihood can only go up. |
| `est.em.start` | Valeur de départ de tous les paramètres : | Starting value of all parameters: |
| `est.em.iter` | Itération {k} | Iteration {k} |
| `est.em.ll` | Log-vraisemblance | Log-likelihood |
| `est.em.gain` | Gain depuis l'itération précédente | Gain since the previous iteration |
| `est.em.stop.ok` | Arrêt à l'itération {k} : le gain est passé sous {tol}. | Stopped at iteration {k}: the gain fell below {tol}. |
| `est.em.stop.max` | Non convergé : arrêt après {k} itérations, le gain est encore au-dessus de {tol}. | Not converged: stopped after {k} iterations, the gain is still above {tol}. |
| `est.em.mark.stop` | arrêt | stop |
| `est.em.mark.max` | non convergé | not converged |
| `est.em.mark.cur` | itération affichée | iteration shown |
| `est.em.chart.alt` | Courbe : log-vraisemblance observée selon l'itération, de {from} à {to}. Les mêmes valeurs sont dans le tableau. | Curve: observed log-likelihood by iteration, from {from} to {to}. The same values are in the table. |
| `est.em.params` | Paramètres à l'itération {k} | Parameters at iteration {k} |
| `est.em.table.show` | Afficher le tableau des itérations | Show the iterations table |
| `est.em.table.hide` | Masquer le tableau des itérations | Hide the iterations table |
| `est.em.table.caption` | Log-vraisemblance et gain à chaque itération | Log-likelihood and gain at each iteration |
| `est.em.error` | L'EM s'est arrêté : une donne devient impossible avec les paramètres de l'itération {k}. Choisissez un autre profil de J1 ou une autre graine. | EM stopped: a deal becomes impossible with the parameters of iteration {k}. Choose another P1 profile or another seed. |
| `est.em.bug` | La log-vraisemblance a baissé : c'est un bogue du simulateur, pas une propriété de l'EM. | The log-likelihood went down: this is a simulator bug, not a property of EM. |

**Étape E (EST-05)**

| Clé | Français | English |
|-----|----------|---------|
| `est.e.title` | Étape E : une main cachée en deux complétions | E-step: a hidden hand in two completions |
| `est.e.lead` | La carte de J1 est cachée : ce peut être l'une des deux autres cartes que celle de J2. L'étape E ne choisit pas : elle découpe la donne en deux complétions et donne à chacune un poids, la probabilité de cette carte sachant les coups observés et les paramètres de l'itération affichée. | P1's card is hidden: it can be either of the two cards other than P2's. The E-step does not choose: it splits the deal into two completions and gives each a weight, the probability of that card given the observed moves and the parameters of the iteration shown. |
| `est.e.none.title` | Rien à découper | Nothing to split |
| `est.e.none.body` | Aucune donne de cet historique n'a de carte cachée. Choisissez un autre profil ou une autre stratégie de J2, ou changez la graine. | No deal in this history has a hidden card. Choose another profile or another P2 strategy, or change the seed. |
| `est.e.group` | Choix de la donne cachée | Choice of the hidden deal |
| `est.e.which` | Donne cachée {i} sur {m} (donne n° {n}) | Hidden deal {i} of {m} (deal no. {n}) |
| `est.e.prev` | Donne cachée précédente | Previous hidden deal |
| `est.e.next` | Donne cachée suivante | Next hidden deal |
| `est.e.moves` | J2 a la carte {c2}. Coups : {moves}. | P2 holds the {c2}. Moves: {moves}. |
| `est.e.iter` | Poids calculés avec les paramètres de l'itération {k}. | Weights computed with the parameters of iteration {k}. |
| `est.e.caption` | Complétions de la donne {n} et leur poids | Completions of deal {n} and their weights |
| `est.e.col.completion` | Complétion | Completion |
| `est.e.col.like` | Vraisemblance des coups de J1 | Likelihood of P1's moves |
| `est.e.col.weight` | Poids | Weight |
| `est.e.col.adds` | Ajoute ce poids à | Adds this weight to |
| `est.e.completion` | J1 avait {card} | P1 held {card} |
| `est.e.adds.item` | {param} : {outcome} | {param}: {outcome} |
| `est.e.total` | Somme des poids | Sum of the weights |
| `est.e.total.note` | Les poids sont des nombres en virgule flottante : leur somme vaut un, à l'arrondi de l'ordinateur près. | The weights are floating-point numbers: their sum is one, up to computer rounding. |
| `est.e.revealed` | Carte révélée : il n'y a qu'une complétion, de poids plein. | Revealed card: there is only one completion, at full weight. |
| `est.e.impossible` | Aucune carte ne produit ces coups avec les paramètres de cette itération : il n'y a pas de pondération. Choisissez une autre itération ou une autre donne. | No card produces these moves with this iteration's parameters: there is no weighting. Choose another iteration or another deal. |

**Répétitions (EST-06)**

| Clé | Français | English |
|-----|----------|---------|
| `est.rep.title` | Répéter l'expérience | Repeat the experiment |
| `est.rep.lead` | On refait l'expérience avec des historiques tirés au hasard, à trois tailles différentes. Chaque point est l'estimation d'une répétition. | We redo the experiment with randomly drawn histories, at three different sizes. Each dot is one repetition's estimate. |
| `est.rep.n.group` | Nombre de répétitions | Number of repetitions |
| `est.rep.n.option` | {n} répétitions | {n} repetitions |
| `est.rep.param.group` | Paramètre affiché | Parameter shown |
| `est.rep.sizes` | Tailles d'historique : {sizes} donnes. | History sizes: {sizes} deals. |
| `est.rep.run` | Répéter l'expérience | Repeat the experiment |
| `est.rep.cancel` | Arrêter le calcul | Stop the computation |
| `est.rep.progress` | Répétition {k} sur {n} | Repetition {k} of {n} |
| `est.rep.done` | {n} répétitions terminées. | {n} repetitions finished. |
| `est.rep.cancelled` | Interrompu : {k} répétitions sur {n} sont affichées. | Interrupted: {k} repetitions out of {n} are shown. |
| `est.rep.stale` | Périmé : les réglages ont changé depuis ce calcul. Relancez pour mettre à jour. | Out of date: the settings changed since this computation. Run again to update. |
| `est.rep.empty.title` | Pas encore de répétitions | No repetitions yet |
| `est.rep.empty.body` | Choisissez le nombre de répétitions, puis lancez l'expérience. Le calcul se fait dans votre navigateur et peut prendre quelques secondes. | Choose the number of repetitions, then run the experiment. The computation runs in your browser and may take a few seconds. |
| `est.rep.chart.alt` | Nuage de points : pour le paramètre {param} et pour chaque taille d'historique, l'estimation naïve et l'estimation EM de chaque répétition, avec la vraie valeur, la moyenne et l'écart-type. Les mêmes statistiques sont dans le tableau. | Dot plot: for parameter {param} and for each history size, the naive and EM estimates of each repetition, with the true value, the mean and the standard deviation. The same statistics are in the table. |
| `est.rep.size` | {n} donnes | {n} deals |
| `est.rep.mark.true` | vrai | true |
| `est.rep.mark.mean` | moyenne (triangle) | mean (triangle) |
| `est.rep.mark.sd` | ± un écart-type (barre) | ± one standard deviation (bar) |
| `est.rep.table.caption` | Statistiques des répétitions pour le paramètre {param} | Repetition statistics for parameter {param} |
| `est.rep.col.size` | Taille | Size |
| `est.rep.col.method` | Méthode | Method |
| `est.rep.col.count` | Répétitions avec donnée | Repetitions with data |
| `est.rep.col.mean` | Moyenne | Mean |
| `est.rep.col.sd` | Écart-type | Standard deviation |
| `est.rep.col.bias` | Biais (moyenne − vrai) | Bias (mean − true) |
| `est.rep.col.ci` | IC à 95 % du biais | 95 % CI of the bias |
| `est.rep.ci.note` | Intervalle de confiance à 95 % par l'approximation normale sur la moyenne des répétitions. | 95 % confidence interval by the normal approximation on the mean of the repetitions. |
| `est.rep.nodata` | {k} répétitions sans donnée pour ce paramètre : elles ne sont pas dessinées. | {k} repetitions without data for this parameter: they are not drawn. |
| `est.rep.reading` | Lecture : du plus petit au plus grand historique, l'écart-type du naïf passe de {nsd1} à {nsd3} et sa moyenne de {nm1} à {nm3} ; pour l'EM, l'écart-type passe de {esd1} à {esd3} et la moyenne de {em1} à {em3}. La vraie valeur est {true}. | From the smallest to the largest history, the naive one's standard deviation goes from {nsd1} to {nsd3} and its mean from {nm1} to {nm3}; for EM, the standard deviation goes from {esd1} to {esd3} and the mean from {em1} to {em3}. The true value is {true}. |
| `est.rep.hint` | Si un nuage se resserre autour d'une valeur différente du trait « vrai », l'estimateur est biaisé : avoir plus de données ne le corrige pas. | If a cloud tightens around a value different from the “true” line, the estimator is biased: having more data does not fix it. |

**Match, meilleure réponse (EST-07)**

| Clé | Français | English |
|-----|----------|---------|
| `mt.title` | Meilleure réponse et match | Best response and match |
| `mt.lead` | J2 prépare sa réponse à partir de l'estimation de J1, puis la joue sur des donnes neuves contre la vraie CPD de J1. On compare quatre J2 : préparé avec l'EM, préparé avec le naïf, Nash, et l'oracle, qui connaît la vraie CPD. | P2 prepares its answer from the estimate of P1, then plays it on fresh deals against P1's true CPD. We compare four P2s: prepared with EM, prepared with the naive one, Nash, and the oracle, which knows the true CPD. |
| `mt.nav.aria` | Parties du module Match | Parts of the Match module |
| `mt.nav.br` | Meilleure réponse | Best response |
| `mt.nav.play` | Match | Match |
| `mt.nav.curve` | Courbe | Curve |
| `mt.nav.deals` | Donnes | Deals |
| `mt.recap` | Graine {seed}. Historique de {n} donnes. | Seed {seed}. History of {n} deals. |
| `mt.recap.change` | Modifier dans Estimation | Change in Estimation |
| `mt.br.title` | Meilleure réponse de J2 | P2's best response |
| `mt.br.lead` | Pour chaque situation (carte de J2 et coup de J1), J2 joue l'action d'espérance la plus haute si la CPD de J1 était celle qu'on a estimée. Une égalité exacte s'affiche « indifférent » : J2 tire alors au hasard entre les actions égales. | For each situation (P2's card and P1's move), P2 plays the action with the highest expectation if P1's CPD were the one we estimated. An exact tie shows “indifferent”: P2 then draws at random among the equal actions. |
| `mt.br.caption` | Action de J2 dans chacune des six situations, pour les quatre J2 | P2's action in each of the six situations, for the four P2s |
| `mt.br.col.c2` | Carte de J2 | P2's card |
| `mt.br.col.a1` | J1 a joué | P1 played |
| `mt.br.col.em` | Préparé EM | Prepared EM |
| `mt.br.col.naive` | Préparé naïf | Prepared naive |
| `mt.br.col.nash` | Nash | Nash |
| `mt.br.col.oracle` | Oracle | Oracle |
| `mt.br.tie` | indifférent | indifferent |
| `mt.br.tie.draw` | tirage au hasard entre {actions} | random draw between {actions} |
| `mt.br.margin` | marge | margin |
| `mt.br.near` | marge sous la précision d'affichage | margin below the display precision |
| `mt.br.start` | valeur de départ, non estimée | starting value, not estimated |
| `mt.br.start.note` | † Cette décision dépend d'un paramètre sans donnée : on a pris la valeur de départ de l'EM, qui n'est pas une estimation. | † This decision depends on a parameter without data: we took EM's starting value, which is not an estimate. |
| `mt.br.margin.note` | Les marges des colonnes préparées sont des nombres flottants ; celles de l'oracle sont des fractions exactes. La colonne Nash donne la probabilité de l'action, en fraction exacte. | Margins in the prepared columns are floating-point numbers; those of the oracle are exact fractions. The Nash column gives the probability of the action, as an exact fraction. |

**Match, partie (EST-08)**

| Clé | Français | English |
|-----|----------|---------|
| `mt.play.title` | Le match | The match |
| `mt.play.lead` | Les donnes sont tirées de la graine et sont les mêmes pour les quatre J2 : mêmes cartes, mêmes tirages de J1. Les écarts viennent donc des seules décisions de J2. | The deals are drawn from the seed and are the same for the four P2s: same cards, same P1 draws. The differences therefore come from P2's decisions alone. |
| `mt.size.group` | Taille du match | Match size |
| `mt.size.option` | {n} donnes | {n} deals |
| `mt.focal.title` | Ce que rapporte l'estimation EM, face à Nash | What EM estimation earns, against Nash |
| `mt.focal.desc` | Espérance exacte du J2 préparé avec l'EM moins celle de Nash, par donne : gain net de J2. | Exact expectation of the EM-prepared P2 minus Nash's, per deal: P2's net gain. |
| `mt.focal.neg` | Négatif : cette préparation fait moins bien que Nash contre ce J1. | Negative: this preparation does worse than Nash against this P1. |
| `mt.nothing` | Rien à exploiter : contre ce J1, le meilleur J2 (l'oracle) ne gagne pas plus que Nash. | Nothing to exploit: against this P1, the best P2 (the oracle) wins no more than Nash. |
| `mt.table.caption` | Les quatre J2 : espérance exacte, moyenne observée et écart à Nash | The four P2s: exact expectation, observed mean and gap to Nash |
| `mt.col.strategy` | Stratégie de J2 | P2's strategy |
| `mt.col.exact` | Espérance exacte par donne | Exact expectation per deal |
| `mt.col.mean` | Moyenne observée | Observed mean |
| `mt.col.ci` | IC à 95 % | 95 % CI |
| `mt.col.gap` | Écart à Nash observé | Observed gap to Nash |
| `mt.col.gapci` | IC à 95 % de l'écart (apparié) | 95 % CI of the gap (paired) |
| `mt.s.em` | Préparé EM | Prepared EM |
| `mt.s.naive` | Préparé naïf | Prepared naive |
| `mt.s.nash` | Nash | Nash |
| `mt.s.oracle` | Oracle | Oracle |
| `mt.s.oracle.desc` | meilleure réponse à la vraie CPD | best response to the true CPD |
| `mt.s.nash.ref` | référence | reference |
| `mt.exact.note` | L'espérance exacte est le gain moyen par donne de cette stratégie de J2 contre la vraie CPD de J1, sur toutes les donnes possibles. La moyenne observée n'est qu'un tirage : elle change avec la graine. | The exact expectation is this P2 strategy's average gain per deal against P1's true CPD, over all possible deals. The observed mean is only one draw: it changes with the seed. |
| `mt.ci.note` | IC à 95 % par l'approximation normale sur la moyenne des gains par donne. L'écart à Nash est apparié : on soustrait donne par donne, ce qui retire le bruit commun et resserre l'intervalle. | 95 % CI by the normal approximation on the mean of the per-deal gains. The gap to Nash is paired: we subtract deal by deal, which removes the common noise and tightens the interval. |
| `mt.curve.title` | Gain cumulé de J2 au fil des donnes | P2's cumulative gain over the deals |
| `mt.curve.alt` | Courbes : gain cumulé de chaque stratégie de J2 sur {n} donnes. Les valeurs à la donne choisie sont dans le tableau. | Curves: cumulative gain of each P2 strategy over {n} deals. The values at the chosen deal are in the table. |
| `mt.curve.scrub` | Aller à la donne | Go to deal |
| `mt.curve.at` | Donne {k} sur {n} | Deal {k} of {n} |
| `mt.curve.cursor` | donne choisie | chosen deal |
| `mt.curve.table.caption` | Gain cumulé de chaque J2 à la donne choisie | Cumulative gain of each P2 at the chosen deal |
| `mt.style.oracle` | trait plein épais, losanges | thick solid line, diamonds |
| `mt.style.em` | trait plein, disques | solid line, discs |
| `mt.style.naive` | pointillés, carrés | dotted line, squares |
| `mt.style.nash` | tirets, triangles | dashed line, triangles |
| `mt.deals.title` | Parcourir les donnes | Browse the deals |
| `mt.deals.lead` | Ouvrez une donne pour voir ce que chaque J2 y a fait. | Open a deal to see what each P2 did in it. |
| `mt.deals.caption` | Donnes du match : cartes, coup de J1 et gain net de chaque J2 | Match deals: cards, P1's move and each P2's net gain |
| `mt.deals.open.label` | Ouvrir la donne | Open the deal |
| `mt.deals.open` (nom accessible) | Ouvrir la donne {n} | Open deal {n} |
| `mt.deal.title` | Donne n° {n} | Deal no. {n} |
| `mt.deal.cards` | J1 avait {c1}, J2 avait {c2}. | P1 held {c1}, P2 held {c2}. |
| `mt.deal.same` | Les quatre J2 ont joué pareil dans cette donne. | The four P2s played the same in this deal. |
| `mt.deal.differ` | Les J2 n'ont pas tous joué pareil dans cette donne. | The P2s did not all play the same in this deal. |
| `mt.deal.line` | {strategy} : {moves} | {strategy}: {moves} |
| `mt.deal.gain` | gain net de J2 | P2's net gain |
| `mt.deal.draw` | tirage au hasard entre deux actions égales | random draw between two equal actions |
| `mt.status.match` | Match recalculé : {n} donnes. | Match recomputed: {n} deals. |

Notes de copie :
- Les noms de paramètres (`θ_V`, `φ_D`) et de variables sont identiques en FR et EN ; `{name}` d'une carte vient de `card.X.short`.
- `{moves}` est construit par le code à partir des clés `action.*`, séparées par « › », jamais écrit dans un dictionnaire. `{params}`, `{sizes}`, `{actions}` sont des listes séparées par une virgule et une espace.
- `{nsd1}`… `{true}` de `est.rep.reading` sont des chaînes produites par `formatFloat` (avec son « ≈ ») et par `Frac` rendu en texte ; elles ne sont jamais composées dans le dictionnaire.
- Le mot « indifférent » (EN « indifferent ») vient de `mt.br.tie`, repris de la phase 1 pour le calculateur.

---

## Composants et interactions

### Page et ordre de lecture **[contexte D-12]**

Ordre vertical : bandeau → `<h1>` → navigation globale → `#regles` → `#main-jouable` → `#reseau` → `#calculateur` → `#inference` → **`#estimation`** → **`#match`** (nouveaux). La navigation globale gagne deux liens : `nav.estimation` et `nav.match`. Ces deux ancres sont publiques et stables ; les fusionner casserait des liens partagés.

`<section id="estimation" aria-labelledby>` : `<h2>` `est.title`, `est.lead`, `est.nonbayes` (14/400 `--text-muted`), navigation interne (`<nav aria-label=est.nav.aria>`, six ancres 44 px de haut, passage à la ligne, jamais de défilement horizontal), puis six sous-sections `<section id>` avec un `<h3>` chacune : `#est-reglages`, `#est-historique`, `#est-comparaison`, `#est-em`, `#est-etape-e`, `#est-repetitions`. Ordre pédagogique **[choix Claude]** : régler, voir les données, comparer les estimateurs, comprendre l'EM (courbe puis étape E qui l'éclaire), puis répéter pour voir biais et variance.

`<section id="match" aria-labelledby>` : `<h2>` `mt.title`, `mt.lead`, rappel de graine (`mt.recap` + lien `mt.recap.change` vers `#est-reglages`, **texte seul, aucun champ dupliqué**), navigation interne (quatre ancres), sous-sections `#match-reponse`, `#match-partie`, `#match-courbe`, `#match-donnes`. Les deux sections sont séparées par 48 px (≥ 640 px) ou 32 px, et un filet de 1 px `--border`.

**Point focal par sous-section** : réglages, le champ de graine et les pastilles ; historique, la phrase de résumé `est.hist.summary` ; comparaison, la colonne EM de la table ; EM, la courbe avec son marqueur d'arrêt ; étape E, la colonne « Poids » ; répétitions, le nuage de points ; meilleure réponse, la colonne « Préparé EM » ; match, la valeur focale `mt-focal` (Display 28/600) ; courbe, la fin des quatre courbes ; donnes, la ligne ouverte.

**État propre au module (D-03, D-12)** : un store `web/src/state/estimation.svelte.ts` (vrai J1, J2 de l'historique, nombre de donnes, graine, filtre, page, donne sélectionnée, paramètre affiché, nombre de répétitions, résultats de répétitions et leur clé de situation, lecteur EM) et `web/src/state/match.svelte.ts` (taille du match, donne choisie, page). **Ni l'un ni l'autre ne lit ni n'écrit `scenario.svelte.ts`** : le calculateur et le module 1 restent sur Nash par défaut. La bascule de langue ne remonte aucun composant et conserve tout l'état (WEB-02). Pas d'état dans l'URL (D-13).

**Valeurs par défaut** : profil de J1 `trop_prudent` (révisé, CONTEXT D-01) ; J2 de l'historique = `NASH_P2_CURSORS` ; 1 000 donnes ; graine par défaut = constante exportée du moteur (`DEFAULT_SEED`, même historique pour tout visiteur à l'ouverture) ; filtre « Toutes » ; page 1 ; première donne cachée sélectionnée ; paramètre affiché `θ_V` ; 200 répétitions **[choix Claude]** ; match de 1 000 donnes **[contexte D-11]** ; EM : départ 1/2, tolérance 1e-9, 200 itérations au plus **[contexte D-05]**.

**Flux aléatoires séparés (D-13) [plan]** : historique, match et répétitions tirent chacun leur propre flux depuis la graine (fonctions de dérivation du moteur). Conséquences visibles et testées : changer la taille du match, le nombre de répétitions ou le paramètre affiché ne modifie pas l'historique ; passer de 200 à 500 répétitions conserve les 200 premières ; une même graine rejoue exactement les mêmes points.

**Recalcul et résultats périmés [choix Claude]** : l'historique, le naïf, l'EM, le découpage de l'étape E, la meilleure réponse et le match sont **recalculés dès qu'un réglage change** (synchrone). **[plan]** Mesurer le coût à 10 000 donnes ; si un recalcul dépasse 100 ms, les curseurs ne valident qu'à l'événement `change` (la valeur affichée suit `input`) et la région recalculée porte `aria-busy="true"` avec le texte `est.busy`. Un résultat n'est jamais affiché avec les réglages d'un autre état sans le dire. Les **répétitions** font exception : coûteuses, elles ne se recalculent **jamais d'elles-mêmes** (voir `RepetitionPlot`).

### Composants réutilisés (existants)

Sous-ensemble non exhaustif : seuls les composants et modules réutilisés par la phase 3 sont listés.

Enumerated by `ls web/src/ui/*.svelte | wc -l` — 26 components — svelte@5.60.2 — 2026-12-11.

| Composant / module | Réutilisation |
|--------------------|---------------|
| `Frac.svelte` | **seul** rendu des valeurs exactes (vraie CPD, espérances, marges de l'oracle, gains entiers signés avec `signed`) ; inchangé |
| `Freq.svelte`, `format.ts` | `formatCount` pour tous les effectifs entiers ; `format.ts` gagne `formatFloat(x, digits, lang)` (« ≈ 0,512 », U+2212) et `formatSci(x, lang)` (« 1e-9 » en `<sup>`) |
| `PlayerControls.svelte`, `player.svelte.ts` | lecteur de la courbe EM ; la prop `prefix` passe de `'ve' \| 'ct'` à `'ve' \| 'ct' \| 'em'` **[plan]** ; une troisième instance `createPlayer(() => trace.length)` dans le store de l'estimation. Aucune lecture automatique à l'ouverture **[phase 2]** |
| `ImpossibleBlock.svelte` | étape E impossible, EM interrompu |
| `ProfilePicker.svelte` | grille de pastilles de profil et des six curseurs au douzième. Il est **branché sur `scenario`** : le plan en extrait une version à props (`cursors`, `profile`, `onProfile`, `onCursor`, préfixe de `data-testid`) pour que le module 2 la réutilise avec son propre état, sans changer le rendu ni les `data-testid` de la phase 1 **[plan]** |
| `OutsideView.svelte` | patron des six curseurs de J2 au douzième (colonne « suit après une mise » / « mise après un check ») et du bouton « Remettre Nash » ; mêmes libellés `out.p2.*`, `data-testid` préfixés `est-p2-` |
| `anim/timing.ts`, `motion.svelte.ts` | durées de lecture et mouvement réduit de la courbe EM |
| `App.svelte` | modèle des pastilles radio en segment (`.segment`) ; la navigation globale reçoit deux liens |

### Nouveaux composants

**`Flt`** (valeur flottante) — le **seul** composant qui rend un flottant, pendant de `Frac` **[plan : `web/src/ui/Flt.svelte`]**
- Props : `value: number | null`, `digits?: number` (défaut 3), `signed?: boolean`, `kind?: 'plain' | 'loglik' | 'sci'`.
- Le « ≈ » de `Flt` a le même sens que celui de `Frac` tronqué (« valeur approchée ») ; l'italique et `data-kind="float"` distinguent `Flt`.
- `null` → icône tiret cerclé + `est.nodata`, `data-kind="none"`, aucun chiffre. `NaN` ou `±Infinity` **lèvent** une erreur à l'exécution (jamais affichés) : le moteur renvoie `null` pour « pas de donnée » **[phase 1 D-15]**.
- Nombre → `<span data-kind="float" data-value="{String(value)}">` : « ≈ » puis décimale à `digits` chiffres, séparateur de la langue, U+2212 pour le signe, `font-style: italic`, `white-space: nowrap`. `aria-label` = texte parlé `frac.approx` (« environ … ») ; `role="math"` comme `Frac`. Pas de fraction empilée, pas de dépendance à la bascule du bandeau.
- `FltInterval` : « ≈ [a ; b] » (une seule marque ≈ devant le crochet), même rendu, `data-lo`, `data-hi`.
- Garde statique (test) : aucun composant de `web/src/ui/` hors `Flt` et `Frac` ne formate directement un `number` en texte de nombre.

**`SetupPanel`** (`#est-reglages`, EST-01) — conteneur `--panel`, rayon 8 px, padding 16 px
- Bloc J1 (`est.j1.title`, `est.j1.lead`) : six pastilles de profil (`est-profile-{nom}`) dans l'ordre **bluffeur, passif, trop prudent, collant, Nash, libre**, **trop prudent coché par défaut** (révisé, CONTEXT D-01) ; la pastille Nash porte le texte `est.j1.nash.tag` dans sa pastille (« rien à exploiter »), jamais en couleur seule. Dessous, la phrase `profile.*.why` du profil actif. Six curseurs de J1 `est-j1-bet-{carte}` et `est-j1-call-{carte}` (entiers 0 à 12, `aria-valuetext` = fraction ou décimale de `Frac`) ; toucher un curseur bascule le profil sur « libre » **[phase 1]** ; une valeur hors grille lève `RangeError` avant écriture (`assertGridValue`). Le curseur α de Nash n'est pas proposé ici : le profil Nash du module 2 est celui de α = 1/6 **[choix Claude]**.
- Bloc J2 (`est.j2.title`, `est.j2.lead`) : six curseurs `est-p2-call-{carte}` et `est-p2-bet-{carte}`, bouton `est-p2-nash` (`out.p2.nash`) et texte `out.p2.isnash` quand la stratégie est Nash ; défaut Nash **[contexte D-02]**.
- `est.nodata.warn` (14/400, icône tiret cerclé, fond `--panel`, **pas** de couleur d'alerte) quand le moteur annonce au moins un paramètre sans main informative : la liste `{params}` vient du moteur. Ce n'est pas une erreur : le module continue de fonctionner et affiche « aucune donnée » **[contexte D-02, D-06]**.
- Nombre de donnes : fieldset `est.n.title`, cinq pastilles radio `est-n-{n}` (constantes du moteur `HISTORY_SIZES` : 100, 300, 1 000, 3 000, 10 000 **[choix Claude]**), libellé `est.n.option`, défaut 1 000 ; grille à passage à la ligne.
- `SeedField` : voir plus bas. Ligne unique « Graine » + champ + « Nouveau tirage ».
- Disposition : < 960 px une colonne (J1, J2, nombre de donnes, graine) ; ≥ 960 px deux colonnes `minmax(0, 1fr) / minmax(0, 1fr)`, écart 32 px (J1 à gauche, J2 à droite), nombre de donnes et graine sous les deux colonnes.

**`SeedField`** (WEB-05, D-13)
- `<label>` `est.seed.label` + `<input type="text" inputmode="numeric" autocomplete="off" spellcheck="false">` (`est-seed`, 44 px de haut, chiffres tabulaires), + bouton `est-seed-new` (icône dé + `est.seed.new`, 44 px). Texte d'aide `est.seed.hint` (14/400 `--text-muted`) relié par `aria-describedby`.
- Validation : l'entrée est **validée à la sortie du champ ou à Entrée** (événement `change`), jamais à chaque frappe. Un entier de 0 à `SEED_MAX` (constante du moteur, 32 bits non signés) est accepté ; tout autre texte laisse la graine **précédente** en place, met `aria-invalid="true"`, affiche `est.seed.invalid` (14/400, icône, pas de couleur d'alerte seule) sous le champ et annonce dans la zone de statut. Le champ ne perd jamais sa valeur affichée sans que la graine active soit lisible.
- « Nouveau tirage » : tire un entier avec `crypto.getRandomValues` **dans le gestionnaire de clic de l'interface** (jamais dans `web/src/core/`, que `purity.test.ts` garde pur), l'écrit dans le champ, et annonce `est.seed.changed`. La nouvelle graine est donc visible, copiable et rejouable.
- Changer la graine recalcule historique, répétitions (marquées périmées, voir plus bas) et match ; la zone de statut annonce `est.seed.changed` une fois.

**`HistoryBrowser`** (`#est-historique`, EST-02)
- Phrase de résumé `est.hist.summary` (point focal, 16/400, effectifs par `formatCount`). Filtre : trois pastilles radio `est-hist-filter-{all|hidden|shown}`. Interrupteur `est-hist-reveal` (`<input type="checkbox" role="switch">`, 44 px, libellé `est.hist.reveal`), **désactivé par défaut**.
- Table `est.hist.caption`, **25 lignes par page** **[choix Claude]**, conteneur `role="region" tabindex="0"`. Colonnes : `est.col.n`, `est.col.c2` (nom court de carte), `est.col.moves` (suite des actions séparées par « › », mots `action.*`, jamais des abréviations), `est.col.c1`, `est.col.estep`.
- **Carte de J1 cachée** : icône œil barré + texte `est.c1.hidden` + fond `--panel` sur la cellule ; avec l'interrupteur activé, texte `est.c1.hidden.true` (la vraie carte est en `--text-muted`, la mention « cachée » reste) ; carte révélée : nom de la carte, fond `--surface`. Jamais deux teintes : l'information est dans l'icône et le texte.
- Colonne « Étape E » : sur une ligne à carte cachée, bouton 44 px `est-hist-estep-{n}` (`est.hist.estep` en `aria-label`, icône loupe ou flèche vers le bas, mot « Étape E ») ; il sélectionne la donne, met le focus de lecture sur `#est-etape-e` (`href` + sélection, **sans** forcer le défilement doux) et marque la ligne (contrat accent n° 9, texte `est.hist.selected`). Sur une ligne révélée, la cellule affiche un tiret et le texte masqué « sans objet ».
- Pagination : `est-hist-prev`, `est-hist-next` (44 px, `aria-disabled` aux bornes, annonce, **jamais `disabled`** **[phase 2]**), texte `est.hist.page` et `est.hist.range`. Changer de filtre revient à la page 1 et annonce le nombre de lignes. Filtre vide : `est.hist.empty`.
- `data-testid` : `est-hist-table`, `est-hist-row-{n}`, `est-hist-summary`, `est-hist-page`.

**`EstimateTable` et `EstimatePlot`** (`#est-comparaison`, EST-03)
- **Table** `est.cmp.caption` (point focal : colonne EM), 6 lignes (`θ_V`… `φ_R`, avec le libellé `est.param.bet` / `est.param.call` en 14/400 sous le symbole). Colonnes : paramètre ; **Vraie valeur** (`Frac`, badge « exact ») ; **Naïf** (`Flt`, badge « ≈ flottant ») ; **EM** (`Flt`, badge « ≈ flottant ») ; **Mains informatives (naïf)** (entier) ; **Poids total (EM)** (`Flt`). `est.col.def` en 14/400 sous la table. Une cellule sans donnée affiche `est.nodata` (icône + texte) pour le naïf **et** pour l'EM, jamais un nombre ni la valeur de départ **[contexte D-06]**. `est.kind.float.note` visible sous la table.
- **Graphique** `EstimatePlot` : six lignes (une par paramètre, noms à gauche), axe horizontal de 0 à 1 (graduations constantes du moteur), un losange plein (vraie), un carré creux (naïf), un disque plein (EM) par ligne ; sans donnée : aucune marque et le texte `est.nodata` sur la ligne. Légende HTML sous la figure (`est.mark.*`, pictogrammes identiques). Le graphique est l'**illustration** de la table, qui le suit immédiatement ; titre `est.plot.title`, alternative `est.plot.alt`. `data-testid` : `est-cmp-table`, `est-cmp-{param}-{true|naive|em}` (avec `data-value`, `data-kind`), `est-plot`.
- 390 px : table dans une région défilante, première colonne collante ; le graphique garde 360 de viewBox.

**`EmCurve`** (`#est-em`, EST-04)
- Contrôles : `PlayerControls` préfixe `em` (remise à zéro, précédent, lecture/rejouer, suivant, vitesse, curseur d'étape), étapes = itérations 0 à K ; le texte visible reste `ctl.step`, et `aria-valuetext` du curseur reçoit `est.em.iter` comme titre d'étape (`stepTitle`). **Aucune lecture automatique** ; en mouvement réduit les étapes s'enchaînent sans animation, contrôles inchangés **[phase 2]**. Changer les réglages remet l'itération à 0, en pause, et annonce `ctl.reset.auto`.
- Sous les contrôles : `est.em.start` + `Frac` de la valeur de départ (exacte, 1/2 par définition) ; `est.em.iter` ; ligne « Log-vraisemblance » (`Flt`, 2 chiffres) et « Gain » (`Flt` en notation scientifique via `formatSci`) à l'itération affichée ; table `est.em.params` des six paramètres de l'itération affichée (`Flt`, mêmes règles « aucune donnée »).
- **Courbe** (`viewBox 0 0 360 240`) : polyligne 2 px `--text`, marqueur disque 8 px à chaque itération si K ≤ 40, sinon aux seules itérations multiples de 10 et à la dernière ; **trait vertical 3 px `--accent` + disque** à l'itération affichée (étiquette `est.em.mark.cur`) ; **marqueur d'arrêt** : trait vertical 2 px `--text` + texte `est.em.mark.stop` (convergé) ou `est.em.mark.max` (non convergé) à l'itération finale, texte 14/600. L'axe des abscisses est l'itération (entiers), l'axe des ordonnées la log-vraisemblance (graduations constantes calculées par le moteur à partir de min et max). Alternative `est.em.chart.alt`.
- Phrase d'arrêt (point focal textuel) : `est.em.stop.ok` ou `est.em.stop.max` avec `{tol}` rendu par `formatSci` (constante `EM_TOL`) et `{k}` entier. **[contexte D-05]**
- **Tableau des itérations** : bouton `est-em-table-toggle` (`aria-expanded`, `est.em.table.show/hide`, 44 px), **replié par défaut** ; table `est.em.table.caption` (itération, log-vraisemblance, gain ; tout en `Flt`), région défilante de 320 px de haut, en-tête collant. C'est l'équivalent accessible complet de la courbe.
- Erreurs : EM interrompu (donne impossible) → `ImpossibleBlock` + `est.em.error` à la place de la phrase d'arrêt, la courbe s'arrête à la dernière itération valide ; défaut défensif (baisse de la log-vraisemblance au-delà du bruit) → `est.em.bug` en bloc d'alerte `role="alert"` (warning) **[phase 2 : bogue rendu visible]**.
- `data-testid` : `em-controls`, `em-play`, `em-prev`, `em-next`, `em-reset`, `em-scrub`, `em-speed-*`, `est-em-chart`, `est-em-stop`, `est-em-table`.

**`EStepPanel`** (`#est-etape-e`, EST-05)
- Sélecteur de donne cachée : `est.e.which` (point focal textuel) + deux boutons 44 px `est-e-prev` / `est-e-next` (`est.e.prev/next`, `aria-disabled` aux bornes). La donne sélectionnée dans l'historique (bouton « Étape E ») est la même : une seule source, `selectedHand` du store. Aucune donne cachée : bloc d'état vide `est.e.none.title` + `est.e.none.body` (14/400 sur `--panel`).
- Rappel : `est.e.moves` (carte de J2, suite de coups) et `est.e.iter` (l'itération du lecteur EM, **mise à jour en direct** quand l'apprenant fait avancer la courbe ; annonce polie `aria-live="polite"` seulement en pause, comme `StepCaption` **[phase 2]**).
- **Table** `est.e.caption` : une ligne par complétion (deux en général), colonnes `est.e.col.completion` (`est.e.completion` avec le nom de la carte), `est.e.col.like` (`Flt`, vraisemblance des seuls coups de J1), `est.e.col.weight` (`Flt`, **point focal**, 16/600), `est.e.col.adds` (liste `est.e.adds.item` : « θ_V : mise », « φ_V : suit » ; les paramètres et issues viennent du moteur). Ligne de total `est.e.total` : somme des poids calculée par le moteur (`Flt`), **jamais** « 1 » codé en dur ; note `est.e.total.note`.
- **Barre de découpage** (8 px de haut, rayon 4 px, `aria-hidden`) au-dessus de la table : la donne est coupée en deux segments de largeurs proportionnelles aux poids ; le premier segment est plein `--text`, le second est **hachuré** (motif de traits à 45° `--text-muted`) ; chaque segment porte son **nom de carte** en texte au-dessus. Les nombres sont dans la table, pas dans la barre. Cette barre est licite parce que les poids sont normalisés (elle ne s'applique à aucun objet `raw` de la phase 2).
- Main révélée (cas où une donne révélée serait sélectionnée) : une seule ligne, `est.e.revealed`, poids plein. Donne impossible aux paramètres de l'itération → `ImpossibleBlock` + `est.e.impossible`.
- `data-testid` : `est-e-panel`, `est-e-prev`, `est-e-next`, `est-e-row-{carte}`, `est-e-weight-{carte}` (avec `data-value`), `est-e-total`.

**`RepetitionPlot`** (`#est-repetitions`, EST-06, D-14)
- Réglages : fieldset `est.rep.n.group`, pastilles radio `est-rep-n-{100|200|300|500}` (constantes `REPETITIONS` du moteur, défaut 200) ; fieldset `est.rep.param.group`, six pastilles `est-rep-param-{param}` (défaut `θ_V`) ; texte `est.rep.sizes` (constantes `REPETITION_SIZES`). Bouton primaire `est-rep-run` (`est.rep.run`, 44 px, accent n° 5).
- **Tailles d'historique [choix Claude, plan à mesurer]** : trois tailles, **100, 1 000, 10 000** donnes (constantes du moteur). **[plan]** Mesurer le temps de 500 répétitions aux trois tailles dans Chromium ; si le calcul dépasse un budget de **5 s sur un ordinateur de bureau**, le plan choisit entre : (a) découper en lots avec rendu de la progression entre les lots (aucun Web Worker, aucune dépendance), (b) un Web Worker, (c) réduire la plus grande taille (par exemple à 3 000). Toute décision est inscrite dans le plan et les constantes ; **le contrat d'interface ci-dessous est identique dans les trois cas**.
- **Machine d'états** : `vide` → `en cours` → `terminé` | `interrompu` ; `terminé` ou `interrompu` → `périmé` quand un réglage de la situation (profil de J1, J2 de l'historique, graine) change. Le nombre de répétitions et le paramètre affiché ne rendent **pas** périmé (le paramètre n'est qu'un filtre d'affichage des mêmes calculs ; changer le nombre de répétitions demande de relancer, sans toucher aux résultats affichés avant le clic).
  - **Vide** : bloc `est.rep.empty.title` + `est.rep.empty.body` + le bouton primaire. Aucun graphique n'est dessiné à vide.
  - **En cours** : `<progress>` natif (`value`, `max` ; hauteur 8 px, rayon 4 px) + texte `est.rep.progress` (14/400) + bouton `est-rep-cancel` (`est.rep.cancel`, icône croix + libellé visible « Arrêter le calcul », 44 px). Le calcul **rend la main à l'interface entre deux lots** pour que les boutons, la navigation et le curseur restent utilisables. Le texte n'est pas annoncé à chaque lot : la zone de statut annonce seulement le début, la fin et l'annulation. La région de résultats porte `aria-busy="true"`.
  - **Terminé** : `est.rep.done` (zone de statut), graphique et tableau.
  - **Interrompu** : les répétitions déjà calculées restent affichées (elles sont valides : chacune est indépendante), avec `est.rep.cancelled` (`{k}` entier réel). Les statistiques utilisent ces `{k}` répétitions et le tableau les compte.
  - **Périmé** : les résultats restent visibles, avec le bandeau `est.rep.stale` (icône horloge, 14/600, fond `--panel`, bordure 2 px `--border-strong` pleine) **au-dessus** du graphique et du tableau, et chaque marque du graphique passe à **opacité 0,3** (contraste réduit, le bandeau porte l'information : jamais la couleur seule). Aucun recalcul automatique.
- **Nuage de points** (`viewBox 0 0 360 288`) : pour le paramètre choisi, trois groupes (un par taille, étiquette `est.rep.size` à gauche), chacun de deux bandes horizontales (naïf au-dessus, EM en dessous, hauteur 36 px). Abscisse de 0 à 1 (graduations constantes). Points : **carrés creux** (naïf), **disques pleins** (EM), de 8 px, opacité 0,6. **Jitter vertical déterministe** : décalage `f(i)` fonction pure de l'indice de répétition (suite à faible discrépance, ex. partie fractionnaire de `i × 0,618…`), **jamais `Math.random`** ; deux ouvertures de la page, deux apparences identiques. Une **ligne verticale pleine 2 px `--text`** traverse tous les groupes (vraie valeur, étiquette `est.rep.mark.true` en haut) ; sous chaque bande, un **triangle plein** marque la moyenne et une **barre horizontale de 2 px avec deux capuchons** marque ± un écart-type. Répétitions sans donnée pour le paramètre : non dessinées, comptées dans `est.rep.nodata` (14/400). Alternative `est.rep.chart.alt`.
- **Légende HTML** sous la figure : `est.mark.naive`, `est.mark.em`, `est.rep.mark.true`, `est.rep.mark.mean`, `est.rep.mark.sd`, avec pictogrammes.
- **Table** `est.rep.table.caption` : six lignes (3 tailles × naïf/EM), colonnes `est.rep.col.size` (effectif), méthode, `est.rep.col.count` (entier), `est.rep.col.mean`, `est.rep.col.sd`, `est.rep.col.bias` et `est.rep.col.ci` (`FltInterval`) ; badge « ≈ flottant » sur les colonnes à flottants, `est.rep.ci.note` dessous. Équivalent complet du nuage de points.
- **Lecture calculée** `est.rep.reading` (16/400) : construite avec les statistiques du tableau et la vraie valeur (`Frac` en texte) ; **le texte n'affirme jamais « biais » ni « variance qui baisse »** : il énonce des nombres, puis `est.rep.hint` formule la condition (« si un nuage se resserre… »). L'apprenant conclut lui-même ; le biais du naïf se lit dans la colonne « Biais » et son IC.
- `data-testid` : `est-rep-run`, `est-rep-cancel`, `est-rep-progress`, `est-rep-plot`, `est-rep-table`, `est-rep-stale`, `est-rep-reading`.

**`BestResponseTable`** (`#match-reponse`, EST-07, D-06, D-07, D-08)
- Table `mt.br.caption`, **six lignes** (carte de J2 × coup de J1 : mise, check) dans l'ordre V, D, R puis mise, check ; colonnes `mt.br.col.c2`, `mt.br.col.a1`, puis **les quatre J2** dans l'ordre `mt.br.col.em`, `mt.br.col.naive`, `mt.br.col.nash`, `mt.br.col.oracle` (la colonne EM est le point focal). Chaque cellule de décision : mot de l'action (`action.*`) + icône d'action ; en cas d'égalité exacte, **« indifférent »** (`mt.br.tie`) + `mt.br.tie.draw` avec les deux actions (14/400) et leur probabilité par `Frac` (ex. 1/2 chacune) ; cela fournit l'unique mot « indifférent » du module, repris du calculateur **[phase 1]**.
- La décision vient de `bestResponse` (même composant que le calculateur, **[contexte D-08]**) appliqué à la CPD estimée convertie **exactement** (un flottant est un rationnel dyadique : l'égalité n'est déclarée que si elle est exacte). Sous la cellule, la **marge** (différence d'espérance entre la meilleure action et la suivante) : `Flt` pour les colonnes préparées, `Frac` pour Nash et l'oracle ; marge non nulle mais inférieure à la précision d'affichage (moins de 1 pour 1 000) : texte `mt.br.near` au lieu d'un « ≈ 0,000 » trompeur **[plan]**. `mt.br.margin.note` sous la table.
- Paramètre sans donnée dont dépend la décision (D-06) : la cellule porte « † » (14/600) et, sous elle, `mt.br.start` ; la note `mt.br.start.note` s'affiche **une fois** sous la table quand au moins une cellule la cite. Le « † » n'est pas coloré. Une décision qui ne dépend pas du paramètre sans donnée n'est **pas** marquée (calculé par le moteur : la décision change-t-elle quand on remplace la valeur de départ ?) **[plan]**.
- 390 px : région défilante, première colonne collante, quatre colonnes de 120 px au plus. `data-testid` : `mt-br-table`, `mt-br-{c2}-{a1}-{em|naive|nash|oracle}` (avec `data-action`, `data-tie`, `data-start`).

**`MatchTable`** (`#match-partie`, EST-08, D-09, D-11)
- Pastilles de taille `mt-size-{n}` (`HISTORY_SIZES` de 100 à 10 000, défaut 1 000, libellé `mt.size.option`). Texte `mt.play.lead`.
- **Valeur focale** (`mt-focal`, avant la table) : `mt.focal.title`, `mt.focal.desc`, puis, en **Display 28/600**, le `Frac signed` de (espérance exacte EM − espérance exacte Nash), dans un bloc `role="status" aria-live="polite"` sur `--panel` (rayon 8 px, padding 16 px). Si le nombre est négatif : `mt.focal.neg`. Si le moteur indique que l'oracle n'améliore pas Nash (comparaison exacte), le bloc affiche `mt.nothing` (Display 28/600 non affiché, la valeur 0 reste lisible en 16/400 sous le texte).
- **Table** `mt.table.caption`, quatre lignes dans l'ordre **Préparé EM, Préparé naïf, Nash, Oracle** ; colonnes : `mt.col.strategy` (nom 16/600 + description 14/400 ; l'oracle porte `mt.s.oracle.desc`, Nash porte `mt.s.nash.ref`) ; `mt.col.exact` (`Frac signed`, **badge exact**) ; `mt.col.mean` (`Flt signed`, **badge flottant**) ; `mt.col.ci` (`FltInterval`) ; `mt.col.gap` (`Flt signed`, vide pour Nash : texte `mt.s.nash.ref`) ; `mt.col.gapci` (`FltInterval`, apparié) . Les deux zones (exact, flottant) sont **séparées par un filet vertical de 2 px `--border-strong`** et portent chacune leur badge : l'exact n'est jamais aligné dans la cellule d'un flottant.
- Notes visibles sous la table : `mt.exact.note`, `mt.ci.note` (méthode nommée : approximation normale), `est.kind.float.note`.
- `data-testid` : `mt-focal`, `mt-table`, `mt-row-{em|naive|nash|oracle}`, `mt-exact-{…}`, `mt-mean-{…}`, `mt-gap-{…}` (avec `data-value` et `data-kind`).

**`GainCurve`** (`#match-courbe`, D-10)
- Aucun réglage : une seule courbe, le gain cumulé de chaque J2. L'écart à Nash est dans `MatchTable` (colonnes « Écart à Nash observé » et son IC apparié).
- **Courbe** (`viewBox 0 0 360 264`) : quatre séries selon la grammaire « Graphiques » (oracle : plein 3 px + losanges ; EM : plein 2 px + disques ; naïf : pointillé + carrés ; Nash : tirets + triangles), marqueurs placés **toutes les N/10 donnes seulement** (pas de 500 marqueurs), **étiquette directe** de chaque série à son extrémité droite (14/600, avec anti-chevauchement vertical calculé), ligne de zéro 1 px `--border-strong`, **trait vertical 3 px `--accent`** à la donne choisie (`mt.curve.cursor`). Abscisse : numéro de donne (entiers) ; ordonnée : gain cumulé, entier.
- Légende HTML : nom + pictogramme + `mt.style.*` (le **mot** du style, pour ne pas dépendre de la lecture du dessin).
- **Parcours** : curseur `<input type="range" min="0" max="{N}" step="1">` `mt-curve-scrub` (`aria-label` `mt.curve.scrub`, `aria-valuetext` `mt.curve.at`, 44 px), texte `mt.curve.at` ; Début/Fin et flèches ; **pas de lecture automatique**, donc pas de `PlayerControls` (le match est calculé d'un bloc, rien n'est animé). La donne choisie est la même que la donne ouverte dans `DealBrowser` (une seule source).
- **Table équivalente** `mt.curve.table.caption` : quatre lignes, gain cumulé de chaque J2 à la donne choisie (entiers par `Frac signed`), toujours visible sous le curseur ; c'est l'alternative textuelle du graphique.
- `data-testid` : `mt-curve`, `mt-curve-scrub`, `mt-curve-table`, `mt-curve-cum-{em|naive|nash|oracle}`.

**`DealBrowser` et `DealDetail`** (`#match-donnes`, D-10)
- Table `mt.deals.caption`, **25 lignes par page**, pagination comme `HistoryBrowser` (`mt-deals-prev`, `mt-deals-next`), région défilante, première colonne collante. Colonnes : n°, carte de J1, carte de J2, coup de J1, **gain net de chaque J2** (quatre colonnes, `Frac signed` : « +2 », « −1 »), bouton `mt-deals-open-{n}` (libellé visible `mt.deals.open.label` « Ouvrir la donne » + icône, nom accessible `mt.deals.open` avec le numéro). Les gains ne sont **jamais** verts ou rouges : le signe (+ ou U+2212) et le chiffre portent le sens.
- **Ouverture d'une donne** : le bouton ouvre `DealDetail` **sous la table, dans le flux** (jamais flottant), `aria-expanded` sur le bouton, ligne marquée (accent n° 9, texte `est.hist.selected`) ; la donne choisie du curseur de `GainCurve` s'aligne dessus (la page de la table saute à la page de cette donne). Une seule donne ouverte à la fois ; Échap ferme le détail et rend le focus au bouton.
- `DealDetail` (`mt.deal.title`, `mt.deal.cards`) : **quatre lignes**, une par J2, dans l'ordre de la table : `mt.deal.line` avec la suite de coups (J1 puis J2, puis réponse de J1 s'il y a lieu, séparés par « › » ; mots `action.*`), le gain net par `Frac signed` (`mt.deal.gain`) et, quand la décision de J2 vient d'un tirage entre actions égales, le texte `mt.deal.draw` (le tirage se rejoue à l'identique avec la même graine). Résumé `mt.deal.same` ou `mt.deal.differ` (calculé, jamais écrit). Les coups de J1 sont **communs** aux quatre J2 quand les situations sont communes (nombres aléatoires communs) : le détail fait voir la divergence à partir du premier coup où les J2 diffèrent.
- `data-testid` : `mt-deals-table`, `mt-deal-row-{n}`, `mt-deal-detail`, `mt-deal-line-{em|naive|nash|oracle}`.

### Disposition

- **< 960 px**, une colonne, dans l'ordre de lecture de chaque sous-section : texte d'introduction, réglages, résultat (table ou graphique), légende, note.
- **≥ 960 px** : `#est-reglages` en deux colonnes (voir `SetupPanel`) ; `#est-comparaison` table à gauche (`minmax(0, 7fr)`) et graphique à droite (`minmax(0, 5fr)`) ; `#est-em` contrôles, lecture et table des paramètres à gauche (`5fr`), courbe à droite (`7fr`) ; `#est-etape-e` pleine largeur ; `#est-repetitions` réglages au-dessus, nuage de points à gauche (`7fr`), table à droite (`5fr`) ; `#match-reponse` pleine largeur ; `#match-partie` valeur focale au-dessus de la table pleine largeur ; `#match-courbe` courbe à gauche (`7fr`), légende et table équivalente à droite (`5fr`). Écart de colonnes 32 px. Aucun élément collant en plus du bandeau.

### Mouvement (WEB-08) **[phase 2]**

- Détection et règles inchangées (`motion.svelte.ts`, `data-motion`, règle globale de `tokens.css`).
- Le **seul** calcul animé du module est la lecture de la courbe EM (itération par itération). Elle est pure : l'étape affichée est une fonction de (trace, indice) ; aucun nombre n'est écrit dans la couche de rendu. En mouvement réduit, chaque itération s'affiche d'un coup ; tous les contrôles restent disponibles.
- Aucune autre animation : graphiques, tables, résultats de répétitions, match et donnes changent d'état instantanément. La barre `<progress>` des répétitions est **déterminée** (valeur réelle), sans motif animé. Transitions CSS héritées de 120 ms (fond, bordure) seulement.

### Clavier et lecteurs d'écran (WEB-08)

- Éléments natifs partout. **Ordre de tabulation = ordre de lecture**, aucun `tabindex` positif. Dans `#est-reglages` : profils → curseurs de J1 → curseurs de J2, remettre Nash → nombre de donnes → graine → Nouveau tirage. Dans `#est-em` : contrôles du lecteur → bascule du tableau. Dans `#est-repetitions` : nombre → paramètre → Répéter (→ « Arrêter le calcul » pendant le calcul : le focus passe sur ce bouton au lancement et revient sur Répéter à la fin).
- Touches : Espace et Entrée activent boutons et pastilles ; flèches pour pastilles radio et curseurs ; Début et Fin pour le curseur d'itération et le curseur de donne ; Entrée valide la graine ; Échap ferme `DealDetail`. Pas de raccourci global. Aucune trappe de focus, aucune boîte modale.
- Les nœuds des graphiques ne sont pas focalisables : tout ce qui est interactif est HTML ; chaque graphique a `role="img"` et sa table équivalente à portée de Tab (région défilante).
- Annonces (zone de statut `role="status"`, une seule pour le module) : historique recalculé, nouvelle graine, début / fin / annulation des répétitions, match recalculé, lecteur EM (comme en phase 2). `aria-live` des lectures calculées : `polite`, **jamais à chaque lot de calcul**.
- Chaque `Frac` et chaque `Flt` garde son `aria-label` parlé ; les flottants sont toujours précédés de « environ » (`frac.approx`). En-têtes `scope="col"` / `scope="row"`, chaque table a un `<caption>`.
- Aucune information par la couleur seule (voir « Color »). Cibles de 44 px. Contraste vérifié.

### États d'interaction communs

Inchangés par rapport à 02-UI-SPEC.md (repos, survol `--panel`, focus anneau 2 px, sélectionné 2 px `--accent` + `--accent-soft` + graisse 600, bornes `aria-disabled` + fond `--panel` + bordure pointillée + annonce). Ajouts : **ligne sélectionnée** (accent n° 9) ; **résultats périmés** (opacité 0,3 des marques + bandeau texte) ; **calcul en cours** (`aria-busy`, barre `<progress>`, bouton « Arrêter le calcul »).

---

## UI Considerations

> Couverture d'états des éléments du module. Les textes d'erreur et d'état vide sont dans `## Copywriting Contract` ; ils ne sont pas répétés ici.

Applicable state considerations resolved: 22 covered, 5 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | répétitions avant le premier lancement | ✅ covered | Bloc `est.rep.empty.*` avec le bouton primaire ; aucun graphique dessiné à vide |
| empty | étape E sans donne cachée | ✅ covered | `est.e.none.*` ; les contrôles de choix de donne cachée sont masqués |
| empty | historique filtré sans ligne | ✅ covered | `est.hist.empty` ; la pagination se désactive (`aria-disabled`) |
| empty | paramètre sans aucune main informative | ✅ covered | « aucune donnée » pour naïf et EM, jamais un nombre ; aucune marque dans le graphique ; la meilleure réponse marque « † valeur de départ, non estimée » ; avertissement `est.nodata.warn` dans les réglages |
| loading | répétitions (calcul long) | ✅ covered | Progression déterminée, calcul découpé en lots qui rendent la main, bouton « Arrêter le calcul », `aria-busy` ; résultats déjà calculés conservés en cas d'interruption |
| loading | recalcul synchrone à 10 000 donnes | 🧪 backstop | Coût mesuré par le plan ; au-delà de 100 ms, validation des curseurs à `change` et `aria-busy` + `est.busy` ; durée réelle vérifiée en e2e et à la main |
| error | étape E impossible, EM interrompu | ✅ covered | `ImpossibleBlock` + corps propre ; aucune pondération, aucune division par zéro, aucun repli uniforme, jamais NaN |
| error | log-vraisemblance en baisse (défensif) | ✅ covered | `est.em.bug` en bloc d'alerte : le bogue est visible, jamais masqué |
| error | graine invalide | ✅ covered | La graine active est conservée, `aria-invalid`, message `est.seed.invalid`, annonce |
| partial | six paramètres dont certains sans donnée | ✅ covered | Chaque ligne porte son propre état ; les autres s'affichent normalement ; le tableau de la meilleure réponse marque seulement les décisions qui en dépendent |
| partial | répétitions interrompues | ✅ covered | `est.rep.cancelled` avec le nombre exact de répétitions retenues ; statistiques calculées sur celles-ci |
| partial | répétitions sans donnée pour le paramètre affiché | ✅ covered | Non dessinées, comptées par `est.rep.nodata` et par la colonne « Répétitions avec donnée » |
| stale | répétitions après changement de J1, de J2 ou de graine | ✅ covered | Bandeau `est.rep.stale`, marques à opacité 0,3, aucun recalcul automatique |
| zero-one-many | complétions d'une main (révélée : une ; cachée : deux) | ✅ covered | Révélée : `est.e.revealed` à poids plein ; cachée : deux lignes dont les poids somment à 1 (somme calculée) |
| zero-one-many | égalités de la meilleure réponse | ✅ covered | « indifférent » + tirage au hasard entre les actions égales (D-08) ; exact, jamais sur des flottants proches |
| populated | match à Nash ou à un J1 inexploitable | ✅ covered | `mt.nothing` (comparaison exacte oracle contre Nash) ; aucune division, donc aucun cas de dénominateur nul |
| populated | préparé moins bon que Nash | ✅ covered | La valeur focale est négative et signée ; `mt.focal.neg` l'explique  |
| exact vs float | tout nombre affiché | ✅ covered | `Frac` (exact), `Flt` (≈, italique, badge pointillé), entier ; aucun flottant en fraction, aucun arrondi présenté comme exact ; garde statique sur `web/src/ui/` |
| long-text | libellés FR plus longs que EN, noms de stratégies, légendes | ✅ covered | Passage à la ligne, hauteur minimale 44 px, jamais fixe ; `nowrap` seulement sur `Frac` et `Flt` |
| media | mouvement réduit | ✅ covered | Seule la courbe EM s'anime (lecture par étapes) ; `data-motion="reduced"` + media query ; `emulateMedia` en e2e |
| media | graphiques SVG | ✅ covered | `role="img"` + titre + alternative ; texte ≥ 14 px à 390 px (viewBox 360) ; aucune donnée dans le SVG, toutes dans une table HTML ; forme + trait + étiquette directe + légende textuelle |
| interactive-control | précédent / suivant aux bornes (pages, donne cachée, itération) | ✅ covered | `aria-disabled` sans `disabled`, focus conservé, annonce |
| interactive-control | changement de langue pendant un calcul ou une lecture | ✅ covered | Le store porte l'état ; rien ne se remonte ; le calcul de répétitions continue |
| overflow | tables (comparaison, match, donnes, historique, répétitions) à 390 px | 🧪 backstop | Régions `role="region" tabindex="0"` à défilement horizontal, première colonne collante ; `scrollWidth ≤ innerWidth` de la page vérifié par `mobile.spec.ts` ; qualité visuelle par contrôle humain |
| overflow | nuage de points (600 points) et courbes à 390 px | 🧪 backstop | Marques de 8 px dans une bande de 36 px, jitter déterministe ; non-chevauchement des étiquettes de séries vérifié par boîtes englobantes ; lisibilité de la densité vérifiée à la main |
| interactive-control | curseurs de J1, de J2, de donne, champ de graine à 390 px | 🧪 backstop | Cibles de 44 px, deux colonnes de curseurs de 172 px au plus ; ergonomie au doigt par contrôle humain (Chromium ne démarre pas dans ce conteneur) |
| performance | 500 répétitions × trois tailles | 🧪 backstop | Budget de 5 s à mesurer par le plan (lots, Worker ou taille réduite) ; contrat d'interface identique ; vérifié en CI par un test de non-gel (le bouton « Arrêter le calcul » répond pendant le calcul) |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | aucun (`Tool: none`) | not applicable |
| third-party | aucun | not applicable : aucun registre, aucun bloc tiers ; aucune dépendance ajoutée (ensemble de neuf paquets verrouillé au plan 01-01, vérifié par `web/scripts/audit-lockfile.mjs`) ; aucune bibliothèque de graphiques : SVG fait main |

---

## Alignement avec le code existant

Fichiers que les plans de la phase 3 doivent toucher ou créer, et pourquoi.

| Fichier | Changement | Pourquoi |
|---------|------------|----------|
| `web/src/App.svelte` | deux liens de navigation `nav.estimation` et `nav.match` ; `<Estimation />` et `<Match />` après `<Inference />` | ancres `#estimation` et `#match` publiques **[contexte D-12]** |
| `web/src/ui/Estimation.svelte`, `Match.svelte` (nouveaux) | conteneurs des deux sections | une section = un composant, comme `Inference` |
| `web/src/ui/Flt.svelte` (nouveau) + `format.ts` | `Flt`, `FltInterval`, `formatFloat`, `formatSci` | règle « exact ou flottant » ; `Frac` reste le seul rendu d'un exact |
| `web/src/ui/{SetupPanel,SeedField,HistoryBrowser,EstimateTable,EstimatePlot,EmCurve,EStepPanel,RepetitionPlot,BestResponseTable,MatchTable,GainCurve,DealBrowser,DealDetail}.svelte` (nouveaux) | composants décrits ci-dessus | contrat d'interface |
| `web/src/ui/charts/` (nouveau) | `scale.ts` (échelles, graduations), `jitter.ts` (décalage déterministe), marqueurs SVG réutilisables, **fonctions pures** | un seul vocabulaire de graphiques ; testés sans DOM ; aucun littéral de donnée dans le rendu |
| `web/src/ui/ProfilePicker.svelte` | extraire une version à props (`cursors`, `profile`, callbacks, préfixe de `data-testid`) ; la version de la phase 1 la branche sur `scenario` sans changer son rendu | réutilisation sans partager l'état **[contexte D-03]** |
| `web/src/ui/PlayerControls.svelte` | prop `prefix` : `'ve' \| 'ct' \| 'em'` | troisième lecteur |
| `web/src/state/estimation.svelte.ts`, `match.svelte.ts` (nouveaux) | états du module (voir « Page et ordre de lecture ») ; aucun accès à `scenario` | **[contexte D-03, D-12]** ; l'état survit à la bascule de langue |
| `web/src/core/…` (moteur) | simulation de l'historique (flux séparés, nombres aléatoires communs pour le match), naïf, EM (trace, arrêt), étape E (poids), meilleure réponse à une CPD estimée → CPD de J2, espérances exactes de chaque stratégie, statistiques et IC, répétitions par lots | l'interface ne calcule rien ; `purity.test.ts` couvre les nouveaux modules |
| `scripts/export_fixtures.py`, `web/tests/fixtures/` | fixtures : EM et naïf sur des historiques fixés (mains listées), étape E, meilleure réponse à une CPD estimée, valeur exacte de chaque stratégie du match | **[contexte]** : comparaison exacte ou statistique, jamais bit à bit entre deux PRNG |
| `web/src/i18n/fr.ts`, `en.ts` | clés du catalogue ci-dessus ; parité de clés et de paramètres ; U+00A0 devant « : ; ? ! » ; P1/P2 en anglais | WEB-02 ; tests `i18n.test.ts` |
| `web/src/styles/tokens.css` | ajouter `--chart-marker: 8px` ; aucune couleur, aucune durée | contrat « Design System » |
| `web/e2e/*.spec.ts` | les sélecteurs globaux existants (`[data-testid^="bayes-row-"]`, `ev-`, `cursor-`, `profile-`, `display-`, `c2-`, `a1-`, `hand-`, `node-`, `leaf-`, `alpha`) **et ceux de la phase 2** (`inf-`, `ve-`, `ct-`, `factor-`, `concord`, `jt-`, `fq-`, `out-`, `p2-`) **ne doivent croiser aucun `data-testid` du module 2**. Préfixes du module : `est-`, `em-`, `mt-` (jamais `p2-`, `profile-`, `cursor-`, `hand-` seuls) | les specs comptent ces éléments sur toute la page |
| `web/e2e/` (nouveaux) | `estimation.spec.ts` (graine rejouée, filtre cachées, étape E suivie du lecteur EM, répétitions lancées / annulées / périmées, clavier, mouvement réduit), `match.spec.ts` (quatre lignes, curseur de donne, parcours), extension de `mobile.spec.ts` (`scrollWidth`, 390 px) | WEB-05, WEB-08 ; l'e2e ne tourne qu'en CI |
| Tests unitaires (nouveaux) | garde statique « aucun flottant formaté hors `Flt` » ; garde « aucun nombre de donnée dans un SVG de `charts/` » ; i18n (parité, U+00A0) ; flux séparés ; jitter déterministe | rendre les règles du contrat vérifiables |

---

## Addendum post-recherche (2026-12-11)

Ces décisions ont été prises avec l'utilisateur après la recherche (CONTEXT D-01 révisé, D-15 à D-17). Le planificateur ajoute les clés de catalogue correspondantes, en FR et EN. Il respecte les règles de copie de ce contrat : verbe + nom pour une action, U+00A0 devant « : ; ? ! », P1/P2 en anglais, aucun nombre de jeu écrit en dur.

- **Profil par défaut : trop prudent.** L'ordre des pastilles ne change pas.
- **Compte de non-convergence (D-15).** Une clé du type `est.rep.notconverged` donne le nombre de répétitions où l'EM a atteint son plafond d'itérations, sur le total, avec une phrase neutre sur la convergence lente due aux cartes cachées. Le nombre vient du moteur. Il s'affiche en texte (`--text-muted`), sans couleur d'avertissement.
- **Situation impossible sous l'estimation (D-16).** Une marque distincte de « † » apparaît dans `BestResponseTable` (par exemple « ‡ », avec une note `mt.br.fallback`) : « situation impossible sous l'estimation, J2 joue Nash ». La marque est un glyphe et un texte, jamais une couleur seule.
- **Colonne Nash (D-17).** Elle montre les probabilités de Nash en `Frac`. La cellule de marge est vide de nombre et porte le texte « stratégie mixte ».
- **IC dégénéré (D-17).** Quand le moteur signale `degenerate`, la cellule d'IC affiche un texte dédié (`mt.ci.degenerate`, par exemple « intervalle non estimable : toutes les donnes donnent le même écart »), jamais `[x ; x]`.
- **Nuage naïf de φ (D-17).** Une note `est.rep.naive.phi` explique que φ̂ naïf vaut 1 ou « aucune donnée » par construction.

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-11 (gsd-ui-checker, après une révision)
