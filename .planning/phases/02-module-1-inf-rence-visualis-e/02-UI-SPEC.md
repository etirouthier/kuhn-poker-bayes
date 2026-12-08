---
phase: "02"
slug: "module-1-inference-visualisee"
status: approved
reviewed_at: "2026-12-08"
shadcn_initialized: false
preset: none
created: "2026-12-08"
---

# Phase 02 — UI Design Contract

> Contrat visuel et d'interaction de la phase 2 : le module 1 « Inférence » (élimination de variables animée, arbre de cliques animé, concordance des méthodes, loi jointe C1 × C2, fréquences naturelles, point de vue extérieur). Généré par gsd-ui-researcher, à vérifier par gsd-ui-checker.
>
> **Ce contrat étend 01-UI-SPEC.md (approuvé le 2026-12-07) et ne le redéfinit pas.** Tout ce qui n'est pas dit ici est hérité tel quel : jetons de `web/src/styles/tokens.css`, échelle d'espacement, quatre tailles et deux graisses, palette, `Frac`, bandeau fixe, cibles de 44 px, anneau de focus, conteneurs de tableaux défilants.
>
> Convention de lecture : **[contexte]** = décision verrouillée de 02-CONTEXT.md ; **[phase 1]** = règle héritée de 01-UI-SPEC.md ; **[choix Claude]** = valeur choisie ici dans la latitude laissée (mode autonome, aucune question posée à l'utilisateur) ; **[plan]** = point que le plan du moteur ou de l'interface doit respecter.
>
> Principe directeur (valeur centrale du projet) : une animation fausse ou approximative sans le dire serait pire que pas d'animation. Donc : (1) tout nombre affiché vient du moteur exact et passe par `Frac` (ou `Freq` pour un effectif arrondi, voir plus bas) ; (2) la couche d'animation est une **fonction pure de (trace, numéro d'étape)** et ne contient aucun nombre du jeu ; (3) un message non normalisé ne ressemble jamais à une loi de probabilité ; (4) la couleur n'est jamais le seul signal ; (5) tout se fait au clavier ; (6) la préférence « mouvement réduit » est respectée ; (7) 390 px reste utilisable.

---

## Couverture des exigences

| Exigence | Où le contrat la satisfait |
|----------|----------------------------|
| INF-03 point de vue extérieur | Sous-section `#inf-exterieur` : coups observés, CPD de J2 par curseurs, probabilité que J2 gagne avec le détail des cas |
| INF-04 flux animé, facteur au clic | `NetworkGraph` animé (tirets directionnels sur les arcs), étagère de facteurs, bulle de facteur |
| INF-05 ordre d'élimination | `OrderPicker` (ordres nommés + libre), tableau des tailles et comparaison des ordres |
| INF-06 messages sur l'arbre de cliques | `CliqueFigure` animée, messages étiquetés « non normalisé » avec leur masse totale |
| INF-07 concordance | `ConcordancePanel` : trois méthodes côte à côte, colonne « = » calculée par le moteur |
| INF-08 loi jointe C1 × C2 | `JointTable` 3 × 3, trois niveaux d'évidence, cases impossibles visibles |
| INF-09 fréquences naturelles | `FrequencyTree` « sur {n} donnes », effectifs arrondis avec ≈ et valeur exacte au clic |
| WEB-06 contrôles de lecture | `PlayerControls` sur chaque animation : lecture/pause, précédent, suivant, vitesse, remise à zéro, curseur d'étape |
| WEB-08 clavier, mouvement réduit, couleur non seule | Sections « Mouvement », « Clavier et lecteurs d'écran » et règle de non-dépendance à la couleur |

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none **[phase 1]** (pile Svelte 5 + Vite + TypeScript ; shadcn/ui est réservé à React ; aucun paquet npm ajouté en phase 2, ensemble verrouillé par le plan 01-01) |
| Preset | not applicable |
| Component library | none : composants Svelte 5 maison, CSS à portée de composant, jetons en propriétés CSS personnalisées **[phase 1]** |
| Icon library | none : SVG en ligne fait main (viewBox 24, trait 2 px `currentColor`, extrémités arrondies, `aria-hidden="true"`). Nouvelles icônes de la phase : lecture, pause, précédent, suivant, remise à zéro, sigma (éliminé), œil (observé), point d'interrogation cerclé (requête), coche (identique, déjà existante), signe différent (écart), flèche de flux |
| Font | pile système, `font-variant-numeric: tabular-nums` **[phase 1]** |
| Jetons | `web/src/styles/tokens.css`. **Aucune nouvelle couleur.** Deux jetons de durée ajoutés : `--motion-step: 300ms` (apparition d'un facteur), `--motion-flow: 1200ms` (un cycle de tirets). Les délais de lecture automatique vivent dans `web/src/ui/anim/timing.ts` (voir « Vitesse ») |
| Thème | clair uniquement **[phase 1]** |
| Component inventory | non applicable (`Tool: none`, pas de système de composants) ; les composants maison existants et à écrire sont listés, avec leur provenance, dans « Composants et interactions » |

---

## Spacing Scale

Échelle héritée **[phase 1]**, multiples de 4 uniquement : xs 4 · sm 8 · md 16 · lg 24 · xl 32 · 2xl 48 · 3xl 64.

Usage propre à la phase 2 :

| Token | Usage dans le module |
|-------|----------------------|
| xs 4px | écart icône-libellé des boutons de lecture, marge des indices `<sub>` |
| sm 8px | écart entre boutons de la barre de contrôle, padding des cellules de table de facteur, écart entre pastilles de vitesse |
| md 16px | padding des bulles et des blocs, écart entre l'étagère de facteurs et la figure, marge latérale de page sur téléphone |
| lg 24px | écart entre blocs d'une sous-section |
| xl 32px | écart entre les deux colonnes à partir de 960 px ; écart entre sous-sections sur téléphone |
| 2xl 48px | écart entre sous-sections à partir de 640 px |
| 3xl 64px | inchangé (bas de page) |

Exceptions (toutes multiples de 4) :
- Cible tactile minimale **44 px** pour : boutons de lecture, pastilles de vitesse, curseur d'étape, boutons d'ordre (monter/descendre), pastilles radio de l'ordre et du niveau d'évidence, puces de facteur, effectifs arrondis cliquables, boutons « Afficher les cases à 0 » et « Fermer », curseurs de J2, liens de la navigation interne.
- Barre de contrôle : hauteur de ligne 44 px, deux lignes à 390 px (boutons, puis vitesse et curseur d'étape).
- `NetworkGraph` animé : `viewBox="0 0 360 272"` et rayon 8 px, **identique à la figure de phase 1**. `CliqueFigure` : `viewBox="0 0 360 296"`, largeur 100 % (max 560 px), rayon 8 px.
- Table de facteur : hauteur maximale **320 px** avec défilement vertical interne (en-tête collant), dans un conteneur `role="region" tabindex="0"`.
- Barres de taille (tableau des tailles) : hauteur 8 px, rayon 4 px.
- `scroll-margin-top: 76px` déjà posé sur `section[id]` : il s'applique aussi aux sous-sections `#inf-*` (elles sont des `<section id>`).
- Filets : 1 px (séparateurs, filet au-dessus d'une sous-section) ; 2 px (bordure d'élément actif, de message non normalisé, de focus) ; 3 px (bordure active d'un nœud ou d'une clique).
- Points de rupture inchangés : 480, 640, 960.

---

## Typography

Exactement **quatre tailles et deux graisses**, héritées **[phase 1]** (16/400 · 14/400 et 14/600 · 20/600 · 28/600 ; interlignes 1,5 · 1,4 · 1,2 · 1,2). Aucune taille ni graisse nouvelle.

Affectation propre à la phase 2 :

| Élément | Taille / graisse |
|---------|------------------|
| `<h2>` du module (`inf.title`) | Heading 20/600 |
| `<h3>` de sous-section (élimination, cliques, concordance, loi jointe, fréquences, point de vue extérieur) | 16/600 |
| `<h4>` de bloc (ordre, facteurs, tailles, coups observés…) | Label 14/600 |
| Légende d'étape (`StepCaption`), phrases de la page | Body 16/400 |
| Titre court d'étape (« Sommer (éliminer A3) ») | Body 16/600 |
| Notations des en-têtes (`P(C1)`, `f_A3`, `μ_{2→1}`), légendes de figure, notes, badges (« non normalisé », « CPD », « loi de probabilité ») | Label 14/400 ; badges et en-têtes de colonnes en 14/600 |
| **Valeur focale** : probabilité que J2 gagne (`out-win`) | Display 28/600 (taille Display déjà déclarée ; le `Frac` hérite de la taille de son conteneur) |
| Nombres des tables (Frac, tailles entières, effectifs) | Body 16/400, 16/600 pour la ligne de total |
| Texte SVG (noms de variables, états, noms de cliques) | 16/600 pour le nom ; 14/400 pour l'état ; **viewBox de 360 de large**, donc ≥ 14 px à 390 px |

Règles propres :
- **Indices** `<sub>` : `font-size: var(--size-label)` imposé, pour ne pas fabriquer une cinquième taille (le `<sub>` natif est à 83 %). `withSubscripts` (déjà dans `NetworkFigure`) est extrait dans `web/src/ui/anim/notation.ts` et étendu aux indices entre accolades (`μ_{2→1}`) **[plan]**.
- Noms de facteurs et de messages : symboles indépendants de la langue (`f_C1`…`f_A3` pour les CPD, `π_1`, `π_2` pour les produits, `τ_1`, `τ_2` pour les résultats de somme, `Ψ_1`, `Ψ_2` pour les cliques, `μ_{2→1}`, `μ_{1→2}` pour les messages, `Z`). **`φ` n'est jamais un nom de facteur** : il est réservé à la probabilité de suivre de J1 **[phase 1]**.
- Signe moins toujours U+2212. Séparateur de milliers de `{n}` : espace fine insécable en français, virgule en anglais (`Intl.NumberFormat` de la langue).

---

## Color

Répartition 60 / 30 / 10 **[phase 1]**, inchangée. Aucune couleur n'est ajoutée.

| Role | Value | Usage dans le module |
|------|-------|----------------------|
| Dominant (60 %) | `--bg #FAF9F6`, `--surface #FFFFFF` | fond de page, cellules de tables, boîtes de nœuds et de cliques |
| Secondary (30 %) | `--panel #EFF2F6`, `--border-strong #6F7A8C` | fond des figures SVG, en-têtes de tables, nœuds éliminés, tables non normalisées, arcs au repos |
| Accent (10 %) | `--accent #1D5FD1`, `--accent-soft #E4EDFB` | voir la liste réservée ci-dessous |
| Destructive | `--destructive #B42318` | **non utilisé** (aucune action destructive ; « Remise à zéro » ne détruit que l'avancement de l'animation) |

**Accent reserved for** (liste de phase 1, étendue ; les points 1 à 6 sont inchangés, 7 à 9 sont nouveaux **[choix Claude]**) :
1. l'état sélectionné des cartes de J2 et des jetons d'action de J1 ;
2. la pastille de profil cochée, le segment actif de la bascule fraction/décimal, **et les pastilles cochées de l'ordre d'élimination, de la vitesse, du niveau d'évidence et de l'action observée de J2** (bordure 2 px + fond `--accent-soft`) ;
3. le remplissage et le pouce des curseurs (`accent-color`), y compris le curseur d'étape et les curseurs de J2 ;
4. l'anneau de focus clavier `:focus-visible` ;
5. les boutons primaires : `hand-analyse` (phase 1) **et le bouton Lecture / Pause / Rejouer de chaque animation** (fond `--accent`, texte `#FFFFFF`) ;
6. les liens du texte et de la navigation ;
7. **l'élément en cours de l'étape affichée** : nœud en cours d'élimination, clique active, arc ou flèche de message parcouru par un flux (tirets), ligne « en cours » du tableau des tailles (bordure 3 px pour un nœud ou une clique, trait 3 px pour un arc, fond `--accent-soft` pour une ligne) ;
8. le symbole de flux (pointe de flèche) des arcs parcourus ;
9. aucun autre usage. L'accent n'est **jamais** utilisé pour : un nombre, un titre, un badge de type de facteur, un état de concordance, le posterior.

Couleurs sémantiques, usages étendus **[choix Claude]** :

| Role | Value | Usage |
|------|-------|-------|
| Success | `--success #17703F` sur `--success-soft #E3F3EA` | **uniquement** (a) le bloc `best` de phase 1, (b) **le verdict de concordance réussie** (icône coche + texte « identiques »), (c) la pastille « plus économe » du tableau de comparaison des ordres |
| Warning | `--warning #7A4B00` sur `--warning-soft #FFF1D6`, bordure `--warning-border #9A5B00` | **uniquement** (a) le bloc `impossible` (observation impossible, phase 1 et phase 2), (b) le bloc d'écart de concordance (ne doit jamais apparaître ; il rend un bogue visible plutôt que de le masquer) |

### Normalisé ou non : un langage visuel qui ne repose pas sur la couleur

Règle unique, **pilotée par le type de l'objet dans la trace, jamais par sa valeur** (un message dont la masse vaut 1 par hasard reste « non normalisé ») :

| Type (`kind`) | Objets | Marque |
|---------------|--------|--------|
| `cpd` | les cinq CPD avant l'évidence | badge « CPD » à bordure **pleine** 1 px ; note `fac.kind.cpd.note` |
| `raw` | tout facteur issu de l'évidence, d'un produit, d'une somme, d'un message ou d'une croyance de clique ; masses de la loi jointe non conditionnée à Z ; masses de l'énumération | badge « non normalisé » à bordure **tiretée** 2 px `--border-strong`, glyphe Σ, table entourée du même trait tireté, fond `--panel`, ligne « Masse totale » en fraction brute ; note `fac.kind.raw.note` |
| `posterior` | le posterior final, les tables de la loi jointe, les proportions | badge « loi de probabilité (somme 1) » à bordure **pleine** 2 px, fond `--surface`, ligne de total calculée par le moteur qui vaut 1 |

Interdits pour tout objet `raw` : pourcentage, barre ou jauge proportionnelle à sa valeur, diagramme circulaire, fond vert ou bleu, **colonne normalisée placée à côté** **[contexte]**. Les barres du tableau des tailles représentent des **nombres de cases** (entiers), pas des masses, et portent toujours leur nombre à côté.

Règle de non-dépendance à la couleur (WEB-08) : chaque information portée par une teinte l'est aussi par une forme, un trait ou un texte.
- État d'un nœud : « observé » = œil + bordure 3 px pleine + texte « = Dame » ; « requête » = point d'interrogation cerclé ; « en cours » = bordure 3 px + sigma + libellé ; « éliminé » = sigma + fond `--panel` + texte `--text-muted` + libellé. Tous ces états sont aussi écrits dans le `<title>` du nœud.
- Arc parcouru par un flux : tirets + trait 3 px + pointe de flèche à l'arrivée + phrase de la légende d'étape (« les nombres vont de A3 vers C1 »). Arc « impliqué » sans direction : trait plein 3 px. Aucun lien n'est ajouté au graphe par l'élimination dans ce réseau (voir 02-RESEARCH.md, correction C1) : le contrat ne prévoit donc aucun tracé de lien créé.
- Concordance : « = » en symbole et le mot « identiques » ; écart : « ≠ » et le mot « différentes ».
- Case de la loi jointe : « même carte » (impossible par les règles) et « écartée » (par l'évidence) sont **deux textes distincts** avec deux icônes distinctes, jamais deux teintes.
- Contraste vérifié : `--accent` sur `--panel` ≈ 5,1:1 (≥ 3:1 pour les tracés), `--accent` sur `--accent-soft` ≈ 5,0:1 ; le texte sur fond `--accent-soft` reste en `--text` (13,3:1, recalculé depuis `tokens.css` dans 02-RESEARCH.md).

---

## Copywriting Contract

Chaque texte existe en français ET en anglais (WEB-02) ; les paramètres `{x}` sont identiques dans les deux langues (test de parité). **Aucun nombre du jeu n'est écrit dans un texte** : tailles, effectifs, masses, probabilités viennent du moteur ; le nombre de donnes `{n}` vient d'une constante exportée par le moteur (`NATURAL_BASE`), pas du dictionnaire. Vocabulaire **[phase 1]** : cartes Valet / Dame / Roi (EN Jack / Queen / King), actions « mise / check / suit / couche » (EN bet / check / call / fold), joueurs **J1 / J2** (EN **P1 / P2**).

| Element | Copy |
|---------|------|
| Primary CTA | FR : **Lancer l'animation** (`ctl.play`) — EN : **Play animation**. Bouton primaire de chaque animation. Une fois l'animation terminée il devient **Rejouer** / **Replay** (remise à zéro puis lecture) ; pendant la lecture, **Pause** |
| Secondary CTA | FR : **Réinitialiser l'animation** (`ctl.reset`) — EN : **Reset animation** ; icône seule avec `aria-label` et `title` |
| Empty state heading | Sans objet : le module n'a aucun état vide. Il est toujours calculable (le scénario de phase 1 est toujours complet ; défaut : Dame, mise, Nash ; `a2` prend par défaut le premier coup légal) |
| Empty state body | Sans objet. Sans JavaScript, le `<noscript>` de phase 1 couvre toute la page |
| Error state | **Observation impossible** (`bayes.impossible.title`, clé de phase 1 réutilisée) suivie d'un corps propre à chaque sous-section : le problème (la masse totale Z vaut 0, aucune carte ni aucun coup ne produit cette observation avec ces stratégies) et la sortie (changer l'action observée, le profil de J1 ou une probabilité de J2). Aucune division par zéro, aucun posterior, aucun repli uniforme, jamais « NaN ». Le second état d'erreur, l'écart de concordance, est défensif et signale un bogue (`cc.verdict.no`) |
| Destructive confirmation | Aucune action destructive. « Remise à zéro » ramène l'animation à l'étape 0 sans confirmation ; rien n'est persisté. Changer l'ordre, le profil, la carte ou l'action remet aussi l'animation à l'étape 0 et la met en pause (annoncé dans la zone de statut) |

### Catalogue bilingue

« (nouvelle) » = clé à ajouter à `fr.ts` et `en.ts`. Les clés de phase 1 réutilisées ne sont pas répétées (`action.*`, `card.*`, `bayes.impossible.title`, `table.j1`, `table.j2`, `tree.showdown`, `tree.fold.j1`, `net.legend.hidden`, `frac.*`).

**Navigation et section**

| Clé | Français | English |
|-----|----------|---------|
| `nav.inference` | Inférence | Inference |
| `net.more` (remplace `net.soon`, rendu comme lien vers `#inference`) | Voir ce calcul s'animer sur le réseau | Watch this computation animate on the network |
| `inf.title` | Inférence : comment le posterior se calcule | Inference: how the posterior is computed |
| `inf.lead` | Le calculateur donne le posterior de la carte de J1. Ici, on regarde comment il se calcule, de trois façons exactes qui donnent la même fraction, puis on change de point de vue. | The calculator gives the posterior of P1's card. Here we watch how it is computed, in three exact ways that give the same fraction, then we change point of view. |
| `inf.nav.aria` | Parties du module Inférence | Parts of the Inference module |
| `inf.nav.elim` | Élimination | Elimination |
| `inf.nav.cliques` | Cliques | Cliques |
| `inf.nav.concord` | Concordance | Agreement |
| `inf.nav.joint` | Loi jointe | Joint law |
| `inf.nav.freq` | Fréquences | Frequencies |
| `inf.nav.outside` | Point de vue extérieur | Outside view |
| `inf.recap.title` | Situation reprise du calculateur | Situation taken from the calculator |
| `inf.recap.text` | J2 a la carte {card}, J1 a joué « {action} », profil de J1 : {profile}. | P2 holds the {card}, P1 played “{action}”, P1's profile: {profile}. |
| `inf.recap.query` | Question : quelle est la probabilité de chaque carte de J1, sachant ces deux observations ? | Question: what is the probability of each P1 card, given these two observations? |
| `inf.recap.change` | Modifier dans le calculateur | Change in the calculator |

**Contrôles de lecture (communs aux deux animations)**

| Clé | Français | English |
|-----|----------|---------|
| `ctl.group` | Contrôles de l'animation | Animation controls |
| `ctl.play` | Lancer l'animation | Play animation |
| `ctl.pause` | Pause | Pause |
| `ctl.replay` | Rejouer | Replay |
| `ctl.prev` | Étape précédente | Previous step |
| `ctl.next` | Étape suivante | Next step |
| `ctl.reset` | Réinitialiser l'animation | Reset animation |
| `ctl.speed` | Vitesse | Speed |
| `ctl.speed.slow` | Lente | Slow |
| `ctl.speed.normal` | Normale | Normal |
| `ctl.speed.fast` | Rapide | Fast |
| `ctl.scrub` | Aller à l'étape | Go to step |
| `ctl.step` | Étape {k} sur {n} | Step {k} of {n} |
| `ctl.step.text` (valeur parlée du curseur) | Étape {k} sur {n} : {title} | Step {k} of {n}: {title} |
| `ctl.state.playing` | Lecture en cours | Playing |
| `ctl.state.paused` | En pause | Paused |
| `ctl.at.start` | Début : il n'y a pas d'étape précédente. | Start: there is no previous step. |
| `ctl.at.end` | Fin : il n'y a pas d'étape suivante. | End: there is no next step. |
| `ctl.reset.done` | Animation remise à zéro. | Animation reset. |
| `ctl.reset.auto` | La situation a changé : l'animation repart de la première étape. | The situation changed: the animation restarts from the first step. |
| `ctl.reduced` | Mouvement réduit : chaque étape s'affiche d'un coup, sans animation. Tous les contrôles restent disponibles. | Reduced motion: each step appears at once, without animation. All controls stay available. |

Aucune valeur du catalogue ne contient de chiffre (hors la lettre-chiffre des noms de variables C1, A1…) : « première étape » et non « étape 0 ».

**Figure et légende des états**

| Clé | Français | English |
|-----|----------|---------|
| `fig.legend.title` | Légende de la figure | Figure legend |
| `fig.state.observed` | observé | observed |
| `fig.state.query` | requête : la carte cherchée | query: the card we look for |
| `fig.state.active` | en cours d'élimination | being eliminated |
| `fig.state.eliminated` | éliminé | eliminated |
| `fig.state.idle` | pas encore traité | not processed yet |
| `fig.arc.flow` | Tirets : les nombres circulent dans ce sens, la pointe indique l'arrivée. | Dashes: the numbers flow in this direction, the arrowhead marks the destination. |
| `fig.arc.involved` | Trait plein épais : les deux variables font partie du calcul de l'étape. | Thick solid line: both variables are part of this step's computation. |
| `fig.node.aria` | {v} : {state} | {v}: {state} |
| `ve.figure.alt` | Réseau bayésien animé, étape {k} sur {n} : {title}. | Animated Bayesian network, step {k} of {n}: {title}. |
| `val.aucun` (valeur « aucun » du domaine de A3) | aucun | none |

**Facteurs : étagère, bulle, table**

| Clé | Français | English |
|-----|----------|---------|
| `fac.shelf.title` | Facteurs à cette étape | Factors at this step |
| `fac.shelf.hint` | Cliquez sur un facteur pour voir sa table. | Click a factor to see its table. |
| `fac.shelf.none` | Aucun facteur n'existe encore à cette étape. | No factor exists yet at this step. |
| `fac.chip.aria` | {name}, sur {scope}, {size} cases, {kind} | {name}, over {scope}, {size} cells, {kind} |
| `fac.kind.cpd` | CPD | CPD |
| `fac.kind.raw` | non normalisé | unnormalized |
| `fac.kind.dist` | loi de probabilité (somme 1) | probability distribution (sums to 1) |
| `fac.kind.cpd.note` | Chaque tranche de cette table, à valeurs des parents fixées, somme à 1. | Each slice of this table, for fixed parent values, sums to 1. |
| `fac.kind.raw.note` | Cette table n'est pas une loi de probabilité : ses cases ne somment pas à 1, ce sont des masses brutes. | This table is not a probability distribution: its cells do not sum to 1, they are raw masses. |
| `fac.kind.dist.note` | Les cases somment à 1 : c'est une loi de probabilité. | The cells sum to 1: this is a probability distribution. |
| `fac.bubble.title` | Facteur {name} | Factor {name} |
| `fac.bubble.scope` | Variables : {scope} | Variables: {scope} |
| `fac.bubble.size` | Taille : {formula} = {size} cases | Size: {formula} = {size} cells |
| `fac.size.var` | {v} ({n}) | {v} ({n}) |
| `fac.bubble.value` | Valeur | Value |
| `fac.bubble.mass` | Masse totale | Total mass |
| `fac.bubble.zeros` | {count} cases à 0 masquées | {count} cells at 0 hidden |
| `fac.bubble.showzeros` | Afficher les cases à 0 | Show the cells at 0 |
| `fac.bubble.hidezeros` | Masquer les cases à 0 | Hide the cells at 0 |
| `fac.bubble.constant` | Toutes les cases ont la même valeur : ce facteur n'apporte aucune information sur la requête. | All cells have the same value: this factor brings no information about the query. |
| `fac.bubble.close` | Fermer | Close |
| `fac.bubble.gone` | Ce facteur n'existe plus à cette étape : sa table est fermée. | This factor no longer exists at this step: its table is closed. |
| `fac.table.caption` | Table du facteur {name} | Table of factor {name} |

**Élimination de variables**

| Clé | Français | English |
|-----|----------|---------|
| `ve.title` | Élimination de variables | Variable elimination |
| `ve.intro` | On part des cinq CPD, vues comme des facteurs (des tables de nombres). On fixe l'évidence, puis on élimine une à une les variables ni observées ni demandées : {vars}. Il ne reste que C1, la carte cherchée. | We start from the five CPDs, seen as factors (tables of numbers). We fix the evidence, then eliminate one by one the variables that are neither observed nor asked for: {vars}. Only C1, the card we look for, remains. |
| `ve.order.title` | Ordre d'élimination | Elimination order |
| `ve.order.group` | Choix de l'ordre | Order choice |
| `ve.order.topo` | Topologique (parents d'abord) | Topological (parents first) |
| `ve.order.inverse` | Inverse (enfants d'abord) | Reverse (children first) |
| `ve.order.libre` | Libre | Free |
| `ve.order.hint` | L'ordre ne change pas le résultat, seulement la taille des facteurs intermédiaires. | The order does not change the result, only the size of the intermediate factors. |
| `ve.order.current` | Ordre actuel : {order} | Current order: {order} |
| `ve.order.up` | Monter {v} dans l'ordre | Move {v} up in the order |
| `ve.order.down` | Descendre {v} dans l'ordre | Move {v} down in the order |
| `ve.order.moved` | {v} est maintenant en position {rank}. | {v} is now at position {rank}. |
| `ve.s.start.t` | Le réseau au départ | The network at the start |
| `ve.s.start.c` | Cinq facteurs, un par variable : chacun est la CPD de sa variable. Aucune variable n'est encore observée. | Five factors, one per variable: each is its variable's CPD. No variable is observed yet. |
| `ve.s.evidence.t` | Fixer l'évidence | Fix the evidence |
| `ve.s.evidence.c` | On fixe C2 = {c2} et A1 = {a1}. Les facteurs qui mentionnent ces variables se restreignent : ils ont moins de cases et ne sont plus des CPD. | We fix C2 = {c2} and A1 = {a1}. The factors that mention these variables are restricted: they have fewer cells and are no longer CPDs. |
| `ve.s.gather.t` | Multiplier (éliminer {v}) | Multiply (eliminate {v}) |
| `ve.s.gather.c` | Éliminer {v}, première partie : on multiplie les {count} facteurs qui contiennent {v}. Le produit {name} porte sur {scope}. | Eliminate {v}, first part: we multiply the {count} factors that contain {v}. The product {name} is over {scope}. |
| `ve.s.gather.one` | Éliminer {v}, première partie : un seul facteur contient {v}, le produit est ce facteur lui-même ({name}, sur {scope}). | Eliminate {v}, first part: a single factor contains {v}, so the product is that factor itself ({name}, over {scope}). |
| `ve.s.sum.t` | Sommer (éliminer {v}) | Sum (eliminate {v}) |
| `ve.s.sum.c` | Éliminer {v}, seconde partie : on somme sur les valeurs de {v}. Le facteur {name} porte sur {scope}, et {v} a disparu. | Eliminate {v}, second part: we sum over the values of {v}. The factor {name} is over {scope}, and {v} is gone. |
| `ve.s.combine.t` | Combiner les facteurs restants | Combine the remaining factors |
| `ve.s.combine.c` | Il ne reste que C1. On multiplie les facteurs restants : on obtient une masse par carte de J1, non normalisée. | Only C1 remains. We multiply the remaining factors: we get one mass per P1 card, unnormalized. |
| `ve.s.normalise.t` | Normaliser | Normalize |
| `ve.s.normalise.c` | On divise chaque masse par leur total Z : c'est le posterior. Il est identique à celui de la table de Bayes du calculateur. | We divide each mass by their total Z: this is the posterior. It is identical to the calculator's Bayes table. |
| `ve.s.impossible.t` | Normalisation refusée | Normalization refused |
| `ve.s.impossible.c` | Le total Z vaut 0 : l'observation est impossible. On ne divise pas, et il n'y a pas de posterior. | The total Z is 0: the observation is impossible. We do not divide, and there is no posterior. |
| `ve.sizes.title` | Taille des facteurs intermédiaires | Size of intermediate factors |
| `ve.sizes.def` | La taille d'un facteur est son nombre de cases : le produit des tailles des domaines de ses variables, cases impossibles comprises. | A factor's size is its number of cells: the product of the sizes of its variables' domains, impossible cells included. |
| `ve.sizes.step` | Élimination | Elimination |
| `ve.sizes.product` | Produit (avant la somme) | Product (before the sum) |
| `ve.sizes.result` | Après la somme | After the sum |
| `ve.sizes.none` | aucun | none |
| `ve.sizes.cells` | {size} cases | {size} cells |
| `ve.sizes.bar.note` | La longueur d'une barre est proportionnelle au nombre de cases. | A bar's length is proportional to the number of cells. |
| `ve.sizes.compare` | Comparaison des ordres | Order comparison |
| `ve.sizes.max` | Plus grand facteur | Largest factor |
| `ve.sizes.total` | Total des cases des tables créées | Total cells of the tables created |
| `ve.sizes.best` | plus économe | most economical |
| `ve.sizes.tie` | tailles égales | equal sizes |
| `ve.sizes.current` | ordre choisi | chosen order |

**Arbre de cliques**

| Clé | Français | English |
|-----|----------|---------|
| `ct.title` | Arbre de cliques | Clique tree |
| `ct.intro` | Autre méthode exacte : on regroupe les variables en deux cliques qui partagent un séparateur, et les cliques s'envoient des messages. Un message est une table qui résume ce qu'une clique sait de l'autre : ce n'est pas une loi de probabilité. | Another exact method: we group the variables into two cliques that share a separator, and the cliques send each other messages. A message is a table that sums up what one clique knows about the other: it is not a probability distribution. |
| `ct.clique` | Clique {k} | Clique {k} |
| `ct.separator` | Séparateur | Separator |
| `ct.figure.alt` | Arbre de cliques animé, étape {k} sur {n} : {title}. | Animated clique tree, step {k} of {n}: {title}. |
| `ct.msg.aria` | Message de la clique {from} vers la clique {to}, non normalisé | Message from clique {from} to clique {to}, unnormalized |
| `ct.s.start.t` | Les cliques au départ | The cliques at the start |
| `ct.s.start.c` | Chaque CPD est rangée dans une clique qui contient toutes ses variables. L'évidence fixe C2 = {c2} et A1 = {a1} : les cases incompatibles passent à 0, la taille des cliques ne change pas. | Each CPD is placed in a clique that contains all its variables. The evidence fixes C2 = {c2} and A1 = {a1}: incompatible cells become 0, the cliques keep their size. |
| `ct.s.send.t` | Message de la clique {from} vers la clique {to} | Message from clique {from} to clique {to} |
| `ct.s.send.c` | La clique {from} envoie un message à la clique {to} : elle somme sur {drop}, qui n'est pas dans le séparateur. Ce message est non normalisé. | Clique {from} sends a message to clique {to}: it sums over {drop}, which is not in the separator. This message is unnormalized. |
| `ct.s.absorb.t` | La clique {to} absorbe le message | Clique {to} absorbs the message |
| `ct.s.absorb.c` | La clique {to} multiplie sa table par le message reçu. | Clique {to} multiplies its table by the message it received. |
| `ct.s.calibrated` | Les deux cliques sont maintenant cohérentes : sur le séparateur, elles donnent exactement la même table. | The two cliques are now consistent: over the separator, they give exactly the same table. |
| `ct.s.read.t` | Lire C1 | Read C1 |
| `ct.s.read.c` | Dans une clique, on somme toutes les variables sauf C1 : on obtient une masse par carte de J1, non normalisée. | In one clique we sum all variables except C1: we get one mass per P1 card, unnormalized. |
| `ct.s.normalise.t` | Normaliser | Normalize |
| `ct.s.normalise.c` | On divise par le total Z : c'est le même posterior que par l'élimination. | We divide by the total Z: this is the same posterior as with elimination. |
| `ct.s.impossible.c` | Le total Z vaut 0 : l'observation est impossible, on ne divise pas. | The total Z is 0: the observation is impossible, we do not divide. |
| `ct.size.note` | Taille des tables : cliques {clique}, séparateur {sep}. | Table sizes: cliques {clique}, separator {sep}. |

**Concordance**

| Clé | Français | English |
|-----|----------|---------|
| `cc.title` | Trois méthodes, une seule réponse | Three methods, one answer |
| `cc.lead` | L'élimination de variables, l'arbre de cliques et l'énumération de la loi jointe sont trois chemins exacts vers le même posterior. La page les compare case par case, en fractions exactes. | Variable elimination, the clique tree and enumeration of the joint law are three exact paths to the same posterior. The page compares them cell by cell, in exact fractions. |
| `cc.method.ve` | Élimination de variables | Variable elimination |
| `cc.method.ct` | Arbre de cliques | Clique tree |
| `cc.method.enum` | Énumération | Enumeration |
| `cc.enum.desc` | Énumération : on écrit toute la loi jointe, on garde les cases compatibles avec l'évidence, on somme, puis on divise. | Enumeration: we write the whole joint law, keep the cells compatible with the evidence, sum, then divide. |
| `cc.maxsize` | Plus grande table : {size} cases | Largest table: {size} cells |
| `cc.row.z` | Z = P(C2 = {c2}, A1 = {a1}) | Z = P(C2 = {c2}, A1 = {a1}) |
| `cc.row.card` | P(C1 = {card} \| évidence) | P(C1 = {card} \| evidence) |
| `cc.col.equal` | Égales ? | Equal? |
| `cc.equal.yes` | identiques | identical |
| `cc.equal.no` | différentes | different |
| `cc.verdict.yes` | Les trois méthodes donnent exactement la même fraction pour chaque ligne. | The three methods give exactly the same fraction for every row. |
| `cc.verdict.no` | Écart détecté : les méthodes ne concordent pas. C'est un bogue du simulateur, pas une propriété du jeu. | Discrepancy detected: the methods do not agree. This is a simulator bug, not a property of the game. |
| `cc.bayes.check` | Posterior de {card} dans la table de Bayes du calculateur : | Posterior of {card} in the calculator's Bayes table: |
| `cc.z.note` | Ici Z est la probabilité de l'évidence, P(C2, A1). Dans la table de Bayes du calculateur, le total est P(A1 \| C2) : il diffère d'un facteur constant, ce qui ne change pas le posterior. | Here Z is the probability of the evidence, P(C2, A1). In the calculator's Bayes table the total is P(A1 \| C2): it differs by a constant factor, which does not change the posterior. |
| `cc.impossible.body` | Les trois méthodes trouvent Z = 0 : aucune ne divise, aucune ne propose de posterior. Choisissez une autre action observée ou un autre profil dans le calculateur. | The three methods find Z = 0: none divides, none offers a posterior. Choose another observed action or another profile in the calculator. |

**Loi jointe C1 × C2 et fréquences naturelles**

| Clé | Français | English |
|-----|----------|---------|
| `jt.title` | Loi jointe des cartes (C1 × C2) | Joint law of the cards (C1 × C2) |
| `jt.lead` | Chaque case est la probabilité que J1 ait la carte de la ligne et J2 celle de la colonne. L'évidence écarte des cases ; ce qui reste, renormalisé, est le posterior. | Each cell is the probability that P1 holds the row's card and P2 the column's. The evidence rules out cells; what remains, renormalized, is the posterior. |
| `jt.stage.group` | Évidence prise en compte | Evidence taken into account |
| `jt.stage.none` | Aucune | None |
| `jt.stage.a1` | Action de J1 | P1's action |
| `jt.stage.all` | Action de J1 et carte de J2 | P1's action and P2's card |
| `jt.caption.none` | Loi jointe P(C1, C2), avant toute observation | Joint law P(C1, C2), before any observation |
| `jt.caption.a1` | P(C1, C2 \| A1 = {a1}), après l'action de J1 | P(C1, C2 \| A1 = {a1}), after P1's action |
| `jt.caption.all` | P(C1, C2 \| A1 = {a1}, C2 = {c2}), après l'action de J1 et la carte de J2 | P(C1, C2 \| A1 = {a1}, C2 = {c2}), after P1's action and P2's card |
| `jt.row` | J1 a | P1 has |
| `jt.col` | J2 a | P2 has |
| `jt.total` | Total | Total |
| `jt.cell.same` | impossible : les deux joueurs ne peuvent pas avoir la même carte | impossible: the two players cannot hold the same card |
| `jt.cell.same.short` | même carte | same card |
| `jt.cell.out` | écartée par l'évidence | ruled out by the evidence |
| `jt.cell.out.short` | écartée | ruled out |
| `jt.link` | Dans la colonne de J2, le total de chaque ligne est le posterior de la carte de J1 : | In P2's column, each row's total is the posterior of P1's card: |
| `fq.title` | En fréquences naturelles : sur {n} donnes | In natural frequencies: out of {n} deals |
| `fq.lead` | Imaginez {n} donnes. On compte combien tombent dans chaque cas ; les proportions sont les probabilités. | Imagine {n} deals. We count how many fall into each case; the proportions are the probabilities. |
| `fq.c2` | donnes où J2 reçoit {card} | deals where P2 gets {card} |
| `fq.c1` | donnes où J1 reçoit {card} | deals where P1 gets {card} |
| `fq.a1` | donnes où J1 joue « {action} » | deals where P1 plays “{action}” |
| `fq.approx.note` | ≈ : effectif arrondi à l'entier. Cliquez sur un effectif arrondi pour voir sa fraction exacte. | ≈: count rounded to a whole number. Click a rounded count to see its exact fraction. |
| `fq.count.show` | Voir la valeur exacte : {label} | Show the exact value: {label} |
| `fq.count.hide` | Revenir à l'effectif arrondi : {label} | Back to the rounded count: {label} |
| `fq.conclusion` | Parmi les donnes où J2 a {c2} et où J1 a joué « {a1} », la part où J1 a {card} est : | Among the deals where P2 has {c2} and P1 played “{a1}”, the share where P1 has {card} is: |
| `fq.exact` | Cette proportion est calculée de façon exacte, pas à partir des effectifs arrondis. | This proportion is computed exactly, not from the rounded counts. |
| `fq.same` | C'est exactement le posterior du calculateur. | This is exactly the calculator's posterior. |
| `fq.impossible` | Aucune donne ne correspond à ces observations : il n'y a pas de proportion à calculer. Choisissez une autre action observée ou un autre profil dans le calculateur. | No deal matches these observations: there is no proportion to compute. Choose another observed action or another profile in the calculator. |

**Point de vue extérieur**

| Clé | Français | English |
|-----|----------|---------|
| `out.title` | Point de vue extérieur | Outside view |
| `out.lead` | Un observateur voit les coups des deux joueurs, mais aucune carte. Il se demande si J2 va gagner. Il lui faut les deux stratégies : celle de J1 (le profil du calculateur) et celle de J2 (ci-dessous). | An observer sees both players' moves, but no card. They wonder whether P2 will win. They need both strategies: P1's (the calculator's profile) and P2's (below). |
| `out.note.c2` | La carte de J2 choisie dans le calculateur n'est pas utilisée ici : l'observateur ne la voit pas. | The P2 card chosen in the calculator is not used here: the observer does not see it. |
| `out.moves.title` | Coups observés | Observed moves |
| `out.a1` | Action de J1 : « {action} » (reprise du calculateur) | P1's action: “{action}” (taken from the calculator) |
| `out.a2.group` | Action observée de J2 | P2's observed action |
| `out.a3.group` | Réponse observée de J1 | P1's observed response |
| `out.a3.none` | pas encore jouée | not played yet |
| `out.p2.title` | Stratégie de J2 | P2's strategy |
| `out.p2.lead` | Nash par défaut. Réglez chaque probabilité au douzième. | Nash by default. Set each probability in twelfths. |
| `out.p2.group` | Les six probabilités de J2 | P2's six probabilities |
| `out.p2.call` | J2 suit avec {name} (après une mise de J1) | P2 calls with {name} (after a P1 bet) |
| `out.p2.bet` | J2 mise avec {name} (après un check de J1) | P2 bets with {name} (after a P1 check) |
| `out.p2.nash` | Remettre Nash | Reset to Nash |
| `out.p2.isnash` | Stratégie de Nash | Nash strategy |
| `out.result.title` | Probabilité que J2 gagne | Probability that P2 wins |
| `out.result.given` | sachant les coups observés | given the observed moves |
| `out.table.caption` | Cas de cartes compatibles avec les coups observés ; la CPD de J2 est la colonne P(A2 \| C2, A1) | Card cases compatible with the observed moves; P2's CPD is the P(A2 \| C2, A1) column |
| `out.col.cards` | Cartes (J1, J2) | Cards (P1, P2) |
| `out.col.mass` | Masse | Mass |
| `out.col.winner` | Qui gagne ? | Who wins? |
| `out.col.p2cpd` | CPD de J2 | P2's CPD |
| `out.win.j2` | J2 gagne | P2 wins |
| `out.win.j1` | J1 gagne | P1 wins |
| `out.sum.j2` | Masse où J2 gagne | Mass where P2 wins |
| `out.sum.total` | Masse totale Z | Total mass Z |
| `out.sum.ratio` | Probabilité que J2 gagne = masse où J2 gagne ÷ Z | Probability that P2 wins = mass where P2 wins ÷ Z |
| `out.fold.note` | J2 s'est couché : il ne peut plus gagner. | P2 folded: they can no longer win. |
| `out.impossible` | Avec ces deux stratégies, la séquence observée ne peut pas se produire : la masse totale vaut 0, il n'y a donc pas de probabilité à calculer. Changez un coup observé, une probabilité de J2 ou le profil de J1. | With these two strategies, the observed sequence cannot happen: the total mass is 0, so there is no probability to compute. Change an observed move, a P2 probability or P1's profile. |

Notes de copie :
- Les libellés d'action et de carte sont toujours pris dans `action.*` et `card.*` ; les noms de variables (C1, C2, A1, A2, A3) sont identiques dans les deux langues **[phase 1]**.
- `{scope}` est la liste des variables séparées par une virgule et une espace (« C1, A2, A3 ») ; `{formula}` est construite par le code à partir des tailles de domaines de la trace (`fac.size.var` jointes par « × »), jamais écrite dans un dictionnaire.
- Le mot « indifférent » n'apparaît pas dans ce module.

---

## Composants et interactions

### Page et ordre de lecture **[contexte]**

Ordre vertical : bandeau fixe → `<h1>` → navigation globale → `#regles` → `#main-jouable` → `#reseau` → `#calculateur` → **`#inference`** (nouveau). La navigation globale gagne un cinquième lien `nav.inference`.

`<section id="inference" aria-labelledby>` : `<h2>` `inf.title`, `inf.lead`, **navigation interne** (`<nav aria-label=inf.nav.aria>`, six liens ancres 44 px de haut qui passent à la ligne, jamais de défilement horizontal), `SituationRecap`, puis six sous-sections `<section id>` chacune avec un `<h3>` : `#inf-elimination`, `#inf-cliques`, `#inf-concordance`, `#inf-joint`, `#inf-frequences`, `#inf-exterieur`. Sous-sections séparées par un filet de 1 px `--border` et 32 px (< 640 px) ou 48 px (≥ 640 px).

Ordre pédagogique : l'élimination d'abord (le calcul), les cliques (la deuxième route), la concordance (la preuve), puis la loi jointe et les fréquences (la même réponse vue autrement), enfin le point de vue extérieur (changer de question) **[choix Claude]**.

**Point focal par sous-section** : élimination et cliques, la légende de l'étape courante et la figure ; concordance, la ligne du verdict (« identiques ») ; loi jointe, la ligne de total de la colonne de J2 ; fréquences, la phrase de conclusion avec sa fraction exacte ; point de vue extérieur, la probabilité que J2 gagne (Display 28/600).

**Situation partagée** **[contexte]** : le module lit le store de scénario (carte de J2, action de J1, profil et curseurs de J1) et ne les modifie jamais. `SituationRecap` (fond `--panel`, rayon 8 px, padding 16 px) affiche `inf.recap.text`, `inf.recap.query` et un lien `inf.recap.change` vers `#calculateur`. Toute modification de la situation (dans le calculateur) remet les deux animations à l'étape 0 en pause et annonce `ctl.reset.auto` **[choix Claude]**. Le module n'y duplique pas les commandes de carte et de profil : doublons de `data-testid` évités, une seule source de saisie.

**Le même réseau partout** **[choix Claude]** : élimination, cliques, énumération, loi jointe, fréquences et point de vue extérieur sont tous dérivés de `kuhnNetwork(RationalField, currentP1(), currentP2())` (WEB-04). `currentP2()` vaut Nash par défaut. Le calculateur de phase 1 garde `NASH_P2` : il ne lit jamais la CPD de J2, son posterior est donc identique.

### Contrat de la trace (ce que l'interface lit) **[plan]**

Indicatif : le plan du moteur peut renommer les champs, mais l'interface ne lit **rien d'autre**, et ne recalcule rien.

- `Trace` = `{ steps: Step[], factors: Record<id, TraceFactor>, order?: string[], eliminable: string[], evidence: Record<variable, value>, query: variable }` ; la trace des cliques porte en plus `cliques: { id, vars: variable[] }[]` et `separator: variable[]` (02-RESEARCH.md, correction C3) : `frameAt` et `cliqueFrameAt` en tirent les noms et l'évidence au lieu de les écrire en dur.
- `TraceFactor` = `{ id, name, kind: 'cpd' | 'raw' | 'posterior', vars: {name, domain}[], cells: Rational[] (ordre ligne-majeure du moteur), size: number (produit des tailles de domaines), nonZero: number, constant: boolean, total: Rational }`. `constant` est décidé par `Rational.eq` entre cases, jamais sur des décimales.
- `Step` (élimination) = `{ kind: 'start' | 'evidence' | 'gather' | 'sum' | 'combine' | 'normalise' | 'impossible', focus?: variable, involved: id[], created?: id, fillIn?: [variable, variable][], alive: id[] }`.
- `Step` (cliques) = `{ kind: 'start' | 'send' | 'absorb' | 'read' | 'normalise' | 'impossible', from?: clique, to?: clique, drop?: variable, calibrated?: boolean, involved: id[], created?: id, alive: id[] }`.
- Résultats : `posterior` (ou `impossible`), `z`, par méthode ; `agree: boolean` par ligne de concordance, calculé par le moteur avec `Rational.eq`.
- Tailles exigées par ce contrat, **structurelles** (indépendantes des probabilités), pour les tests : produit de l'ordre « A2 puis A3 » = 36 puis 9, résultats 9 puis 3 (max 36) ; ordre « A3 puis A2 » = 36 puis 12, résultats 12 puis 3 (max 36). Le total ne compte que les tables réellement créées (un « produit » n'est pas créé quand un seul facteur contient la variable) : **48 pour « A2 puis A3 », 27 pour « A3 puis A2 »**, donc l'ordre « enfants d'abord » (Inverse) est le plus économe (02-RESEARCH.md, correction C2). `fillIn` est calculé génériquement par le moteur et vaut `[]` dans les deux ordres ; les tests le vérifient ; cliques 72, 72, séparateur 24 ; énumération de la loi jointe : 216. Ces entiers ne sont écrits que dans les tests, jamais dans l'interface.
- Les masses de l'élimination sont des **probabilités conjointes avec l'évidence** (`P(C1, C2 = c2, A1 = a1)`), dont le total Z est `P(C2, A1)`. Ce n'est pas le total de la table de Bayes de phase 1 (`P(A1 | C2)`). C'est pourquoi la concordance compare les **posteriors** à la table de Bayes et le Z seulement entre les trois méthodes (voir `cc.z.note`).

### Couche d'animation : fonction pure de (trace, étape) **[contexte]**

- `web/src/ui/anim/frame.ts` : `frameAt(trace, step) → Frame` et `cliqueFrameAt(trace, step) → CliqueFrame`. Ces fonctions ne lisent ni store, ni horloge, ni `matchMedia`, ni DOM ; elles ne contiennent **aucun littéral numérique hors 0 et 1** et aucune chaîne de nombre (`'1/3'`). Tout nombre vient du champ de la trace. Un test d'analyse statique de `web/src/ui/anim/**` le vérifie (seul `timing.ts` est exclu).
- `Frame` = `{ nodes: Record<variable, 'idle'|'observed'|'query'|'active'|'eliminated'>, arcs: Record<arc, 'idle'|'involved'|'flow'> + direction (`'forward'|'backward'`), caption: { key, params }, title: { key, params }, alive: id[] }`.
- Règle des arcs (**[choix Claude]**, calculée, jamais écrite à la main) :
  1. un arc `parent→enfant` de `PARENTS`, ou un lien créé, est **impliqué** si ses deux extrémités sont dans l'union des portées des facteurs `involved` et du `focus` ;
  2. s'il touche le `focus`, il est **en flux** : vers le `focus` à l'étape `gather`, depuis le `focus` à l'étape `sum`, depuis la variable observée vers la variable restante à l'étape `evidence` ; `forward` si le sens du flux est celui de la flèche du réseau, `backward` sinon ;
  3. sinon il reste « impliqué » (trait plein 3 px, sans animation) ;
  4. un arc qui touche une variable éliminée est au repos (`idle`) mais rendu en `--border` (décoratif, l'information est dans l'état du nœud).
- Lien créé (`fillIn`) : la trace le calcule génériquement (paire de la portée du résultat qui n'était dans aucun facteur vivant avant l'étape), mais il est vide pour cette requête dans les deux ordres, car C1 et A2 sont déjà ensemble dans `f_A3(C1, A2, A3)`. L'interface n'affiche donc aucun lien créé. Ce que l'apprenant voit changer avec l'ordre : la taille des produits et des résultats (36 puis 9 contre 36 puis 12), l'étape où un seul facteur contient la variable (aucun produit créé), et le total des tables créées (48 contre 27).
- La **minuterie** (état de lecture, vitesse) vit dans `web/src/state/player.svelte.ts`, pas dans la couche d'animation. `createPlayer(totalSteps)` expose `{ step, playing, speed, next(), prev(), reset(), toggle(), goto(k) }`. Deux instances (élimination, cliques). Les lecteurs vivent dans un module de store, comme `scenario` : la bascule de langue ne remonte donc jamais les composants et **conserve** étape, vitesse et lecture en cours (WEB-02).

### Composants réutilisés (existants) 

Sous-ensemble non exhaustif : seuls les composants et modules réutilisés par la phase 2 sont listés.

Enumerated by `ls web/src/ui/*.svelte | wc -l` — 10 components — svelte@5.60.2 — 2026-12-08.

| Composant | Réutilisation |
|-----------|---------------|
| `Frac.svelte` | **seul** composant qui rend un nombre du moteur ; inchangé |
| `format.ts` | décimales localisées, drapeau ≈ ; inchangé. Gagne `formatCount(n, lang)` pour `{n}` |
| `NetworkFigure.svelte` | scindé : le SVG devient `NetworkGraph.svelte` (voir ci-dessous), le texte θ/φ et le tableau restent dans `NetworkFigure` |
| `BayesTable.svelte` | modèle de mise en page des facteurs (sous-ligne de notation, ligne de total, bloc `impossible`) ; son bloc `impossible` est extrait en `ImpossibleBlock.svelte` pour être partagé **[plan]** |
| `ProfilePicker.svelte` | modèle de grille 2 colonnes des curseurs au douzième, repris pour les curseurs de J2 |
| `App.svelte` | pastille radio en segment (`.segment`), modèle des pastilles de l'ordre, de la vitesse et du niveau d'évidence |

### Nouveaux composants

**`NetworkGraph`** (extrait de `NetworkFigure`, **[contexte]** « s'anime sur la figure du réseau existante »)
- Props : `frame?: Frame`, `prefix: 'net' | 've'` (défaut `'net'`), `motion: 'full' | 'reduced'`. **Sans `frame`, le rendu de la figure est identique octet pour octet à celui de la phase 1 (la légende sous la figure, `net.soon` → `net.more`, est exclue)** (positions, `data-edge`, `data-testid="node-*"` et `network-figure`, marqueur `net-arrow`) : les tests de phase 1 ne changent pas.
- Avec `prefix="ve"` : `data-testid="ve-node-{v}"`, `data-edge="{parent}-{enfant}"` conservé, marqueurs `ve-arrow` et `ve-arrow-flow` (ids uniques dans le document), `data-testid="ve-figure"`. **Raison** : les deux figures cohabitent dans la page ; des ids de marqueur dupliqués ou des `data-testid` en double casseraient les e2e en mode strict.
- Avec `frame`, `role="img"` et `aria-labelledby` = légende d'étape (`ve.figure.alt` en repli) ; le détail est dans la légende, la figure est une illustration. Chaque nœud porte un `<title>` `fig.node.aria` (« A3 : éliminé »).
- États des nœuds (rectangles 128 × 48 conservés ; l'état écrase la ligne d'étape 14/400, le nom 16/600 reste) : 
  - `idle` : comme en phase 1 (C1 reste en pointillé 6 4 : variable cachée) ;
  - `observed` : bordure 3 px pleine, icône œil à gauche du nom, ligne d'état « = {valeur} » (nom de carte ou d'action traduit) ;
  - `query` : icône point d'interrogation cerclé, ligne d'état `fig.state.query` ;
  - `active` : bordure 3 px `--accent`, fond `--accent-soft`, icône Σ, ligne d'état `fig.state.active` ;
  - `eliminated` : fond `--panel`, texte `--text-muted`, icône Σ, ligne d'état `fig.state.eliminated`.
- Arcs : au repos comme en phase 1 (`--border-strong` 2 px, marqueur flèche) ; `involved` trait plein 3 px `--accent` ; `flow` trait 3 px `--accent`, `stroke-dasharray: 8 6`, marqueur `ve-arrow-flow` à l'**arrivée du flux** (le chemin est tracé dans le sens du flux : pour un flux `backward`, `arcPath(enfant, parent)`), animation `stroke-dashoffset` de durée `--motion-flow`. Le chemin de contournement de C1 → A3 est conservé.
- Liens créés : courbe pointillée ronde (`stroke-dasharray: 1 6`, `stroke-linecap: round`) `--text-muted` 2 px, avec une puce `<rect>` + texte 14/400 du nom du facteur (`τ_1`) ; **ne traverse aucune boîte de nœud** et ne se termine pas à moins de 8 px d'une pointe de flèche existante ; l'absence de chevauchement est testée par boîtes englobantes (positions = mise en page, comme en phase 1).
- **Aucun nombre dans le SVG** : seuls des noms de variables, de facteurs et des mots traduits y figurent. Les nombres sont dans les tables (HTML + `Frac`).
- Légende HTML sous la figure (`fig.legend.title`, `<ul>` 14/400, pictogrammes identiques à ceux du SVG) : les cinq états de nœud, plus les trois types de trait. Seuls les états présents dans le `frame` courant sont listés **[choix Claude]**, pour garder la légende courte à 390 px.

**`PlayerControls`** (WEB-06)
- Conteneur `role="group"` nommé par `ctl.group`, `data-testid="{ve|ct}-controls"`, attributs `data-step`, `data-playing`, `data-speed`, `data-motion` (pour les tests).
- Ligne 1 : quatre boutons dans l'ordre **Remise à zéro** (icône flèche circulaire), **Précédent**, **Lecture/Pause/Rejouer** (bouton primaire, icône + mot), **Suivant** ; 44 × 44 px minimum (le bouton primaire 44 px de haut, largeur au contenu), écart 8 px ; `data-testid` : `ve-reset`, `ve-prev`, `ve-play`, `ve-next` (préfixe `ct-` pour les cliques).
- Ligne 2 : `fieldset` + `legend` (`ctl.speed`, masquée visuellement) de trois pastilles radio `ve-speed-slow|normal|fast` (segments de 44 px comme `.segment`), défaut « Normale » ; puis le **curseur d'étape** `ve-scrub` (`<input type="range" min="0" max={dernière} step="1">`, `aria-label` = `ctl.scrub`, `aria-valuetext` = `ctl.step.text`) accompagné du texte visible `ctl.step` (14/400).
- Précédent et Suivant utilisent `aria-disabled="true"` aux bornes, **sans** attribut `disabled`, pour ne pas faire perdre le focus ; ils restent focalisables, sont rendus atténués (fond `--panel`, bordure pointillée) et un appui annonce `ctl.at.start` ou `ctl.at.end` dans la zone de statut. **[choix Claude]**
- Zone de statut `role="status"` (`ve-status`, visuellement masquée) : annonce « Lecture en cours », « En pause », la fin, la remise à zéro et `ctl.reset.auto`.
- **Comportement** :
  - Aucune lecture automatique à l'ouverture : l'animation attend à l'étape 0 **[choix Claude]**.
  - Lecture : avance d'une étape par tick ; s'arrête d'elle-même à la dernière étape ; le bouton primaire devient « Rejouer ». Un appui sur « Rejouer » revient à l'étape 0 puis lit.
  - Toute action manuelle (précédent, suivant, curseur, remise à zéro) met la lecture en pause.
  - Changer l'ordre, la situation (carte, action, profil, curseurs de J1) ou la stratégie de J2 : étape 0, pause, `ctl.reset.auto`.
  - Bascule de langue : rien ne change (étape, vitesse, lecture conservées).
- **Vitesse** : trois niveaux nommés ; les délais (lente, normale, rapide) sont des constantes de `web/src/ui/anim/timing.ts` (seul fichier de la couche d'animation autorisé à contenir des nombres), jamais affichés.
- Pas de raccourci clavier global (ils entreraient en conflit avec les lecteurs d'écran) : tous les contrôles sont des éléments natifs atteignables à la tabulation, flèches pour le curseur d'étape et les pastilles radio, Début/Fin pour le curseur.

**`StepCaption`** (légende d'étape, point focal)
- Bloc sous les contrôles : titre court de l'étape (16/600, ex. `ve.s.sum.t`) puis phrase (16/400, ex. `ve.s.sum.c`), préfixés par `ctl.step` (14/400). `data-testid="{ve|ct}-caption"`.
- `aria-live` **dynamique** : `polite` quand la lecture est en pause (l'apprenant avance à la main), `off` pendant la lecture automatique, pour ne pas lire une fraction à chaque tick. La zone de statut annonce seulement lecture/pause/fin.
- La phrase ne cite **aucune fraction** : elle nomme les variables et les facteurs, donne des tailles entières (issues de la trace) ; les fractions sont dans les tables.

**`FactorShelf`, `FactorBubble`, `FactorTable`** (INF-04, INF-06)
- **Étagère** (`<ul>` dans un `<section>` titré `fac.shelf.title`, `data-testid="{ve|ct}-shelf"`) : une **puce-bouton** par facteur vivant à l'étape (`alive`), 44 px de haut, rayon 24 px, texte = nom du facteur (indices en `<sub>`) puis le badge de type (« CPD », « non normalisé ») en 14/600. Puce d'un facteur créé ou consommé à l'étape courante : bordure 2 px `--accent` + libellé de rôle (« créé », « utilisé ») ; **jamais la couleur seule** (le libellé est du texte). `aria-expanded`, `aria-controls` = id de la bulle, `aria-label` = `fac.chip.aria`. `data-testid="factor-chip-{id}"`.
- Survol ou focus d'une puce : met en évidence dans la figure les variables de sa portée (contour 2 px `--accent`) ; décoration seulement, l'information complète est dans la bulle et la puce.
- Les facteurs d'une même étape apparaissent avec une transition d'apparition de `--motion-step` (opacité et décalage de 8 px, CSS uniquement ; absente en mouvement réduit).
- **Bulle** (`FactorBubble`, `data-testid="factor-bubble"`) : bloc **dans le flux**, placé juste sous l'étagère, jamais flottant (un popover ancré n'est pas fiable à 390 px). Une seule bulle ouverte par animation. Fond `--surface`, bordure 2 px (pleine pour `cpd` et `posterior`, **tiretée pour `raw`**), rayon 8 px, padding 16 px, un petit cran triangulaire en haut pointant vers la puce active. Contenu : titre `fac.bubble.title` (16/600) + bouton `fac.bubble.close` ; badge de type et sa note (`fac.kind.*.note`) ; `fac.bubble.scope` ; `fac.bubble.size` ; la `FactorTable` ; pour `raw` la ligne `fac.bubble.mass` (`<Frac>` du `total`) ; pour `posterior` la ligne de total qui vaut 1 (calculée) ; si `constant`, la phrase `fac.bubble.constant`.
- **Fermeture** : bouton « Fermer », touche Échap (focus dans la bulle ou sur une puce), nouvelle activation de la puce. Le focus revient sur la puce. Si le facteur n'existe plus à la nouvelle étape, la bulle se ferme et `fac.bubble.gone` est annoncé dans la zone de statut ; sinon elle **reste ouverte** pendant le défilement des étapes.
- **FactorTable** : `<table>` avec `<caption>` `fac.table.caption`. Une colonne par variable de la portée (en-tête 14/600 = nom de variable ; cellules = valeur traduite : nom court de carte `card.X.short`, action `action.*`, ou `val.aucun`), puis la colonne `fac.bubble.value` (`<Frac>` centré, 16/400). **Par défaut, seules les cases non nulles sont listées** ; sous la table `fac.bubble.zeros` (compte issu de la trace `size − nonZero`) et le bouton `fac.bubble.showzeros` (`aria-expanded`) pour tout afficher ; le nombre total de cases reste toujours visible par `fac.bubble.size`. Hauteur max 320 px, défilement vertical interne, en-tête collant, dans un conteneur `role="region" tabindex="0" aria-labelledby` (légende). Séparateurs 1 px `--border`, cellules 8 px. Une table `raw` est entourée du trait tireté 2 px et posée sur `--panel`.
- Même composant pour les facteurs de l'élimination, les potentiels et les messages de l'arbre de cliques, et le posterior.

**`OrderPicker`** (INF-05)
- `fieldset` + `legend` (`ve.order.title`) ; trois pastilles radio `ve-order-topo`, `ve-order-inverse`, `ve-order-libre` (grille 1 colonne < 480 px, 3 colonnes au-delà, 44 px de haut), libellés `ve.order.*` ; sous elles `ve.order.hint` (14/400 `--text-muted`) et `ve.order.current`.
- Ordres nommés **[choix Claude]** : « Topologique » (parents d'abord) et « Inverse » (enfants d'abord) ; leurs séquences viennent du moteur (l'ensemble `eliminable` de la trace, ici A2 et A3). Il n'y a **pas** d'ordres nommés « bon » et « mauvais » : avec deux variables à éliminer la différence est modeste et un jugement écrit à la main serait faux. Le jugement est **calculé** (voir `SizeTable`) et la pastille « plus économe » n'apparaît que si les tailles diffèrent. Si le moteur expose plus de variables à éliminer, l'interface ne change pas.
- **Ordre libre** : une liste ordonnée `<ol>` des variables à éliminer, chaque ligne avec les boutons `ve.order.up` et `ve.order.down` (44 × 44 px, `aria-disabled` aux bornes), et l'annonce `ve.order.moved` dans la zone de statut. Pas de glisser-déposer. L'ordre libre part de la séquence de l'ordre nommé précédemment actif, donc rien ne saute au changement de mode. Toute séquence est une permutation valide : il n'existe pas d'état invalide.

**`SizeTable`** (INF-05)
- Sous `ve.sizes.title`, la définition `ve.sizes.def`. Un tableau par ordre choisi : une ligne par élimination (`ve.sizes.step` : nom de la variable), colonnes `ve.sizes.product`, `ve.sizes.result` ; chaque taille = nombre entier + barre de 8 px de haut (longueur proportionnelle à la taille, normalisée sur le plus grand facteur de tous les ordres affichés, calculée dans le composant à partir d'entiers de la trace) + la formule dans le `title` et en texte masqué (« C1 (3) × A2 (4) × A3 (3) »). Légende `ve.sizes.bar.note`.
- La ligne de l'étape courante est marquée (`aria-current="step"`, fond `--accent-soft`, bordure gauche 3 px `--accent`, texte « en cours » en 14/600) ; les lignes futures restent lisibles (pas d'atténuation de contraste) : l'apprenant voit tout le plan avant de lancer la lecture.
- **Comparaison des ordres** (`ve.sizes.compare`) : une ligne par ordre nommé (et l'ordre libre s'il diffère), colonnes `ve.sizes.max` et `ve.sizes.total`. L'ordre au plus petit couple (maximum, total) porte la pastille `ve.sizes.best` (icône coche + texte, `--success`) ; si les couples sont égaux, le texte `ve.sizes.tie` sans pastille. L'ordre choisi porte `ve.sizes.current`. `data-testid="ve-sizes"`.

**`CliqueFigure`** (INF-06)
- SVG fait main, `viewBox="0 0 360 296"`, pile verticale : boîte de la clique 1 (haut), boîte du séparateur (milieu), boîte de la clique 2 (bas) ; boîtes de clique 328 × 72 px (nom « Clique 1 » 14/600, variables « C1 · C2 · A1 · A2 » 16/600, taille de table en `<tspan>` 14/400 ; texte provenant de la trace) ; boîte du séparateur 112 × 48 px (nom `ct.separator`, variables). Deux **voies de message** verticales de part et d'autre du séparateur, chacune une flèche avec puce `μ_{2→1}` / `μ_{1→2}`. `<title>` = `ct.figure.alt`.
- États des boîtes : `idle` (contour `--border-strong` 2 px), `active` (clique qui envoie ou absorbe : bordure 3 px `--accent`, fond `--accent-soft`, libellé « envoie » / « absorbe »), `calibrated` (après l'étape de cohérence : coche + texte « cohérente »). Flèche de message en flux : tirets 8 6 `--accent` 3 px, pointe à l'arrivée ; au repos : trait plein `--border-strong`. La puce du message reprend la marque **non normalisé** (bordure tiretée 2 px + Σ) **dans le SVG aussi**.
- `data-testid` : `ct-figure`, `ct-clique-1`, `ct-clique-2`, `ct-separator`, `ct-msg-1-2`, `ct-msg-2-1`. Aucun nombre dans le SVG, à l'exception du numéro de clique, qui vient de la trace.
- **Messages non normalisés [contexte]** : un message s'affiche en **fractions brutes**, étiqueté `fac.kind.raw`, avec sa **masse totale** (`fac.bubble.mass`, `<Frac>`) ; **aucune version normalisée n'est placée à côté** ; la table du message est dans la `FactorBubble` (même règle que tout objet `raw`). La note `fac.kind.raw.note` est toujours visible avec elle, pas seulement au survol.
- Même `PlayerControls`, même `StepCaption`, même `FactorShelf` (potentiels et messages), même `FactorBubble`. À l'étape de cohérence, `ct.s.calibrated` s'ajoute à la légende (flag calculé par le moteur) ; la table du séparateur vue depuis chaque clique est consultable dans les puces des deux croyances.
- À partir de 960 px : colonne gauche contrôles + légende + figure, colonne droite étagère + bulle (`minmax(0, 5fr) / minmax(0, 7fr)`, écart 32 px, comme le calculateur) ; en dessous, une colonne dans l'ordre : contrôles, légende, figure, légende de figure, étagère, bulle, note `ct.size.note`.

**`ConcordancePanel`** (INF-07)
- `<table>` avec `<caption>` `cc.lead` en 14/400. Lignes : **Z** (`cc.row.z`), puis une ligne par carte de J1 possible (`cc.row.card`). Colonnes : trois méthodes (`cc.method.ve`, `cc.method.ct`, `cc.method.enum`), chacune avec en sous-ligne `cc.maxsize` (14/400 : 36, 72, 216 cases, issus de la trace), puis la colonne **« = »** (`cc.col.equal`). Chaque nombre est un `<Frac>`.
- Cellule de la colonne « = » : symbole « = » (16/600) et le mot `cc.equal.yes` avec icône coche, sur `--success-soft`, `--success` pour le texte ; en cas d'écart : « ≠ » + `cc.equal.no` avec icône signe différent, sur `--warning-soft`, et le bloc d'écart `cc.verdict.no` (`role="alert"`). `data-equal="true|false"`, valeur **calculée par le moteur** (`Rational.eq`), jamais par comparaison de chaînes ou de décimales à l'écran.
- Sous la table : verdict `cc.verdict.yes` (16/600, coche) ; la vérification contre le calculateur, une ligne par carte (`cc.bayes.check` + `<Frac>` du posterior de la table de Bayes + `cc.equal.yes`) ; la note `cc.z.note`.
- Cas impossible : les trois méthodes trouvent Z = 0 ; la table montre Z (0) et **aucune ligne de posterior** ; `ImpossibleBlock` avec `cc.impossible.body`.
- 390 px : conteneur `role="region" tabindex="0" overflow-x: auto` ; en-têtes de méthodes sur plusieurs lignes ; en dessous de 480 px, padding des cellules 8 px.
- `data-testid` : `concord`, `concord-row-z`, `concord-row-{carte}`, `concord-equal-{z|carte}`, `concord-verdict`.

**`JointTable`** (INF-08) **[choix Claude]**
- Groupe de trois pastilles radio (`jt.stage.group`, `jt-stage-none|a1|all`), défaut **« Action de J1 et carte de J2 »** (le niveau qui rejoint le calculateur).
- `<table>` 3 × 3 : lignes = carte de J1 (`jt.row`), colonnes = carte de J2 (`jt.col`), dans l'ordre V, D, R ; en-têtes 14/600 avec nom de carte ; marges : colonne et ligne **Total** (`jt.total`, 16/600, fond `--panel`). Chaque case est un `<Frac>` centré.
- **Cases impossibles visibles** **[contexte]** : la diagonale (même carte) affiche « 0 » + icône croix + `jt.cell.same.short` (14/400, `title` = `jt.cell.same`) ; une case écartée par l'évidence affiche « 0 » + icône barrée + `jt.cell.out.short` (`title` = `jt.cell.out`). Deux textes et deux icônes distincts ; jamais deux teintes.
- Légende de table : `jt.caption.*` selon le niveau, avec valeurs traduites. Les trois niveaux sont des lois de probabilité : badge `fac.kind.dist`, ligne de total **calculée** (somme des cases, qui vaut 1).
- Au niveau « Action de J1 et carte de J2 », le total de chaque ligne est le posterior de C1 : `jt.link` suivie, pour chaque carte possible, du `<Frac>` et de `cc.equal.yes` (calculé contre la table de Bayes). La colonne de la carte de J2 est entourée d'un trait 2 px `--border-strong` plus le mot « J2 » dans l'en-tête (pas de teinte).
- Cas impossible : au niveau « Action de J1 » et « Action de J1 et carte de J2 », si P(a1) ou P(c2, a1) vaut 0, la table n'est pas renormalisée : `ImpossibleBlock` + les cases à 0 sans total.
- `data-testid` : `jt-table`, `jt-cell-{c1}-{c2}` (avec `data-value`, `data-kind="same|out|live"`), `jt-total-row-{c1}`, `jt-stage-*`.

**`FrequencyTree`** et **`Freq`** (INF-09) **[contexte]**
- Titre `fq.title` avec `{n}` = `NATURAL_BASE` formaté. Une liste imbriquée `<ul>` (indentation 16 px par niveau, trois niveaux, trait vertical 1 px `--border`) : `n` donnes → `fq.c2` (carte de J2) → deux lignes `fq.c1` (les deux cartes de J1 compatibles, dans l'ordre V, D, R) → `fq.a1` (donnes où J1 joue l'action observée). Chaque ligne = effectif (`Freq`) puis son libellé.
- **`Freq`** : reçoit l'effectif **exact** (`Rational`). Entier : texte simple. Non entier : bouton de 44 px de haut affichant « ≈ 28 » (arrondi à l'entier, drapeau ≈ avant le nombre, `aria-expanded`) ; au clic il s'ouvre en place et montre la **fraction exacte** par `<Frac>` (qui suit la bascule fraction/décimal), `fq.count.hide` revient à l'arrondi. Libellés `fq.count.show` et `fq.count.hide`. L'arrondi est celui du moteur, pas du composant. `data-testid="fq-count-{chemin}"`, `data-value` = chaîne exacte.
- `fq.approx.note` est toujours visible sous l'arbre (14/400).
- **Conclusion** (point focal) : `fq.conclusion` pour chaque carte de J1 possible, puis la **proportion exacte** en `<Frac>` fournie par le moteur (le posterior), `fq.exact` et `fq.same` (coche + « identique », calculé contre la table de Bayes). **Aucune proportion n'est jamais recalculée à partir des effectifs arrondis affichés.**
- Cas impossible : l'arbre s'arrête à l'effectif nul, puis `fq.impossible` dans `ImpossibleBlock` ; pas de proportion.

**`OutsideView`** (INF-03) **[choix Claude pour les commandes de coups]**
- `<h4>` `out.moves.title` : `out.a1` (texte, repris du calculateur) ; `fieldset` `out.a2.group` : deux jetons d'action (boutons à bascule 44 px, `aria-pressed`, `out-a2-{action}`) pour les coups légaux de J2 après l'action de J1 (`legalA2`), le premier légal sélectionné par défaut (c'est le seul cas de sélection par défaut du module : l'observateur a besoin d'un coup pour calculer) ; si l'action de J1 est « check » et celle de J2 « mise », un second `fieldset` `out.a3.group` avec trois jetons exclusifs `out-a3-none` (`out.a3.none`, défaut), `out-a3-suit`, `out-a3-couche`. Changer l'action de J1 dans le calculateur réinitialise A2 à son défaut et A3 à « pas encore jouée ». Sélection = style de phase 1 (bordure 3 px + coche + graisse 600).
- `out.note.c2` en 14/400 `--text-muted`, sous les coups.
- **Stratégie de J2** : `fieldset` `out.p2.group` (`out.p2.title`, `out.p2.lead`), six curseurs entiers `<input type="range" min="0" max="12" step="1">` (même mécanique et même grille 2 colonnes que `ProfilePicker` : colonne gauche « suit après une mise » `out.p2.call`, colonne droite « mise après un check » `out.p2.bet`, une carte par ligne V, D, R, cellule 172 px au plus, valeur `<Frac>` à côté, `aria-valuetext` = texte de la fraction) ; `data-testid` **`p2-call-{carte}` et `p2-bet-{carte}`** (jamais le préfixe `cursor-`). Bouton `out-p2-nash` (`out.p2.nash`, 44 px) qui remet Nash ; quand la stratégie est celle de Nash (comparaison exacte), le texte `out.p2.isnash` s'affiche à la place de l'état actif du bouton (jamais la couleur seule). Une valeur hors grille lève `RangeError` avant toute écriture (comme `assertGridValue`).
- **Résultat** (point focal, avant le détail) : titre `out.result.title`, `out.result.given`, la **probabilité en Display 28/600** (`<Frac>`, `data-testid="out-win"`, `data-value`), dans un bloc `role="status" aria-live="polite"` à fond `--panel`, rayon 8 px, padding 16 px. Si la probabilité vaut 0 parce que J2 s'est couché : `out.fold.note` (ce n'est pas une erreur).
- **Détail** : un `<table>` (région défilante) dont chaque ligne est un couple de cartes compatible avec les coups observés : colonnes `out.col.cards` (« V, D » avec noms de cartes), `P(C1, C2)`, `P(A1 | C1)`, **`P(A2 | C2, A1)` avec la sous-ligne `out.col.p2cpd`** (c'est la CPD de J2 qui entre dans le calcul, visiblement), `P(A3 | C1, A1, A2)` (seulement quand A3 est légale), `out.col.mass` (le produit, badge `fac.kind.raw`), `out.col.winner` (`out.win.j2` ou `out.win.j1` avec icône pleine/vide et la raison : `tree.showdown`, `tree.fold.j1`, ou « J2 se couche »). Une ligne dont la masse vaut 0 **reste affichée** avec « 0 ». Quand A3 est légale et non observée, la ligne se déploie en deux sous-lignes (`ev.branch.suit` / `ev.branch.couche`) comme dans `EvTable`, chacune avec sa masse et son vainqueur.
- **Pied du détail** (masses brutes, badge `fac.kind.raw`, **aucune version normalisée à côté** sauf le résultat) : `out.sum.j2` (`<Frac>`), `out.sum.total` (`<Frac>`), puis `out.sum.ratio` avec le quotient, qui est exactement la valeur de `out-win`.
- Cas impossible : `ImpossibleBlock` + `out.impossible` à la place du résultat et du détail ; les six curseurs et les jetons restent actifs (la sortie est de les changer). Jamais de NaN.
- `data-testid` : `out-win`, `out-table`, `out-row-{c1}-{c2}`, `out-sum-j2`, `out-sum-total`, `out-impossible`.

### Disposition de la figure animée

- **< 960 px**, une colonne : (élimination) `ve.intro`, `OrderPicker`, `PlayerControls`, `StepCaption`, `NetworkGraph` + légende, `FactorShelf`, `FactorBubble`, `SizeTable`.
- **≥ 960 px**, deux colonnes `minmax(0, 5fr) / minmax(0, 7fr)`, écart 32 px : à gauche `OrderPicker`, `PlayerControls`, `StepCaption`, figure, légende ; à droite `FactorShelf`, `FactorBubble`, `SizeTable`. Pas de colonne collante (la barre de contrôle n'est **pas** collante : un second élément fixe sous le bandeau de 60 px réduirait trop l'écran à 390 px).

### Mouvement (WEB-08) **[contexte]** : mouvement réduit

- Détection : `prefersReducedMotion` de `svelte/motion` (Svelte 5.60.2, repli `false` sans `window`), lu dans `web/src/state/motion.svelte.ts` (réactif aux changements en direct), qui pose `data-motion="reduced|full"` sur les conteneurs d'animation. Le CSS réagit à **la fois** à `@media (prefers-reduced-motion: reduce)` (règle globale de `tokens.css`, étendue) et à `[data-motion="reduced"]`.
- Seuls moyens d'animation autorisés : transitions et animations **CSS** et attributs SVG. **Ni `transition:`/`animate:` de Svelte** (ils s'appuient sur l'API Web Animations, que la règle CSS globale `animation: none !important` ne neutralise pas), **ni SMIL, ni `requestAnimationFrame`**. Aucun paquet.
- Mouvement complet : (1) tirets des arcs en flux et des flèches de message animés **seulement pendant la lecture** (`animation-play-state: paused` à l'arrêt, avec les pointes de flèche toujours visibles) ; (2) apparition d'un facteur sur l'étagère en `--motion-step` ; (3) changements de fond et de bordure de 120 ms hérités.
- **Mouvement réduit** : aucun tiret animé (les tirets restent **statiques** avec leur pointe de flèche, qui porte seule la direction), aucune transition, chaque étape s'affiche d'un coup. **Tous les contrôles restent disponibles**, y compris la lecture automatique (un enchaînement d'états discrets sans mouvement) ; `ctl.reduced` est affiché une fois, en 14/400, sous les contrôles.
- Aucune animation en dehors des deux lecteurs : la loi jointe, les fréquences, la concordance et le point de vue extérieur changent d'état instantanément.

### Clavier et lecteurs d'écran (WEB-08)

- Éléments natifs partout (`button`, `input[type=range]`, `input[type=radio]`, `a`, `table`). **Ordre de tabulation = ordre de lecture** **[phase 1]**, aucun `tabindex` positif. Dans une sous-section animée : pastilles de l'ordre → remise à zéro, précédent, lecture, suivant → pastilles de vitesse → curseur d'étape → puces de facteurs → bulle (fermer, afficher les cases à 0, région de la table). Les nœuds du SVG ne sont **pas** focalisables : tout ce qui est interactif est HTML.
- Touches : Espace et Entrée activent les boutons et les puces ; flèches sur les pastilles radio et les curseurs ; Début et Fin sur le curseur d'étape ; **Échap** ferme la bulle de facteur ouverte et rend le focus à sa puce. Aucune trappe de focus, aucune boîte modale.
- Focus visible : anneau 2 px `--accent`, décalage 2 px (exception héritée de la phase 1 : décoration, pas espacement), sur tous les contrôles, y compris les puces, les effectifs cliquables et les boutons d'ordre ; sur `<label>` de pastille via `:has(input:focus-visible)` **[phase 1]**.
- Annonces : `StepCaption` (`polite` en pause, `off` en lecture), zone de statut (lecture, pause, fin, remise à zéro, ordre déplacé, bulle fermée). Chaque `Frac` garde son `aria-label` parlé. Les en-têtes de colonnes ont `scope="col"`, les lignes `scope="row"`, chaque table un `<caption>`.
- Aucune information par la couleur seule (voir « Color »). Cibles de 44 px. Contraste des tracés et des textes vérifié (voir « Color »).

### États d'interaction communs

| État | Rendu |
|------|-------|
| Repos | fond `--surface`, bordure 1 px `--border-strong` |
| Survol | fond `--panel` |
| Focus clavier | anneau 2 px `--accent`, décalage 2 px |
| Sélectionné / coché / actif | bordure 2 px `--accent` + fond `--accent-soft` + graisse 600 (pastilles) ; bordure 3 px + coche (jetons) |
| En cours (étape courante) | voir Color, point 7 : bordure ou trait 3 px `--accent`, libellé texte |
| Aux bornes (précédent au début, suivant à la fin, monter en tête, descendre en queue) | `aria-disabled="true"`, atténué par fond `--panel` et bordure pointillée, annonce au lieu d'un échec silencieux |
| Pressé | pas de rendu spécifique |

---

## UI Considerations

> Couverture d'états des éléments du module. Les textes d'erreur et d'état vide sont dans `## Copywriting Contract` ; ils ne sont pas répétés ici.

Applicable state considerations resolved: 15 covered, 3 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | module Inférence | ✅ covered | Aucun état vide : le scénario est toujours complet, A2 a un défaut légal, A3 un défaut « pas encore jouée » ; sans JavaScript, le `<noscript>` de phase 1 |
| loading | trace, tables, figures | ✅ covered | Aucun chargement : calcul local synchrone en rationnels exacts, rien n'est lu à l'exécution ; ni spinner ni squelette |
| error | élimination, cliques, concordance, fréquences, point de vue extérieur | ✅ covered | Une observation impossible (Z = 0) affiche `ImpossibleBlock` avec le corps propre à la sous-section ; la normalisation est refusée, il n'y a ni division, ni posterior, ni repli uniforme, ni NaN ; les étapes `impossible` remplacent `normalise` |
| error | concordance | ✅ covered | Un écart entre méthodes (jamais attendu) affiche « ≠ », `cc.verdict.no` et un bloc d'alerte : le bogue est rendu visible, jamais masqué |
| populated | table de facteur | ✅ covered | Seules les cases non nulles sont listées par défaut ; le compte des cases à 0 et la taille totale restent visibles ; bouton pour tout afficher |
| zero-one-many | étape de produit | ✅ covered | Un seul facteur dans le produit utilise `ve.s.gather.one` ; plusieurs facteurs utilisent `ve.s.gather.c` avec `{count}` issu de la trace |
| partial | loi jointe | ✅ covered | Les neuf cases sont toujours présentes ; chaque case à 0 dit pourquoi (« même carte » ou « écartée ») par un texte et une icône distincts |
| partial | fréquences naturelles | ✅ covered | Un effectif non entier s'affiche arrondi avec ≈ et reste cliquable pour sa fraction exacte ; la proportion de conclusion n'est jamais calculée sur les arrondis |
| long-text | légendes d'étape, boutons, libellés FR plus longs que EN | ✅ covered | Passage à la ligne, hauteur minimale (jamais fixe) 44 px, pas de troncature ; les phrases ne portent pas de fraction |
| long-text | portée d'un facteur, nom de facteur | ✅ covered | Les puces passent à la ligne ; `{scope}` est une liste qui se replie ; `white-space: nowrap` seulement sur `Frac` |
| interactive-control | précédent, suivant, monter, descendre aux bornes | ✅ covered | `aria-disabled` sans `disabled`, le focus est conservé, annonce `ctl.at.start` / `ctl.at.end` |
| interactive-control | lecture automatique et changement de situation | ✅ covered | Tout changement de situation, d'ordre ou de stratégie de J2 remet l'étape 0 et la pause (`ctl.reset.auto`) ; la bascule de langue ne change rien |
| interactive-control | bulle ouverte quand l'étape change | ✅ covered | La bulle reste ouverte si le facteur existe encore ; sinon elle se ferme et `fac.bubble.gone` est annoncé ; Échap la ferme ; le focus revient à la puce |
| media | mouvement réduit | ✅ covered | `data-motion="reduced"` + media query : aucun tiret animé, aucune transition, étapes d'un coup, contrôles inchangés ; vérifié par `emulateMedia` dans l'e2e en CI |
| media | figures SVG | ✅ covered | `<title>` ou `aria-labelledby`, texte en vrais `<text>` ≥ 14 px à 390 px, aucun nombre dans le SVG, alternative complète par la légende d'étape et les tables |
| overflow | table de facteur, concordance, détail du point de vue extérieur à 390 px | 🧪 backstop | Conteneurs `role="region" tabindex="0" overflow-x: auto` ; `scrollWidth ≤ innerWidth` de la page vérifié par `mobile.spec.ts` ; qualité visuelle par contrôle humain (Chromium ne démarre pas dans ce conteneur) |
| overflow | `NetworkGraph` animé, `CliqueFigure` à 390 px | 🧪 backstop | Non-chevauchement des boîtes et des puces vérifié par boîtes englobantes ; lisibilité des puces de facteurs et de la légende vérifiée à la main |
| interactive-control | barre de contrôle, curseurs de J2, effectifs cliquables à 390 px | 🧪 backstop | Deux lignes, cibles de 44 px, cellules de curseur de 172 px au plus ; ergonomie au doigt par contrôle humain |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | aucun (`Tool: none`) | not applicable |
| third-party | aucun | not applicable : aucun registre, aucun bloc tiers ; aucune dépendance ajoutée (ensemble de neuf paquets verrouillé au plan 01-01, vérifié par `web/scripts/audit-lockfile.mjs`) |

---

## Alignement avec le code existant

Fichiers que les plans de la phase 2 doivent toucher ou créer, et pourquoi.

| Fichier | Changement | Pourquoi |
|---------|------------|----------|
| `web/src/App.svelte` | cinquième lien de navigation `nav.inference` ; `<Inference />` après `<Calculator />` | ancre `#inference` partagée par lien **[contexte]** ; bandeau inchangé |
| `web/src/ui/NetworkFigure.svelte` → `NetworkGraph.svelte` | extraire le SVG ; props `frame`, `prefix`, `motion` ; `net.soon` remplacé par le lien `net.more` vers `#inference` ; ids de marqueurs et `data-testid` préfixés pour l'instance animée | la figure est animée sans changer la figure de phase 1 ; deux figures dans la page |
| `web/src/ui/Freq.svelte` (nouveau) | effectif exact → entier ou « ≈ n » cliquable → fraction par `Frac` | WEB-07 : aucune valeur arrondie présentée comme exacte ; `Frac` reste le seul rendu de nombre du moteur |
| `web/src/ui/BayesTable.svelte` | extraire `ImpossibleBlock.svelte` | un seul bloc « Observation impossible » dans toute la page |
| `web/src/ui/anim/` (nouveau) | `frame.ts`, `notation.ts`, `timing.ts` + test d'analyse statique sans littéral numérique hors 0 et 1 (sauf `timing.ts`) | « fonction pure de (trace, étape) » **[contexte]** |
| `web/src/state/player.svelte.ts`, `motion.svelte.ts`, `inference.svelte.ts` (nouveaux) | lecteurs, mouvement réduit, état local du module (ordre, niveau d'évidence, bulle ouverte, effectifs dépliés) | l'état survit à la bascule de langue ; deux lecteurs indépendants |
| `web/src/state/scenario.svelte.ts` | ajouter la CPD de J2 en curseurs entiers sur 12 (défaut Nash), `a2`, `a3` ; `currentP2()`, `setP2Cursor`, `resetP2Nash`, `setA2`, `setA3` ; remise de `a2`/`a3` à leurs défauts quand `a1` change | stratégie de J2 réglable **[contexte]** ; mêmes garde-fous que `setCursor` |
| `web/src/styles/tokens.css` | ajouter `--motion-step`, `--motion-flow` ; étendre la règle de mouvement réduit à `[data-motion="reduced"]` ; aucune couleur | contrat « Design System » |
| `web/src/i18n/fr.ts`, `en.ts` | ajouter les clés du catalogue ci-dessus, retirer `net.soon` ; parité de clés et de paramètres ; P1/P2 en anglais | WEB-02 ; test de parité existant |
| `web/e2e/*.spec.ts` | les sélecteurs globaux existants (`[data-testid^="bayes-row-"]`, `[data-testid^="ev-"]`, `[data-testid^="cursor-"]`, `[data-testid^="profile-"]`, `[data-testid^="display-"]`, `[data-testid^="c2-"]`, `[data-testid^="a1-"]`, `[data-testid^="hand-"]`, `[data-testid^="node-"]`, `[data-testid^="leaf-"]`, `[data-testid="alpha"]`) **ne doivent croiser aucun `data-testid` du module** | `calculator.spec.ts` et `i18n.spec.ts` comptent ces éléments sur toute la page. Préfixes du module : `inf-`, `ve-`, `ct-`, `factor-`, `concord`, `jt-`, `fq-`, `out-`, `p2-` |
| `web/e2e/` (nouveaux) | `inference.spec.ts` (lecture, pas, vitesse, remise à zéro, ordre, bulle, clavier, mouvement réduit avec `emulateMedia`, FR/EN), extension de `mobile.spec.ts` (`scrollWidth`, section 390 px) | WEB-06, WEB-08 ; l'e2e ne tourne qu'en CI |
| Moteur `web/src/core/` et référence Python | traces d'élimination et de cliques, énumération, loi jointe, fréquences, probabilité que J2 gagne ; fixtures Python étendues (probabilité que J2 gagne, loi jointe) ; `purity.test.ts` couvre les nouveaux modules | décision « Référence » du contexte ; l'interface ne calcule rien |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: FLAG corrigé (libellés verbe + nom)
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: FLAG corrigé (décalage du focus déclaré en exception)
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-08 (gsd-ui-checker : 5 PASS, 2 FLAG corrigés)
