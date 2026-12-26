---
phase: "05"
slug: "agents-comparaison-et-visites-guid-es"
status: approved
reviewed_at: "2026-12-26"
shadcn_initialized: false
preset: none
created: "2026-12-26"
---

# Phase 05 — UI Design Contract

> Contrat visuel et d’interaction de la phase 5 : (1) une nouvelle section `#agents` après `#jouer-j2`, où cinq agents d’apprentissage jouent J2 sur les mêmes donnes et contre le même J1 caché que l’apprenant, avec un panneau « pourquoi cette action », la comparaison du gain cumulé et du regret pseudo-espéré sur la partie de l’apprenant, puis en moyenne sur de nombreux J1 tirés, avec bandes (LIVE-07, LIVE-08, LIVE-09) ; (2) une visite guidée repliable en tête de chacun des trois modules, avec une question « devinez avant de voir » (WEB-09). Généré par gsd-ui-researcher, à vérifier par gsd-ui-checker.
>
> **Ce contrat étend 04-UI-SPEC.md (approuvé le 2026-12-15), qui étend 03, 02 et 01, et ne les redéfinit pas.** Tout ce qui n’est pas dit ici est hérité tel quel : jetons de `web/src/styles/tokens.css` (relus le 2026-12-26, inchangés), échelle d’espacement, quatre tailles et deux graisses, palette, `Frac`, `Flt`, `FltInterval`, `PosteriorNumber`, `PosteriorInterval`, `MethodBadge`, `TruthNumber`, bandeau fixe, cibles de 44 px, anneau de focus, conteneurs de tables défilants, `PlayerControls`, `RevealPanel`, mouvement réduit, règle « couleur jamais seule », grammaire des graphiques, **règle de la marque** (tout nombre dérivé d’un calcul porte sa marque), **règle « aucune action mise en avant »** (D-13 de la phase 4).
>
> Convention de lecture : **[contexte]** = décision verrouillée de 05-CONTEXT.md (D-01 à D-18) ; **[phase 1-4]** = règle héritée ; **[hypothèse]** = choix conservateur fait ici, cohérent avec les phases 1 à 4, sans question posée (voir « Hypothèses ») ; **[recherche]** = valeur ou définition que le spike obligatoire (VOI, regret) fixe ; le contrat dit **comment** elle est montrée, pas **combien** elle vaut ; **[plan]** = point que le plan doit respecter ou mesurer. Les **placeholders nommés** (`AGENT_EPS`, `VOI_HORIZONS`…) sont listés dans « Points ouverts pour la recherche ».
>
> Principe directeur (valeur centrale du projet) : un nombre, une courbe ou une phrase faux ou approximatifs sans le dire seraient pire que rien. La phase 5 ajoute **quatre risques** à ceux de la phase 4 : (1) **fuite de la carte cachée de J1** par ce que voient les agents (un agent qui suit voit la carte de J1 à l’abattage, pas l’apprenant) : D-06 ; (2) **nombres de natures différentes dans un même tableau** (gain entier réalisé, valeur issue d’un posterior, regret calculé sous la vraie CPD, moyenne par tirages, tirage de la règle d’un agent) : chacun a **sa marque** ; (3) **conseil déguisé** : un agent qui « joue » une action avant l’apprenant en serait un ; (4) **question « devinez » dont la bonne réponse serait écrite dans le dictionnaire** : elle est **calculée** par le moteur, jamais écrite. Donc : (a) tout nombre passe par un composant à marque (`PosteriorNumber`, `OracleNumber`, `SimNumber`, `DrawNumber`, `Frac`) ; (b) une donnée masquée est rendue par `MaskedValue`, jamais par un nombre factice ni un tiret ; (c) une valeur absente est `null`, jamais 0 ; (d) chaque graphique illustre une table HTML ; (e) la couleur n’est jamais le seul signal ; (f) tout se fait au clavier ; (g) le mouvement réduit est respecté ; (h) 390 px reste utilisable ; (i) aucune action n’est mise en avant pour l’apprenant ; (j) la carte cachée de J1 n’est jamais déductible de `#agents` avant « Révéler J1 ».

---

## Couverture des exigences

| Exigence | Où le contrat la satisfait |
|----------|----------------------------|
| LIVE-07 cinq agents sur les mêmes donnes et le même J1 | `#agents` : cinq `AgentCard` (D-01 à D-04) ; réglages visibles : ε fixe, horizon VOI réglable (D-11, D-12) ; « Recommencer la partie » remet aussi les agents à zéro (D-02) |
| LIVE-08 panneau « pourquoi cette action » | `AgentCard` : valeurs calculées selon la règle de l’agent, action jouée, phrase (D-05) ; plug-in et bayésien distincts, différence expliquée quand elle change l’action (D-14) ; tirage ε et tirage de Thompson montrés et marqués (D-12) |
| LIVE-09 gain cumulé et regret pseudo-espéré, sur la partie puis en moyenne, avec bandes | `#agents-gain` : `AgentCurve` (gain, regret), `AgentTable` ; `#agents-moyenne` : cinq `AverageBand` + `AverageTable`, deux bandes distinguées (D-07 à D-10) |
| WEB-09 visite guidée de chaque module, « devinez avant de voir », puis bac à sable | `GuidedTour` en tête de `#calculateur`, `#estimation`, `#apprentissage` ; `GuessQuestion` à choix multiple dont la bonne réponse est calculée (D-15 à D-18) |
| WEB-02 / WEB-05 / WEB-06 / WEB-07 / WEB-08 (hérités) | Bilingue sans perte d’état (visite, curseur, séries cochées, moyenne en cours) ; moyenne rejouable par la graine ; lecteurs inchangés ; marque de méthode et fractions ; clavier, mouvement réduit, couleur non seule : sections dédiées |

---

## Hypothèses (choix conservateurs, aucune question posée à l’utilisateur)

| Id | Hypothèse | Pourquoi |
|----|-----------|----------|
| A-01 | Les agents **jouent la main k quand l’apprenant a décidé la sienne** : leurs choix et explications de la main k ne sont **jamais visibles avant la décision de l’apprenant**. « La main courante » du panneau est la **dernière main terminée**, ou la main choisie au curseur `ag-scrub` | Un agent qui « joue » avant l’apprenant serait un conseil (D-13 de la phase 4 : le panneau décrit, il ne conseille pas) |
| A-02 | **Politique de masquage stricte par défaut** (`AGENT_MASK_POLICY = 'strict'`) : voir « Information cachée » | D-06 laisse à la recherche le soin de prouver une règle plus fine ; sans preuve, on masque. L’interface lit des drapeaux `masked` du moteur : assouplir la règle ne change **aucun** composant |
| A-03 | La visite du module 1 s’ouvre en tête de **`#calculateur`** (première section du module), celle du module 2 en tête de **`#estimation`**, celle du module 3 en tête de **`#apprentissage`** ; leurs étapes mettent en évidence des éléments de leurs sections suivantes (`#inference`, `#match`, `#jouer-j2`, `#agents`) | Un module est une suite de sections ; la visite s’ouvre à l’entrée du module |
| A-04 | La visite est marquée « vue » **dès sa première ouverture** (littéral de D-17), clé `localStorage` par module ; indisponible ou refusé : ouverte à chaque venue, sans message d’erreur | D-17 |
| A-05 | Quand une étape de visite règle la page, la visite **mémorise le réglage antérieur** et offre « Rétablir mon réglage d’avant la visite » | D-18 : ne rien effacer sans le dire ; le rétablissement est un filet peu coûteux |
| A-06 | La moyenne sur de nombreux J1 est calculée **à la demande** (bouton), jamais automatiquement, et marquée **périmée** si la partie ou un réglage change ensuite | Le coût dépend de la longueur de la partie (aucun plafond, D-14 de la phase 4) ; même motif que « état périmé » de la phase 3 |
| A-07 | Les agents **ne retardent jamais** l’apprenant : « Main suivante » n’attend pas les agents ; ils rattrapent en lots interruptibles, et l’état « en retard » est dit | La partie humaine reste le geste principal |
| A-08 | `#agents` ne trace pas Nash (il reste dans `#live-gain`) ; la **meilleure réponse au vrai J1 (oracle)** est la base du regret, et une série « oracle » optionnelle, **décochée par défaut**, peut s’ajouter au graphique de gain après la révélation | D-07 : une seule base de comparaison, étiquetée |
| A-09 | Changer l’horizon VOI **rejoue seulement l’agent VOI** sur les mains déjà jouées (calcul reproductible depuis la graine), sans confirmation : ce n’est pas une décision de l’apprenant | Les décisions de l’apprenant sont les seules non rejouables (phase 4) |
| A-10 | Une moyenne arrêtée affiche ses **résultats partiels étiquetés** (« sur {k} J1 sur {n} prévus ») | Une moyenne sur k J1 est valide ; le dire suffit |
| A-11 | Les trois devinettes sont : module 1, l’effet d’une mise sur la probabilité de la carte de J1 ; module 2, le sens de variation de la log-vraisemblance de l’EM ; module 3, ce que deviennent les six intervalles en passant de 0 à {n} mains | Chacune a une réponse **calculée** par le moteur, indépendante de la carte cachée, et ne révèle jamais J1 |
| A-12 | La visite **ne révèle jamais J1** et ne fait aucune décision de l’apprenant ; en cas de partie en cours (étape 2 du module 3 verrouillée), elle ne touche à rien | D-18, D-19 de la phase 4 |

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none **[phase 1]** (Svelte 5 + Vite + TypeScript ; shadcn/ui est réservé à React, la porte d’initialisation shadcn ne s’applique pas ; **aucun paquet npm ajouté en phase 5** : graphiques en SVG fait main, visite sans bibliothèque) |
| Preset | not applicable |
| Component library | none : composants Svelte 5 maison, CSS à portée de composant, jetons en propriétés CSS personnalisées **[phase 1]** |
| Icon library | none : SVG en ligne fait main (viewBox 24, trait 2 px `currentColor`, extrémités arrondies, `aria-hidden="true"`). Nouvelles icônes : boussole (visite guidée), ticket (tirage de la règle d’un agent), flèche gauche et flèche droite (Précédent, Suivant). Réutilisées : œil (révéler), œil barré (carte cachée, **donnée masquée**), cadenas, croix, coche, dés (`sampled`), cible (`exact`), points dispersés (`gibbs`) |
| Marques de série (graphiques) | `charts/Marker.svelte` gagne **trois formes** : `cross` (croix), `plus` (plus), `ring` (cercle creux, contour 2 px). Existantes : `disc`, `square` (creux), `triangle`, `diamond` |
| Font | pile système, `font-variant-numeric: tabular-nums` **[phase 1]** |
| Jetons | `web/src/styles/tokens.css`. **Aucune nouvelle couleur, aucun nouveau jeton, aucune nouvelle durée.** `--chart-marker: 8px` réutilisé. `--destructive` : **aucun nouvel usage** (« Recommencer la partie » reste le seul) |
| Thème | clair uniquement **[phase 1]** |

---

## Component Inventory

Enumerated by `ls web/src/ui/*.svelte | wc -l` — 67 components — svelte@5.60.2 (résolu par `node -p "require('svelte/package.json').version"`) — 2026-12-26. Aucun `components.json` (`Tool: none`), donc pas de seconde source à recouper : le comptage du système de fichiers est la source. La liste ci-dessous est **non exhaustive** : un composant absent du tableau peut être réutilisé.

| Composant / module existant | Réutilisation en phase 5 |
|-----------------------------|--------------------------|
| `Frac.svelte` (`signed`) | gains entiers d’une main, cumulés, écarts |
| `Flt.svelte`, `FltInterval.svelte`, `format.ts` | rendu de base des flottants ; `format.ts` réutilise `formatLevel`, `formatCount` |
| `PosteriorNumber`, `PosteriorInterval`, `MethodBadge` | tout nombre calculé **à partir du posterior d’un agent** (valeurs d’action, bonus), avec la méthode renvoyée par le moteur **pour cet agent** |
| `TruthNumber.svelte` | **modèle** de `OracleNumber` (même `Flt` + badge texte, pas de méthode) ; non modifié |
| `RevealPanel.svelte` | prop `testid` étendue à `'lv-reveal-agents'` : **troisième instance du même état** `live.revealed` |
| `LiveGainCurve.svelte`, `charts/scale.ts` (`linearScale`, `niceTicks`, `integerTicks`, `spreadLabels`, `envelope`), `charts/Marker.svelte` | **modèle** de `AgentCurve` (même grammaire, même parcours, même masquage avant révélation) ; `LiveGainCurve` **non modifié** |
| `PosteriorBand.svelte`, `charts/posterior.ts` | **modèle** de `AverageBand` (axe des mains 1-2-5, `HAND_AXIS_STEPS`) |
| `PlayerControls.svelte`, `motion.svelte.ts` | non utilisés par les agents (aucune lecture) ; `ag-scrub` est un curseur natif seul |
| `ImpossibleBlock.svelte` | état défensif (jamais attendu : tout prior est une Bêta à paramètres ≥ 1) |
| `state/batches.ts` | rattrapage des agents et moyenne par lots interruptibles |
| `core/rng.ts` (`streamRng`, `deriveSeed`, `STREAM_TAGS`) | nouveaux flux d’agents (voir « Alignement ») |
| `state/liveplay.svelte.ts`, `state/live.svelte.ts` | les agents se branchent main par main ; `live.revealed`, `live.seed`, `live.prior`, `live.position` lus, jamais écrits |
| `App.svelte` | un lien de navigation ; modèle des pastilles radio `.segment` |
| `SetupPanel`, `PriorPicker`, `MethodPanel`, `BayesTable`, `EvTable`, `HistoryBrowser`, `EStepPanel`, `EmCurve`, `LiveHand` | **cibles** des étapes de visite (attribut `data-tour` ajouté, aucun changement visuel) |

**Nouveaux composants** (détails dans « Composants et interactions ») : `Agents`, `AgentCard`, `AgentValueTable`, `DrawDisclosure`, `HorizonPicker`, `HandCursor`, `AgentCurve`, `SeriesToggles`, `AgentTable`, `AveragePanel`, `AverageBand`, `AverageTable`, `MaskedValue`, `OracleNumber`, `SimNumber`, `DrawNumber`, `GuidedTour`, `GuessQuestion`.

---

## Spacing Scale

Échelle héritée, multiples de 4 uniquement : xs 4 · sm 8 · md 16 · lg 24 · xl 32 · 2xl 48 · 3xl 64.

| Token | Usage dans la phase 5 |
|-------|-----------------------|
| xs 4px | écart icône-libellé, marque de méthode et nombre, écart entre la marque de série et son libellé |
| sm 8px | padding des cellules de tables, écart entre pastilles d’horizon, entre options de réponse, entre boutons de la visite, entre un graphique et sa légende |
| md 16px | padding de l’encart de visite, des `AgentCard`, des cadres de graphique, des blocs masqués ; marge latérale sur téléphone ; écart entre champs |
| lg 24px | écart entre blocs d’une sous-section ; **écart minimal entre le bouton « Révéler J1 » (`lv-reveal-agents`) et tout autre contrôle** (un clic accidentel révèle J1) |
| xl 32px | écart entre les deux colonnes à partir de 960 px ; écart entre sous-sections sur téléphone |
| 2xl 48px | écart entre `#jouer-j2` et `#agents` (avec un filet de 1 px `--border`) et entre les sous-sections à partir de 640 px |
| 3xl 64px | inchangé (bas de page) |

Exceptions (toutes multiples de 4) :
- Cible tactile minimale **44 px** pour : boutons Précédent, Suivant, Terminer, « Revoir la visite » / « Replier la visite », « Voir le calcul », « Changer de réponse », « Rétablir mon réglage », chaque option de réponse (radio, ligne entière cliquable), pastilles d’horizon, curseurs `ag-scrub`, bascules de tableau, cases des séries, pastilles de grandeur (gain / regret), « Calculer la moyenne », « Arrêter le calcul », « Révéler J1 », lien « Aller à : … » de la visite.
- Gabarits SVG (largeur de `viewBox` toujours **360**, donc texte ≥ 14 px à 390 px ; largeur 100 %, max 560 px) : `AgentCurve` `0 0 360 264` (gain et regret) ; `AverageBand` `0 0 360 192`. Marge gauche 48 px, marge basse 28 px. **Une carte d’agent ou un graphique ne descend jamais sous 360 px de large** : jamais plus de **deux colonnes**.
- Marqueurs 8 px (`--chart-marker`) ; trait des séries 2 px, série d’emphase « Vous » 3 px ; quadrillage 1 px `--border`.
- **Surbrillance de la cible d’une étape de visite** : contour `3px dashed var(--accent)`, `outline-offset: 4px`, rayon hérité de l’élément. `[data-tour]` reçoit `scroll-margin-top: 76px` (bandeau 60 px + 16 px).
- Filets : 1 px (séparateurs) ; 2 px (bordure d’élément actif, de badge, de focus) ; 3 px (bordure gauche de la ligne « jouée » d’une `AgentValueTable`, trait de la main affichée sur un graphique).
- Tables : hauteur maximale 320 px avec défilement vertical interne et en-tête collant, conteneur `role="region" tabindex="0"` **positionné** (`position: relative`) ; tables larges : défilement horizontal à 390 px, **première colonne collante** (fond `--surface`, filet droit 1 px).
- `scroll-margin-top: 76px` s’applique à toutes les `<section id>` de la phase (règle globale). Points de rupture inchangés : 480, 640, 960.

---

## Typography

Exactement **quatre tailles et deux graisses**, héritées : Body 16/400 (interligne 1,5) · Label 14/400 et 14/600 (1,4) · Heading 20/600 (1,2) · Display 28/600 (1,2). Aucune taille ni graisse nouvelle. **L’italique n’est pas une graisse** : il reste la marque des flottants.

| Élément | Taille / graisse |
|---------|------------------|
| `<h2>` de `#agents` (`agents.title`) | Heading 20/600 |
| `<h3>` de sous-section ; `<h4>` de l’étape de visite | 16/600 |
| `<h4>` d’une `AgentCard` (nom de l’agent) | Label 14/600 |
| Phrases de la page, phrase d’explication d’un agent, texte et question d’une étape de visite, options de réponse | Body 16/400 |
| Règle d’un agent, réglage (« ε = … », horizon), légendes, notes, en-têtes de tables, texte des badges et des marques, étiquettes des séries | Label 14/400 ; en-têtes, noms de séries et étiquettes directes en 14/600 |
| **Valeur focale de `#agents-gain`** : « Votre regret cumulé » après la révélation (`ag-regret-you`, `OracleNumber` à la taille du conteneur) ; avant la révélation, le texte du bloc masqué en Body | Display 28/600 |
| Nombres des tables (entiers, `Flt`) | Body 16/400 ; 16/600 pour la colonne focale « Gain cumulé ». **Le gras ne désigne jamais le meilleur agent ni la meilleure action** |
| Texte SVG (graduations, étiquettes directes) | 14/400 ; étiquettes de séries 14/600 |

Règles propres :
- Symboles indépendants de la langue : `θ_V`… `φ_R` (`withSubscripts`), **`ε`** (lettre grecque, jamais « epsilon » dans un libellé), `ε = 0,1` formaté par `format.ts` selon la langue.
- Gains : entiers, signe moins U+2212 ; flottants : « ≈ », italique, `formatFloat` ; niveau « 95 % » et centiles par `formatLevel` / `formatCount`, jamais écrits dans un dictionnaire.
- **Une phrase d’agent ne dit pas « meilleur », « optimal », « recommandé », « conseil »** : elle dit « plus grande valeur », « plus haute ». Exception : les clés `agents.oracle.*` (voir « Notes de copie »).

---

## Color

Répartition 60 / 30 / 10 **[phase 1]**, inchangée. **Aucune couleur n’est ajoutée.**

| Role | Value | Usage dans la phase |
|------|-------|---------------------|
| Dominant (60 %) | `--bg #FAF9F6`, `--surface #FFFFFF` | fond de page, cellules de tables, encart de visite |
| Secondary (30 %) | `--panel #EFF2F6`, `--border-strong #6F7A8C` | fond des graphiques SVG, des `AgentCard`, des blocs masqués, de la zone de réglages de la moyenne ; en-têtes de tables |
| Accent (10 %) | `--accent #1D5FD1`, `--accent-soft #E4EDFB` | voir la liste réservée ci-dessous |
| Destructive | `--destructive #B42318` | **aucun nouvel usage** : seul « Abandonner {k} mains jouées et recommencer » (phase 4) en reste doté |

**Accent reserved for** (liste de la phase 4 : les points 1 à 14 sont hérités sans changement de sens ; les 15 et 16 sont nouveaux **[hypothèse]**) :
1. l’état sélectionné des cartes de J2 et des jetons d’action de J1 ;
2. les pastilles cochées, bordure 2 px + fond `--accent-soft` : **dont les pastilles d’horizon VOI, de grandeur (gain / regret) et les options de réponse cochées** ;
3. remplissage et pouce des curseurs (`accent-color`) : **dont `ag-scrub`** ;
4. l’anneau de focus clavier ;
5. les boutons primaires : lecture/pause du lecteur de l’étape 1, « Main suivante » **et « Suivant » de la visite guidée** (seul bouton primaire nouveau ; « Terminer la visite » en est la dernière forme) ;
6. les liens du texte et de la navigation (**dont « Aller à : … » dans une étape de visite**) ;
7. l’élément « en cours » : la main affichée sur chaque graphique (trait vertical 3 px et marqueur), **dont `AgentCurve` et `AverageBand`** ;
8. l’accent n’est jamais utilisé pour un nombre, un titre, un badge de type ou de méthode, ni un état de concordance ;
9. la ligne ou la donne sélectionnée ;
10. le curseur de main (trait vertical 3 px) ;
11. **les séries de graphiques n’utilisent jamais l’accent** : ni « Vous », ni les cinq agents, ni l’oracle, ni les bandes : seulement `--text`, `--text-muted` et `--border-strong` ;
12. aucun autre usage ;
13. aucun des boutons d’action de J2 n’est primaire ni accentué ;
14. « Révéler J1 » (**y compris `lv-reveal-agents`**) n’est pas primaire : style neutre ;
15. **la surbrillance de l’élément mis en évidence par une étape de visite** (contour pointillé 3 px, voir « Spacing ») ; le texte de l’étape le **nomme** et un lien l’atteint : la surbrillance n’est jamais le seul signal ;
16. **aucun bouton d’agent n’est primaire** : « Calculer la moyenne », « Voir le calcul », « Rétablir mon réglage », « Revoir la visite » sont neutres (fond `--surface`, bordure 2 px `--border-strong`).

Couleurs sémantiques : **Success** non utilisé (« bonne réponse » est écrit, avec coche + mot, jamais vert) ; **Warning** uniquement le bloc défensif `ImpossibleBlock`. **Pas** pour « masqué », « en retard », « périmée », « verrouillé », « calcul partiel » : ces états sont des informations, rendues neutres (texte + icône sur `--panel`).

### Six natures de nombres, six marques (le point délicat de la phase)

Un même tableau de `#agents` peut mêler plusieurs natures. Chacune a **sa** marque, qui ne remplace jamais une autre :

| Nature | Exemple | Composant | `data-source` | Marque |
|--------|---------|-----------|---------------|--------|
| Gain **réalisé** (entier du jeu) | gain d’une main, gain cumulé | `Frac` (`signed`) | — | aucun badge : entier exact [phase 4] |
| Valeur **issue du posterior d’un agent** | valeur plug-in, valeur prédictive, valeur immédiate et bonus VOI | `PosteriorNumber` | `posterior` | `MethodBadge` compacte, **méthode de cet agent à cette main** (`exact`, `gibbs` ou `sampled`) [phase 4] |
| **Tirage de la règle** d’un agent | tirage ε `u`, CPD tirée par Thompson et valeurs sous ce tirage | `DrawNumber` | `draw` | icône ticket + texte masqué « tirage de l’agent » : **ce n’est pas une estimation**, c’est la règle |
| Valeur **sous la vraie CPD de J1** | regret d’une main, regret cumulé, gain espéré de l’oracle | `OracleNumber` | `oracle` | badge texte `agents.regret.kind` (comme `live.truth.kind`) ; **jamais de méthode**, **jamais avant la révélation** |
| **Moyenne par simulation** sur de nombreux J1 | moyenne, centiles 5 et 95, intervalle à 95 % de la moyenne | `SimNumber` | `simulation` | `MethodBadge` « par tirages » (`sampled`, bordure double + dés) avec le texte `agents.method.sampled.avg` |
| Donnée **masquée** | tout ce qui est interdit avant la révélation | `MaskedValue` | `masked` | œil barré + texte `agents.masked.short` ; **aucun nombre dans le DOM** |

- **Règle de la marque, étendue (testable)** : tout élément portant `data-source` ∈ {`posterior`, `draw`, `oracle`, `simulation`, `masked`} porte aussi sa marque dans le même élément ; aucun de ces nombres n’est rendu hors de son composant (garde statique, comme `Flt` et `PosteriorNumber`). `data-source="oracle"` n’existe **jamais** dans le DOM tant que `live.revealed` est faux.
- Le badge `sampled` est **déjà utilisé** en phase 4 pour la valeur d’une action. **[plan]** Si un test d’absence des clés `*.sampled.*` existe encore, il est **supprimé ou limité** à ce qu’il garde réellement ; `agents.method.sampled.avg` est une clé propre, jamais `live.method.sampled.long`.

### Graphiques (SVG fait main)

Hérité : fond `--panel`, rayon 8 px, padding 16 px, quadrillage 1 px `--border`, axes 1 px `--border-strong`, texte `--text-muted` (≥ 6:1) sauf noms de séries, **forme + trait + étiquette directe + légende HTML**, jamais la teinte seule, aucun survol requis, `role="img"` + `aria-labelledby` (titre + `…alt`), aucun nombre de donnée dans un SVG (seulement des mots traduits et des graduations de constantes du moteur), chaque valeur dans une table HTML associée.

**Sept séries de `AgentCurve`** (légende HTML sous le graphique : pictogramme identique + mot du style, case à cocher 44 px par série) :

| Série | Trait | Marque (toutes les `N/10` mains) |
|-------|-------|----------------------------------|
| **Vous** | plein 3 px `--text` | `disc` |
| Glouton plug-in | plein 2 px `--text-muted` | `square` (creux) |
| Glouton bayésien | tirets `12 4` 2 px `--text` | `triangle` |
| ε-glouton | pointillé court `2 4` 2 px `--text` | `cross` |
| Thompson | tiret-point `10 4 2 4` 2 px `--text-muted` | `plus` |
| Valeur de l’information | longs tirets `20 6` 2 px `--text` | `ring` |
| Oracle (gain espéré, **option, après révélation**, décochée par défaut, A-08) | plein 1 px `--text` | `diamond` |

Étiquette directe à l’extrémité droite (14/600, anti-chevauchement `spreadLabels` ; **deux séries confondues partagent une étiquette « A, B »**) ; ligne de zéro 1 px `--border-strong`. Le graphique de regret a, en plus, sa **ligne de zéro étiquetée `agents.oracle.label`** (le zéro est la base de comparaison, D-07). Série décochée : retirée du tracé, de ses étiquettes et du `alt`, **jamais de la table**.

**Bandes de `AverageBand` (D-10)** : une série par graphique (un graphique par agent), moyenne en trait plein 2 px `--text` ; **bande claire = dispersion entre J1 (centiles `AVG_PERCENTILES`, 5 et 95)** : aplat `--text-muted` à 0,12 d’opacité, **bords pointillés `2 4` 1 px** ; **bande foncée = incertitude sur la moyenne (intervalle à 95 %)** : aplat `--text-muted` à 0,35, **bords pleins 1 px** ; la partie de l’apprenant : trait plein 3 px `--text` avec disques (même grammaire que « Vous »), identique dans les cinq graphiques. L’intensité **et** le style des bords distinguent les deux bandes ; la légende HTML dit lequel est lequel (`agents.legend.*`). Les bords (1 px `--text-muted` plein sur `--panel` ≈ 6,4:1) portent le contraste non textuel exigé (≥ 3:1) ; l’aplat n’est qu’un renfort.

Contraste vérifié (mêmes valeurs qu’en phase 4, `tokens.css` inchangé) : `--text` sur `--panel` ≈ 12:1, `--text-muted` sur `--panel` ≈ 6,4:1, `--border-strong` sur `--panel` ≈ 3,6:1, `--accent` sur `--surface` ≥ 4,5:1.

---

## Copywriting Contract

Chaque texte existe en français ET en anglais (WEB-02) ; les paramètres `{x}` sont identiques dans les deux langues (test de parité). **Aucun nombre du jeu n’est écrit dans un texte** : ε, horizon, nombre de J1, nombre de mains, centiles, niveau de crédibilité, gains, valeurs, tirages viennent du moteur ou de constantes exportées. Vocabulaire **[phase 1]** : Valet / Dame / Roi (EN Jack / Queen / King), « mise / check / suit / couche » (EN bet / check / call / fold), **J1 / J2** (EN **P1 / P2**). Typographie française : U+00A0 devant « : ; ? ! » et à l’intérieur des guillemets « … » ; apostrophe typographique ’ (comme `fr.ts`).

**Leçon des revues de la phase 3 et 4 appliquée** : une note ne dit que ce qui est vrai pour la cellule qu’elle accompagne. Les textes qui dépendent d’un état ont **une clé par état** : phrase d’un agent (une par règle et par cas), masque (deux raisons), moyenne (à jour, périmée par les mains, périmée par l’horizon, partielle, plafonnée), réponse de la devinette (une par réponse calculée).

| Element | Copy |
|---------|------|
| Primary CTA | FR : **Suivant** (`tour.next`) — EN : **Next**. Seul bouton primaire nouveau, dans l’encart de visite (dernière étape : **Terminer la visite** / **Finish the tour**). Section `#agents` : aucun bouton primaire |
| Secondary CTA | **Calculer la moyenne sur {n} J1** / **Compute the average over {n} P1s** (`agents.avg.run`) ; **Voir le calcul** / **Show the calculation** (`tour.guess.check`) ; **Révéler J1** / **Reveal P1** (`live.reveal.run`, réutilisée) ; **Revoir la visite** / **Take the tour again** (`tour.toggle.show`) ; **Arrêter le calcul** (`est.rep.cancel`, réutilisée) |
| Empty state heading | Aucun agent n’a encore joué : **Les agents attendent votre première main** / **The agents are waiting for your first hand** (`agents.empty.title`). Moyenne : **Pas encore de moyenne** / **No average yet** (`agents.avg.empty.title`). Courbes : **Pas encore de main jouée** / **No hand played yet** (`live.gain.empty.title`, réutilisée) |
| Empty state body | « Jouez une main à l’étape 2 : les cinq agents jouent la même donne que vous, puis leurs choix apparaissent ici. » (`agents.empty.body`). « Lancez le calcul : chaque agent rejoue une partie de la même longueur que la vôtre contre {n} J1 tirés au hasard. » (`agents.avg.empty.body`) |
| Error state | `agents.err.agent` : le calcul d’**un** agent s’est arrêté à la main {k} ; les quatre autres continuent ; essayer de nouveau ou recommencer la partie. `agents.err.avg` : le calcul de la moyenne s’est arrêté sur une erreur ; rien n’est affiché de faux ; relancer. Aucun repli, jamais « NaN ». `localStorage` indisponible : **aucun message**, la visite s’ouvre à chaque venue |
| Destructive confirmation | **Aucune nouvelle action destructive.** « Recommencer la partie » (phase 4, `live.restart.confirm` : « Abandonner {k} mains jouées et recommencer ») reçoit une ligne de plus, `agents.restart.also` (« Les cinq agents repartent aussi de zéro. »). « Rétablir mon réglage d’avant la visite » n’est pas destructif (le réglage se rejoue depuis la graine) : pas de confirmation |

### Catalogue bilingue

« (nouvelle) » = clé à ajouter à `fr.ts` et `en.ts`. **Toutes les clés `agents.*`, `tour.*` et `nav.agents` sont nouvelles.** Clés des phases 1 à 4 réutilisées (non répétées) : `action.*`, `card.*` (dont `card.X.short`, `card.X.name`), `live.reveal.run`, `live.reveal.done`, `live.restart.*`, `live.gain.you`, `live.gain.empty.*`, `live.col.method`, `live.method.*`, `live.kind.note`, `est.rep.cancel`, `est.nodata`, `est.seed.*`, `mt.curve.scrub`, `mt.curve.at`, `mt.curve.cursor`, `frac.*`, `format.*`. **Garde i18n** (`tests/i18n.test.ts`) : parité des clés et des paramètres `agents.*` et `tour.*`, **garde du nombre de clés** comme pour `live.*`, U+00A0 devant « : ; ? ! » et à l’intérieur des « … » en français.

**Navigation et section**

| Clé | Français | English |
|-----|----------|---------|
| `nav.agents` | Agents | Agents |
| `agents.title` | Cinq agents face au même J1 | Five agents against the same P1 |
| `agents.lead` | Cinq agents jouent J2 sur les mêmes donnes que vous, contre le même J1 caché. Ils partent du même posterior que vous, puis chacun apprend de ce qu’il voit. Ce sont des descriptions de règles : aucun agent ne vous dit quoi jouer. | Five agents play P2 on the same deals as you, against the same hidden P1. They start from the same posterior as you, then each one learns from what it sees. These are descriptions of rules: no agent tells you what to play. |
| `agents.after` | Les agents jouent la main {k} quand vous avez joué la vôtre : leur choix ne vous guide jamais avant votre décision. | The agents play hand {k} once you have played yours: their choice never guides you before you decide. |
| `agents.nav.aria` | Parties de la section Agents | Parts of the Agents section |
| `agents.nav.why` | Pourquoi cette action | Why this action |
| `agents.nav.gain` | Gain et regret | Gain and regret |
| `agents.nav.avg` | Moyenne sur de nombreux J1 | Average over many P1s |
| `agents.busy` | Les agents jouent la main {k}… | The agents are playing hand {k}… |
| `agents.lag` | Les agents ont joué {k} mains sur {n}. Les autres arrivent. | The agents have played {k} of {n} hands. The rest are coming. |
| `agents.empty.title` | Les agents attendent votre première main | The agents are waiting for your first hand |
| `agents.empty.body` | Jouez une main à l’étape 2 : les cinq agents jouent la même donne que vous, puis leurs choix apparaissent ici. | Play a hand in step 2: the five agents play the same deal as you, then their choices appear here. |
| `agents.restart.also` | Les cinq agents repartent aussi de zéro. | The five agents also start again from zero. |
| `agents.reveal.hint` | « Révéler J1 » débloque le regret, l’oracle et les chiffres des agents qui ont vu des cartes que vous n’avez pas vues. Le jeu continue ensuite normalement. | “Reveal P1” unlocks the regret, the oracle and the figures of agents that saw cards you did not see. The game then carries on as usual. |

**Les cinq agents : noms, règles, réglages (D-11 à D-14)**

| Clé | Français | English |
|-----|----------|---------|
| `agents.a.plugin.name` | Glouton plug-in | Plug-in greedy |
| `agents.a.plugin.short` | Plug-in | Plug-in |
| `agents.a.plugin.rule` | Remplace J1 par sa CPD moyenne a posteriori, comme si elle était certaine (« équivalence de certitude »), puis joue l’action de plus grande valeur. | Replaces P1 with its mean a posteriori CPD as if it were certain (“certainty equivalence”), then plays the action of highest value. |
| `agents.a.bayes.name` | Glouton bayésien (prédictif) | Bayesian greedy (predictive) |
| `agents.a.bayes.short` | Bayésien | Bayesian |
| `agents.a.bayes.rule` | Calcule la valeur moyenne de chaque action sur tout le posterior, dispersion comprise (espérance prédictive), puis joue l’action de plus grande valeur. | Computes each action’s average value over the whole posterior, spread included (predictive expectation), then plays the action of highest value. |
| `agents.a.eps.name` | ε-glouton | ε-greedy |
| `agents.a.eps.short` | ε-glouton | ε-greedy |
| `agents.a.eps.rule` | Avec la probabilité ε, joue une action au hasard ; sinon joue l’action de plus grande valeur de sa règle gloutonne ({base}). | With probability ε, plays a random action; otherwise plays the action of highest value under its greedy rule ({base}). |
| `agents.a.ts.name` | Thompson | Thompson |
| `agents.a.ts.short` | Thompson | Thompson |
| `agents.a.ts.rule` | Tire une CPD complète de J1 dans son posterior, une seule fois par main, et joue comme si ce tirage était la vérité. | Draws a complete CPD of P1 from its posterior, once per hand, and plays as if that draw were the truth. |
| `agents.a.voi.name` | Valeur de l’information | Value of information |
| `agents.a.voi.short` | Info | Info |
| `agents.a.voi.short.h` | Info ({h}) | Info ({h}) |
| `agents.a.voi.rule` | Ajoute à la valeur de chaque action un bonus pour ce qu’elle lui apprendrait sur J1, compté sur un horizon de {h} mains restantes. **[recherche : formulation définitive après le spike]** | Adds to each action’s value a bonus for what it would teach about P1, counted over a horizon of {h} remaining hands. **[research: final wording after the spike]** |
| `agents.eps.fixed` | ε = {eps} (fixe) | ε = {eps} (fixed) |
| `agents.eps.note` | Le tirage ε vient d’un flux aléatoire propre à l’agent, séparé des donnes : il ne change ni les donnes ni les tirages des autres agents. | The ε draw comes from a random stream of the agent’s own, separate from the deals: it changes neither the deals nor the other agents’ draws. |
| `agents.horizon.group` | Horizon de l’agent valeur de l’information | Horizon of the value-of-information agent |
| `agents.horizon.option` | {h} mains | {h} hands |
| `agents.horizon.def` | L’horizon est le nombre de mains restantes que l’agent compte jouer : plus il est long, plus apprendre sur J1 rapporte. **[recherche : définition exacte après le spike]** | The horizon is the number of remaining hands the agent plans to play: the longer it is, the more learning about P1 pays. **[research: exact definition after the spike]** |
| `agents.horizon.note` | Changer l’horizon ne change ni vos mains ni les autres agents : seul cet agent rejoue la partie depuis le début. | Changing the horizon changes neither your hands nor the other agents: only this agent replays the game from the start. |
| `agents.horizon.changed` | Horizon : {h} mains. L’agent rejoue vos {k} mains depuis le début. | Horizon: {h} hands. The agent replays your {k} hands from the start. |
| `agents.setting.none` | aucun réglage | no setting |
| `agents.method.line` | Posterior de cet agent à la main {k} : | This agent’s posterior at hand {k}: |

**Pourquoi cette action (D-05, D-14)**

| Clé | Français | English |
|-----|----------|---------|
| `agents.why.title` | Pourquoi chaque agent a joué ainsi à la main {k} | Why each agent played that way at hand {k} |
| `agents.why.lead` | Pour chaque agent : les valeurs qu’il a calculées selon sa règle, l’action qu’il a jouée, puis une phrase. Ce panneau décrit les agents ; il ne dit pas quoi jouer. | For each agent: the values it computed under its rule, the action it played, then a sentence. This panel describes the agents; it does not tell you what to play. |
| `agents.cursor.label` | Main affichée | Hand shown |
| `agents.cursor.at` | Main {k} sur {n} | Hand {k} of {n} |
| `agents.cursor.none` | Aucune main jouée. | No hand played. |
| `agents.why.hand` | À la main {k}, J2 a la carte {c2}. Coups : {moves}. | At hand {k}, P2 holds the {c2}. Moves: {moves}. |
| `agents.col.action` | Action | Action |
| `agents.played` | jouée par l’agent | played by the agent |
| `agents.val.plugin` | Valeur à la moyenne du posterior | Value at the posterior mean |
| `agents.val.bayes` | Valeur prédictive | Predictive value |
| `agents.val.base` | Valeur de la règle gloutonne ({base}) | Value under the greedy rule ({base}) |
| `agents.val.ts` | Valeur sous le tirage | Value under the draw |
| `agents.val.voi.now` | Valeur immédiate | Immediate value |
| `agents.val.voi.bonus` | Bonus d’information | Information bonus |
| `agents.val.voi.total` | Valeur avec bonus | Value with bonus |
| `agents.val.caption` | Valeurs de l’agent « {agent} » à la main {k} | Values of the “{agent}” agent at hand {k} |
| `agents.hand.gain` | Gain de l’agent à cette main : {gain}. | The agent’s gain at this hand: {gain}. |
| `agents.why.plugin` | Il remplace les six probabilités de J1 par leurs moyennes a posteriori, puis joue l’action de plus grande valeur : « {action} » ({v1} contre {v2}). | It replaces P1’s six probabilities with their a posteriori means, then plays the action of highest value: “{action}” ({v1} against {v2}). |
| `agents.why.bayes` | Il calcule la valeur moyenne de chaque action sur tout ce que le posterior juge possible, puis joue la plus haute : « {action} » ({v1} contre {v2}). | It computes each action’s average value over everything the posterior deems possible, then plays the highest: “{action}” ({v1} against {v2}). |
| `agents.why.tie` | Les deux valeurs sont égales : il tire l’action au hasard, « {action} ». | The two values are equal: it draws the action at random, “{action}”. |
| `agents.why.eps.explore` | Il explore : le tirage ε vaut {u}, au-dessous de ε = {eps}, donc il joue une action au hasard : « {action} ». | It explores: the ε draw is {u}, below ε = {eps}, so it plays a random action: “{action}”. |
| `agents.why.eps.exploit` | Il exploite : le tirage ε vaut {u}, au-dessus de ε = {eps}, donc il joue l’action de plus grande valeur : « {action} ». | It exploits: the ε draw is {u}, above ε = {eps}, so it plays the action of highest value: “{action}”. |
| `agents.why.ts` | Il a tiré une CPD de J1 dans son posterior, une seule pour toute la main, puis il joue comme si elle était vraie : « {action} » ({v1} contre {v2} sous ce tirage). | It drew a CPD of P1 from its posterior, a single one for the whole hand, then plays as if it were true: “{action}” ({v1} against {v2} under that draw). |
| `agents.why.voi.explore` | Il joue « {action} » : sa valeur immédiate est plus basse, mais ce coup apprend davantage sur J1 ; avec {h} mains restantes, le bonus d’information ({bonus}) l’emporte. | It plays “{action}”: its immediate value is lower, but this move teaches more about P1; with {h} hands remaining, the information bonus ({bonus}) wins out. |
| `agents.why.voi.exploit` | Il joue « {action} » : le bonus d’information ({bonus}) ne compense pas l’écart de valeur immédiate, avec {h} mains restantes. | It plays “{action}”: the information bonus ({bonus}) does not make up for the gap in immediate value, with {h} hands remaining. |
| `agents.diff.banner` | À cette main, le glouton plug-in joue « {a1} » et le glouton bayésien « {a2} » : le premier n’utilise que la moyenne du posterior, le second tient compte de toute sa dispersion. | At this hand, the plug-in greedy plays “{a1}” and the Bayesian greedy “{a2}”: the first only uses the posterior mean, the second takes its whole spread into account. |
| `agents.diff.same` | À cette main, les deux gloutons jouent la même action. | At this hand, both greedy agents play the same action. |
| `agents.draw.show` | Voir le tirage de la main | Show this hand’s draw |
| `agents.draw.hide` | Masquer le tirage de la main | Hide this hand’s draw |
| `agents.draw.tag` | tirage de l’agent | agent’s draw |
| `agents.draw.note` | Un tirage fait partie de la règle de l’agent : ce n’est pas une estimation. | A draw is part of the agent’s rule: it is not an estimate. |
| `agents.draw.eps` | Tirage ε : {u}, comparé à ε = {eps}. | ε draw: {u}, compared with ε = {eps}. |
| `agents.draw.eps.act` | Tirage de l’action au hasard : « {action} ». | Draw of the random action: “{action}”. |
| `agents.draw.ts.caption` | CPD tirée par l’agent Thompson à la main {k} (six probabilités) | CPD drawn by the Thompson agent at hand {k} (six probabilities) |
| `agents.explore.count` | Coups d’exploration jusqu’à la main {k} : {count} | Exploration moves up to hand {k}: {count} |
| `agents.explore.def` | Un coup d’exploration est une action différente de celle que jouerait l’agent en suivant seulement la valeur de sa règle gloutonne. **[recherche : définition fixée par le spike]** | An exploration move is an action different from the one the agent would play by following only the value of its greedy rule. **[research: definition fixed by the spike]** |
| `agents.err.agent` | Le calcul de cet agent s’est arrêté sur une erreur à la main {k} : les autres agents continuent. Recommencez la partie pour le relancer. | This agent’s computation stopped on an error at hand {k}: the other agents carry on. Restart the game to run it again. |

**Information cachée (D-06)**

| Clé | Français | English |
|-----|----------|---------|
| `agents.masked.short` | masqué | hidden |
| `agents.masked.unseen` | Cet agent a vu, à la main {k}, une carte de J1 que vous n’avez pas vue : ses valeurs, ses choix et ses gains en dépendent, ils sont masqués jusqu’à « Révéler J1 ». | This agent saw, at hand {k}, a card of P1 that you did not see: its values, choices and gains depend on it, so they are hidden until “Reveal P1”. |
| `agents.masked.reveal` | Cette valeur se mesure contre la vraie CPD de J1 : elle s’affiche après « Révéler J1 ». | This value is measured against P1’s true CPD: it appears after “Reveal P1”. |
| `agents.masked.gain` | Le gain de cette main dépend d’une carte que vous n’avez pas vue : il s’affiche après « Révéler J1 ». | This hand’s gain depends on a card you did not see: it appears after “Reveal P1”. |
| `agents.masked.curve` | Les courbes de ces agents contiennent des cartes que vous n’avez pas vues : elles s’affichent après « Révéler J1 ». | These agents’ curves contain cards you did not see: they appear after “Reveal P1”. |

**Gain et regret (D-07)**

| Clé | Français | English |
|-----|----------|---------|
| `agents.gain.title` | Gain cumulé : vous et les agents | Cumulative gain: you and the agents |
| `agents.gain.lead` | Tous jouent les mêmes donnes contre le même J1. Les gains sont des nombres entiers : ils ne dépendent que des coups joués et des cartes montrées. | Everyone plays the same deals against the same P1. Gains are whole numbers: they depend only on the moves played and the cards shown. |
| `agents.gain.alt` | Courbes : gain cumulé de vous et des agents affichés, sur {n} mains. Les valeurs à la main choisie sont dans le tableau. | Curves: cumulative gain of you and the displayed agents, over {n} hands. The values at the chosen hand are in the table. |
| `agents.regret.title` | Regret cumulé : écart avec la meilleure réponse au vrai J1 | Cumulative regret: gap with the best response to the true P1 |
| `agents.regret.def` | Le regret d’une main est l’espérance de gain de la meilleure réponse au vrai J1, sachant votre carte et le coup de J1, moins l’espérance de gain du coup joué. Il est nul au mieux, et le regret cumulé ne décroît jamais. C’est un regret pseudo-espéré : mêmes donnes, aucun tirage de plus. | A hand’s regret is the expected gain of the best response to the true P1, given your card and P1’s move, minus the expected gain of the move played. It is zero at best, and the cumulative regret never decreases. It is a pseudo-expected regret: same deals, no extra draw. |
| `agents.oracle.label` | meilleure réponse au vrai J1 (oracle) | best response to the true P1 (oracle) |
| `agents.oracle.zero` | Le zéro est l’oracle : un regret de 0 veut dire que le coup joué vaut la meilleure réponse au vrai J1. | Zero is the oracle: a regret of 0 means the move played is worth the best response to the true P1. |
| `agents.regret.hidden` | Le regret se mesure contre la vraie CPD de J1 : il s’affiche après « Révéler J1 ». | The regret is measured against P1’s true CPD: it appears after “Reveal P1”. |
| `agents.regret.kind` | calculé sous la vraie CPD (≈, arrondi à l’affichage) | computed under the true CPD (≈, rounded for display) |
| `agents.regret.kind.note` | Ce nombre est une espérance calculée avec la vraie CPD de J1, pas une estimation ; seul son affichage est arrondi. | This number is an expectation computed with P1’s true CPD, not an estimate; only its display is rounded. |
| `agents.regret.you` | Votre regret cumulé | Your cumulative regret |
| `agents.regret.alt` | Courbes : regret cumulé de vous et des agents affichés, sur {n} mains, mesuré contre la meilleure réponse au vrai J1. Les valeurs à la main choisie sont dans le tableau. | Curves: cumulative regret of you and the displayed agents, over {n} hands, measured against the best response to the true P1. The values at the chosen hand are in the table. |
| `agents.table.caption` | Gain et regret cumulés de vous et des agents à la main {k} | Cumulative gain and regret of you and the agents at hand {k} |
| `agents.col.agent` | Agent | Agent |
| `agents.col.gain` | Gain cumulé | Cumulative gain |
| `agents.col.regret` | Regret cumulé | Cumulative regret |
| `agents.col.explore` | Coups d’exploration | Exploration moves |
| `agents.series.group` | Séries affichées | Displayed series |
| `agents.series.oracle` | Oracle (gain espéré) | Oracle (expected gain) |
| `agents.series.none` | Aucune série cochée : cochez au moins une série pour voir la courbe. | No series ticked: tick at least one series to see the curve. |
| `agents.style.plugin` | trait plein fin, carrés creux | thin solid line, hollow squares |
| `agents.style.bayes` | longs tirets, triangles | long dashes, triangles |
| `agents.style.eps` | pointillés, croix | dots, crosses |
| `agents.style.ts` | tiret-point, plus | dash-dot, plus signs |
| `agents.style.voi` | très longs tirets, cercles creux | very long dashes, hollow circles |
| `agents.style.oracle` | trait fin, losanges | thin line, diamonds |

**Moyenne sur de nombreux J1 (D-08 à D-10)**

| Clé | Français | English |
|-----|----------|---------|
| `agents.avg.title` | Moyenne sur de nombreux J1 | Average over many P1s |
| `agents.avg.lead` | Un seul J1 ne dit pas ce que valent les agents en général. Ici, chaque agent rejoue une partie contre {n} J1 tirés de la loi de génération : une observation de {obs} mains, puis {play} mains comme la vôtre, avec le prior que vous avez choisi. | A single P1 does not say what the agents are worth in general. Here, each agent replays a game against {n} P1s drawn from the generating law: an observation of {obs} hands, then {play} hands like yours, with the prior you chose. |
| `agents.avg.run` | Calculer la moyenne sur {n} J1 | Compute the average over {n} P1s |
| `agents.avg.rerun` | Recalculer la moyenne | Recompute the average |
| `agents.avg.need` | Jouez au moins une main à l’étape 2 : la moyenne a la même longueur que votre partie. | Play at least one hand in step 2: the average is as long as your game. |
| `agents.avg.running` | Calcul de la moyenne : J1 {k} sur {n}… | Computing the average: P1 {k} of {n}… |
| `agents.avg.done` | Moyenne calculée sur {n} J1. | Average computed over {n} P1s. |
| `agents.avg.stopped` | Calcul arrêté : la moyenne partielle porte sur {k} J1 sur {n} prévus. | Computation stopped: the partial average covers {k} of {n} planned P1s. |
| `agents.avg.at` | Moyenne sur {n} J1 pour {k} mains de l’étape 2, prior « {prior} », horizon VOI de {h} mains. | Average over {n} P1s for {k} step-2 hands, prior “{prior}”, VOI horizon of {h} hands. |
| `agents.avg.stale.hands` | Vous avez joué {k} mains depuis ce calcul : cette moyenne porte sur une partie plus courte que la vôtre. Recalculez-la. | You have played {k} hands since this computation: this average covers a shorter game than yours. Recompute it. |
| `agents.avg.stale.horizon` | L’horizon de l’agent valeur de l’information a changé depuis ce calcul : sa moyenne ne correspond plus. Recalculez-la. | The value-of-information agent’s horizon has changed since this computation: its average no longer matches. Recompute it. |
| `agents.avg.capped` | La moyenne est calculée sur les {m} premières mains de votre partie (limite du calcul). **[recherche : seulement si le spike impose un plafond]** | The average is computed over the first {m} hands of your game (computation limit). **[research: only if the spike imposes a cap]** |
| `agents.avg.metric.group` | Grandeur affichée | Quantity shown |
| `agents.avg.metric.gain` | Gain cumulé | Cumulative gain |
| `agents.avg.metric.regret` | Regret cumulé | Cumulative regret |
| `agents.avg.chart.title` | {agent} : {metric} au fil des mains | {agent}: {metric} over the hands |
| `agents.avg.alt` | Graphique : {metric} de l’agent « {agent} » selon le nombre de mains, de 0 à {max} : moyenne sur {n} J1, bande de dispersion entre J1, bande d’incertitude sur la moyenne, et votre partie. Les valeurs à la main choisie sont dans le tableau. | Chart: {metric} of the “{agent}” agent by number of hands, from 0 to {max}: average over {n} P1s, spread band between P1s, band of uncertainty on the average, and your game. The values at the chosen hand are in the table. |
| `agents.avg.table.caption` | Moyenne, incertitude et dispersion à la main {k} | Average, uncertainty and spread at hand {k} |
| `agents.avg.col.mean` | Moyenne sur les J1 | Average over P1s |
| `agents.avg.col.ci` | Intervalle à {level} de la moyenne | {level} interval of the average |
| `agents.avg.col.spread` | Dispersion : centiles {lo} et {hi} | Spread: percentiles {lo} and {hi} |
| `agents.avg.col.you` | Votre partie | Your game |
| `agents.legend.mean` | moyenne sur les J1 (trait plein) | average over P1s (solid line) |
| `agents.legend.spread` | dispersion entre J1 : centiles {lo} et {hi} (bande claire, bords pointillés) | spread between P1s: percentiles {lo} and {hi} (light band, dotted edges) |
| `agents.legend.ci` | incertitude sur la moyenne : intervalle à {level} (bande foncée, bords pleins) | uncertainty on the average: {level} interval (dark band, solid edges) |
| `agents.legend.you` | votre partie (trait épais, disques) | your game (thick line, discs) |
| `agents.avg.caveat` | Votre courbe vient de votre J1 ; les bandes viennent d’autres J1. La comparer à la bande dit si votre partie ressemble à la moyenne, pas quel agent est le plus fort. | Your curve comes from your P1; the bands come from other P1s. Comparing it with the band tells whether your game resembles the average, not which agent is stronger. |
| `agents.avg.band.note` | Une moyenne qui se distingue d’un agent à l’autre ne veut pas dire que cet écart existe sur chaque J1 : la bande claire montre la dispersion. | An average that differs between agents does not mean the gap exists on every P1: the light band shows the spread. |
| `agents.avg.prior.spec` | Prior et loi de génération coïncident : les agents partent avec la bonne croyance. | Prior and generating law coincide: the agents start with the right belief. |
| `agents.avg.prior.other` | Ce prior n’est pas la loi qui tire les J1 : la moyenne montre ce que cet écart coûte aux agents. | This prior is not the law that draws the P1s: the average shows what this gap costs the agents. |
| `agents.method.sampled.avg` | Par tirages : cette moyenne est estimée sur {n} J1 tirés au hasard ; elle change un peu avec la graine. | By sampling: this average is estimated over {n} randomly drawn P1s; it changes a little with the seed. |
| `agents.err.avg` | Le calcul de la moyenne s’est arrêté sur une erreur : rien de faux n’est affiché. Relancez le calcul. | The average computation stopped on an error: nothing false is displayed. Run the computation again. |

**Visite guidée (D-15 à D-18)**

| Clé | Français | English |
|-----|----------|---------|
| `tour.title` | Visite guidée : {module} | Guided tour: {module} |
| `tour.m1.name` | module 1, l’inférence | module 1, inference |
| `tour.m2.name` | module 2, l’estimation et le match | module 2, estimation and match |
| `tour.m3.name` | module 3, l’apprentissage en ligne | module 3, online learning |
| `tour.toggle.show` | Revoir la visite | Take the tour again |
| `tour.toggle.hide` | Replier la visite | Collapse the tour |
| `tour.step` | Étape {k} sur {n} | Step {k} of {n} |
| `tour.prev` | Précédent | Previous |
| `tour.next` | Suivant | Next |
| `tour.finish` | Terminer la visite | Finish the tour |
| `tour.goto` | Aller à : {target} | Go to: {target} |
| `tour.done` | Visite terminée. La page reste réglée comme maintenant : le bac à sable est juste en dessous, à vous de jouer. | Tour finished. The page stays set as it is now: the sandbox is right below, over to you. |
| `tour.privacy` | Le navigateur retient seulement que cette visite a été ouverte ; rien n’est envoyé. | The browser only remembers that this tour was opened; nothing is sent. |
| `tour.prep.notice` | Pour montrer cette étape, la visite règle la page : {changes}. Vous gardez ce réglage à la fin. | To show this step, the tour sets the page: {changes}. You keep this setting at the end. |
| `tour.prep.m1` | J2 a la carte {c2}, J1 a joué « {a1} » et suit la stratégie de Nash | P2 holds the {c2}, P1 played “{a1}” and follows Nash’s strategy |
| `tour.prep.m2` | la donne {deal} de l’historique est affichée : la carte de J1 y reste cachée | deal {deal} of the history is shown: P1’s card stays hidden in it |
| `tour.prep.m3` | le lecteur de l’étape 1 passe à la main {n} | the step 1 player moves to hand {n} |
| `tour.prep.restore` | Rétablir mon réglage d’avant la visite | Restore my setting from before the tour |
| `tour.prep.restored` | Votre réglage d’avant la visite est rétabli. | Your setting from before the tour is restored. |
| `tour.locked` | Une partie est en cours : la visite ne touche pas à votre réglage. Les étapes qui demandent un autre réglage sont lues sur la page telle qu’elle est. | A game is in progress: the tour does not touch your setting. Steps that need another setting are read on the page as it is. |
| `tour.guess.legend` | Devinez avant de voir | Guess before you look |
| `tour.guess.pick` | Choisissez une réponse pour voir le calcul. | Choose an answer to see the calculation. |
| `tour.guess.check` | Voir le calcul | Show the calculation |
| `tour.guess.retry` | Changer de réponse | Change my answer |
| `tour.guess.yours` | Votre réponse | Your answer |
| `tour.guess.right` | Bonne réponse | Correct answer |
| `tour.guess.match` | Vous aviez deviné juste. | You guessed right. |
| `tour.guess.miss` | Ce n’était pas celle-là : voici le calcul. | Not that one: here is the calculation. |
| `tour.guess.locked` | Cette question demande de déplacer le lecteur de l’étape 1, figé pendant votre partie. Recommencez la partie pour la poser. | This question needs the step 1 player to move, and it is frozen during your game. Restart the game to ask it. |

Étapes de visite (titre `s{k}.title`, texte `s{k}.text`, élément nommé `s{k}.target` ; `{n}` = nombre d’étapes, calculé) :

| Clé | Français | English |
|-----|----------|---------|
| `tour.m1.s1.title` | Choisir une carte et un coup | Choose a card and a move |
| `tour.m1.s1.text` | Vous êtes J2. Choisissez votre carte et le coup de J1 : le calculateur donne tout de suite le posterior sur la carte de J1 et la valeur de chaque action. | You are P2. Choose your card and P1’s move: the calculator immediately gives the posterior on P1’s card and the value of each action. |
| `tour.m1.s1.target` | le calculateur | the calculator |
| `tour.m1.s2.title` | Devinez : que vaut une mise de J1 ? | Guess: what is a bet by P1 worth? |
| `tour.m1.s2.target` | la table de Bayes | the Bayes table |
| `tour.m1.s3.title` | La valeur de chaque action | The value of each action |
| `tour.m1.s3.text` | Pour chaque action de J2, la table donne le gain net moyen, en fractions exactes. | For each action of P2, the table gives the average net gain, in exact fractions. |
| `tour.m1.s3.target` | la table des espérances de gain | the expected gain table |
| `tour.m1.s4.title` | Le même calcul pas à pas | The same calculation step by step |
| `tour.m1.s4.text` | Plus bas, la section Inférence rejoue ce calcul pas à pas : lecture, pause, pas suivant. Les trois méthodes donnent la même fraction. | Further down, the Inference section replays this calculation step by step: play, pause, next step. The three methods give the same fraction. |
| `tour.m1.s4.target` | la section Inférence | the Inference section |
| `tour.m1.q` | J2 a la carte {c2}. Avant la mise de J1, sa carte est {c1a} ou {c1b} avec la même probabilité. Que devient la probabilité que J1 ait {c1b} une fois qu’il a misé ? | P2 holds the {c2}. Before P1’s bet, its card is the {c1a} or the {c1b} with equal probability. What happens to the probability that P1 holds the {c1b} once it has bet? |
| `tour.m1.o.same` | Elle ne change pas. | It does not change. |
| `tour.m1.o.up` | Elle augmente. | It goes up. |
| `tour.m1.o.down` | Elle diminue. | It goes down. |
| `tour.m1.o.sure` | Elle devient égale à 1. | It becomes equal to 1. |
| `tour.m1.a.up` | Avant la mise : {prior}. Après la mise : {post}. J1 mise plus souvent avec {c1b} qu’avec {c1a} : une mise est un indice en faveur de {c1b}, sans être une preuve. | Before the bet: {prior}. After the bet: {post}. P1 bets more often with the {c1b} than with the {c1a}: a bet is a clue in favour of the {c1b}, not a proof. |
| `tour.m1.a.down` | Avant la mise : {prior}. Après la mise : {post}. Ici J1 mise moins souvent avec {c1b} qu’avec {c1a} : la mise est un indice contre {c1b}. | Before the bet: {prior}. After the bet: {post}. Here P1 bets less often with the {c1b} than with the {c1a}: the bet is a clue against the {c1b}. |
| `tour.m1.a.same` | Avant la mise : {prior}. Après la mise : {post}. J1 mise aussi souvent avec {c1b} qu’avec {c1a} : la mise n’apprend rien sur sa carte. | Before the bet: {prior}. After the bet: {post}. P1 bets as often with the {c1b} as with the {c1a}: the bet teaches nothing about its card. |
| `tour.m2.s1.title` | Un historique simulé | A simulated history |
| `tour.m2.s1.text` | J1 a un profil exploitable ; J2 a joué des donnes. Vous parcourez l’historique, y compris les mains où la carte de J1 reste cachée. | P1 has an exploitable profile; P2 played some deals. You browse the history, including the hands where P1’s card stays hidden. |
| `tour.m2.s1.target` | l’historique des donnes | the deal history |
| `tour.m2.s2.title` | Une main à carte cachée | A hand with a hidden card |
| `tour.m2.s2.text` | Quand une main se termine sans abattage, la carte de J1 n’est pas montrée. L’étape E la découpe en cartes possibles, pondérées. | When a hand ends without a showdown, P1’s card is not shown. The E step splits it into possible cards, weighted. |
| `tour.m2.s2.target` | le panneau de l’étape E | the E-step panel |
| `tour.m2.s3.title` | Devinez : la courbe de l’EM | Guess: the EM curve |
| `tour.m2.s3.target` | la courbe de log-vraisemblance | the log-likelihood curve |
| `tour.m2.s4.title` | Naïf contre EM, puis le match | Naive against EM, then the match |
| `tour.m2.s4.text` | La table compare le naïf, l’EM et la vraie CPD ; plus bas, le match joue la meilleure réponse à la CPD estimée sur les mêmes donnes. | The table compares naive, EM and the true CPD; further down, the match plays the best response to the estimated CPD on the same deals. |
| `tour.m2.s4.target` | la table de comparaison | the comparison table |
| `tour.m2.q` | L’EM corrige ses estimations à chaque itération. Que devient la log-vraisemblance observée, itération après itération ? | EM corrects its estimates at each iteration. What happens to the observed log-likelihood, iteration after iteration? |
| `tour.m2.o.up` | Elle ne baisse jamais : elle monte, puis se stabilise. | It never drops: it rises, then levels off. |
| `tour.m2.o.down` | Elle baisse jusqu’à se stabiliser. | It drops until it levels off. |
| `tour.m2.o.zigzag` | Elle monte et descend sans règle. | It goes up and down with no rule. |
| `tour.m2.o.seed` | Elle dépend entièrement de la graine. | It depends entirely on the seed. |
| `tour.m2.a.up` | Sur cet historique, elle passe de {first} à {last} en {it} itérations, sans jamais baisser. C’est une propriété de l’EM : chaque itération améliore la vraisemblance observée ou la laisse égale. | On this history, it goes from {first} to {last} in {it} iterations, never dropping. This is a property of EM: each iteration improves the observed likelihood or leaves it equal. |
| `tour.m2.a.other` | Sur cet historique, elle passe de {first} à {last} en {it} itérations. | On this history, it goes from {first} to {last} in {it} iterations. |
| `tour.m3.s1.title` | Un J1 caché et votre prior | A hidden P1 and your prior |
| `tour.m3.s1.text` | Un J1 a été tiré au hasard et vous ne le voyez pas. Vous choisissez ce que vous croyez de lui : c’est le prior. | A P1 was drawn at random and you cannot see it. You choose what you believe about it: this is the prior. |
| `tour.m3.s1.target` | le choix du prior | the choice of the prior |
| `tour.m3.s2.title` | Devinez : le posterior après quelques mains | Guess: the posterior after a few hands |
| `tour.m3.s2.target` | la table du posterior | the posterior table |
| `tour.m3.s3.title` | Exact ou approché | Exact or approximate |
| `tour.m3.s3.text` | Chaque nombre du posterior porte sa méthode : « exact » ou « approché (Gibbs) ». Aucune approximation n’est présentée comme exacte. | Every posterior number carries its method: “exact” or “approximate (Gibbs)”. No approximation is presented as exact. |
| `tour.m3.s3.target` | le panneau de méthode | the method panel |
| `tour.m3.s4.title` | À vous de jouer J2 | Your turn to play P2 |
| `tour.m3.s4.text` | À l’étape 2, vous jouez J2 contre le même J1. Les valeurs des actions sont des descriptions du posterior, pas des conseils. | In step 2, you play P2 against the same P1. The action values describe the posterior; they are not advice. |
| `tour.m3.s4.target` | la main en cours | the current hand |
| `tour.m3.s5.title` | Cinq agents face au même J1 | Five agents against the same P1 |
| `tour.m3.s5.text` | Les agents jouent vos donnes. Comparez-vous à eux à votre rythme, et révélez J1 quand vous le décidez. | The agents play your deals. Compare yourself with them at your own pace, and reveal P1 when you decide. |
| `tour.m3.s5.target` | la section Agents | the Agents section |
| `tour.m3.q` | Le lecteur de l’étape 1 passe de la main 0 à la main {n}. Avec votre prior, que deviennent les intervalles à {level} des six paramètres ? | The step 1 player goes from hand 0 to hand {n}. With your prior, what happens to the {level} intervals of the six parameters? |
| `tour.m3.o.all` | Les six rétrécissent. | All six shrink. |
| `tour.m3.o.some` | Certains rétrécissent, d’autres non. | Some shrink, others do not. |
| `tour.m3.o.none` | Aucun ne bouge : le prior pèse plus que les mains. | None moves: the prior weighs more than the hands. |
| `tour.m3.a.all` | Les six intervalles ont rétréci en {n} mains : chaque paramètre a eu des mains où apprendre. | All six intervals shrank in {n} hands: every parameter had hands to learn from. |
| `tour.m3.a.some` | {k} intervalles sur {total} ont rétréci en {n} mains. Un paramètre φ n’apprend que dans une main où J1 a checké puis où J2 a misé : sans cette occasion, son intervalle ne bouge pas. | {k} intervals out of {total} shrank in {n} hands. A φ parameter only learns in a hand where P1 checked and then P2 bet: without that chance, its interval does not move. |
| `tour.m3.a.none` | Aucun intervalle n’a rétréci en {n} mains : le posterior n’a pas encore eu d’occasion d’apprendre. | No interval shrank in {n} hands: the posterior has not had a chance to learn yet. |

Notes de copie :
- `{moves}` est construit par le code à partir des clés `action.*` séparées par « › » ; `{agent}`, `{action}`, `{c2}`, `{c1a}`, `{c1b}`, `{prior}` (nom du prior, clés `live.prior.*`), `{base}` (nom court de la règle gloutonne de l’ε-glouton), `{metric}` viennent de clés existantes ; `{u}`, `{eps}`, `{v1}`, `{v2}`, `{bonus}`, `{gain}`, `{first}`, `{last}`, `{post}`, `{prior}` des devinettes sont des chaînes produites par `formatFloat` (avec son « ≈ ») ou par `Frac` en texte, jamais composées dans un dictionnaire ; `{h}`, `{n}`, `{k}`, `{lo}`, `{hi}`, `{level}`, `{m}`, `{it}`, `{total}` viennent du moteur ou de constantes exportées ; **`{v1}` et `{v2}` portent la marque de leur nature** (les nombres insérés dans une phrase d’agent sont rendus par les mêmes composants que dans la table, la phrase est un gabarit à emplacements composants).
- **Les bonnes réponses des trois devinettes sont calculées, jamais écrites** : `answerOf(module)` renvoie l’option (`up`/`down`/`same` ; `up`/`other` ; `all`/`some`/`none`) par comparaison des nombres du moteur ; la clé `tour.mX.a.*` correspondante donne la justification. Les options et leur ordre sont **fixes** (déterministes, testables) ; `tour.m1.o.sure` et `tour.m2.o.down/zigzag/seed`, `tour.m3.o.none` sont des distracteurs que le test vérifie **faux** pour l’état préparé.
- `agents.a.*.rule` pour l’agent VOI et `agents.horizon.def`, `agents.explore.def` sont **provisoires** : la recherche les reformule, le contrat n’en change pas la forme.
- **Termes interdits** (test de copie sur `fr.ts` et `en.ts`, insensible à la casse et aux accords) dans **toutes les clés `agents.*`**, `tour.m3.*` et `tour.m3.q` : français « meilleur », « meilleure », « recommandé », « conseillé », « conseil » (sauf la négation « pas des conseils » / « not advice », seule exception admise, testée au mot près), « optimal », « indifférent » ; anglais « best », « recommended », « advised », « advice », « optimal ». **Allowlist explicite** : `agents.oracle.label`, `agents.oracle.zero`, `agents.regret.title`, `agents.regret.def`, `agents.regret.alt` (la « meilleure réponse au vrai J1 » est la définition du regret, D-07), qui **ne sont rendues qu’après « Révéler J1 »** (test). Les phrases disent « plus grande valeur », « plus haute », « l’emporte ».
- `agents.diff.banner` et `agents.diff.same` : **une clé par état** ; `banner` seulement si les deux gloutons jouent des actions différentes (calculé par le moteur), jamais une phrase conditionnelle unique. De même `agents.why.eps.explore` / `.exploit` et `agents.why.voi.explore` / `.exploit`.

---

## Information cachée (D-06) : ce que `#agents` montre, et quand

**Règle de masquage `AGENT_MASK_POLICY = 'strict'` (A-02).** Le moteur renvoie, pour chaque agent, `d` = la **première main où l’agent a vu une carte de J1 que l’apprenant n’a pas vue** (par exemple : l’agent a suivi, l’abattage a montré la carte, l’apprenant s’était couché), ou `null` s’il n’y en a pas eu. Avant « Révéler J1 » :

| Donnée | Visible | Masqué (`MaskedValue`) |
|--------|---------|------------------------|
| Règle, nom, réglages (ε, horizon), méthode du posterior | toujours | jamais |
| Action jouée, valeurs, phrase, tirage ε, tirage de Thompson d’un agent à la main `k` | `d = null` ou `k ≤ d` (le posterior d’avant la main `d` ne dépend pas de la carte vue en `d`) | `k > d` : raison `agents.masked.unseen` |
| Gain d’une main et gain cumulé d’un agent, nombre de coups d’exploration | `d = null` ou `k < d` | `k ≥ d` : le gain de la main `d` contient l’abattage ; raison `agents.masked.gain` |
| Regret (main, cumulé), gain de l’oracle, tout `data-source="oracle"` | **jamais** | toujours : raison `agents.masked.reveal` |
| Votre gain, votre action | toujours | jamais |
| Votre regret | jamais | toujours |
| Moyenne sur de nombreux J1 (autres J1 : aucune carte de votre J1) | toujours | seulement « votre regret » dans les graphiques et la table |

- **Après « Révéler J1 »** : tout est visible ; la révélation est à sens unique (phase 4) ; `lv-reveal-agents` est une troisième instance du **même** état.
- **L’interface ne calcule pas `d`** : elle lit des drapeaux `masked` et leur raison fournis par le moteur avec chaque donnée. **Assouplir la règle (recherche) ne change aucun composant** : seuls les drapeaux changent. **Si la recherche prouve qu’une règle plus fine ne fuit rien, elle la propose avec la preuve ; sans preuve, la règle stricte reste.**
- **Test métamorphique (obligatoire)** : avant la révélation, remplacer la carte cachée de J1 dans une main où l’apprenant ne l’a pas vue **ne change ni le texte ni les attributs d’aucun nœud de `#agents`** hors des `MaskedValue` (comparaison du DOM). Le DOM masqué ne contient **ni nombre, ni `data-value`, ni `aria-label` dérivé de la donnée masquée**, ni la carte, ni la raison autre que le texte traduit.
- **Conséquence d’usage assumée** : avec la règle stricte, un apprenant qui se couche tôt voit vite les agents se masquer avant la révélation. Le bloc masqué dit pourquoi et propose « Révéler J1 » (`agents.reveal.hint`) ; la moyenne sur de nombreux J1 reste entièrement lisible sans révéler. **[recherche]** Mesurer la proportion de mains masquées avant la révélation et chercher une règle plus fine **prouvée**.

---

## Définitions affichées (ce que chaque nombre veut dire)

Ces définitions sont le contrat entre le moteur et la copie : les phrases ci-dessus ne disent **que** cela. Les définitions mathématiques exactes (VOI, regret) sont fixées par la recherche ; ce tableau fixe **ce que l’écran affiche**.

| Objet | Définition affichée | Nature | Marque |
|-------|--------------------|--------|--------|
| Valeur d’une action pour l’agent plug-in | gain net moyen de J2 pour cette action si J1 jouait la **CPD moyenne a posteriori de cet agent** | `PosteriorNumber` | méthode du posterior de cet agent |
| Valeur d’une action pour l’agent bayésien | **espérance prédictive** de cette valeur sous le posterior de cet agent (distincte de la précédente, D-14) | `PosteriorNumber` | idem, ou `sampled` si estimée par tirages (D-13) |
| Valeur de l’ε-glouton | celle de sa règle gloutonne `{base}` ; le tirage `u` et, si l’agent explore, l’action tirée sont des **tirages de la règle** | `PosteriorNumber` + `DrawNumber` | idem + ticket |
| Valeur de Thompson | gain net moyen de J2 pour cette action si J1 jouait **la CPD tirée** (six probabilités tirées dans le posterior de l’agent, une seule fois par main) | `DrawNumber` | ticket |
| Valeur VOI | valeur immédiate (au sens plug-in ou prédictif, **[recherche]**) + **bonus d’information** à l’horizon `{h}` ; les trois colonnes s’affichent | `PosteriorNumber` | méthode renvoyée avec chaque nombre |
| Action jouée, coup d’exploration | action jouée par l’agent à la main ; exploration : voir `agents.explore.def` **[recherche]** | mot, effectif | sans objet |
| Gain d’une main, gain cumulé | entiers du jeu (gains nets de J2, ante comprise) | `Frac signed` | aucune |
| Regret d’une main | `V*(main) − V(coup joué)` : espérance de gain de la meilleure réponse au vrai J1 (sachant la carte de J2 et le coup de J1) moins celle du coup joué ; ≥ 0 ; **pseudo-espéré, à nombres aléatoires communs** | `OracleNumber` | badge `agents.regret.kind` |
| Regret cumulé | somme des regrets de main ; **croissant au sens large** (test) ; zéro = oracle | `OracleNumber` | idem |
| Moyenne sur de nombreux J1 | moyenne, à chaque main, du gain ou du regret cumulé d’un agent sur `{n}` J1 tirés de la loi de génération | `SimNumber` | `sampled` |
| Dispersion entre J1 | centiles `{lo}` et `{hi}` (5 et 95, D-10) de la même grandeur | `SimNumber` | `sampled` |
| Incertitude sur la moyenne | intervalle à 95 % de la moyenne (méthode de calcul fixée par la recherche) ; absent (`null`, `est.nodata`) si moins de deux J1 | `SimNumber` | `sampled` |

---

## Composants et interactions

### Page et ordre de lecture **[contexte, hypothèse]**

Ordre vertical : bandeau → `<h1>` → navigation globale → `#regles` → `#main-jouable` → `#reseau` → `#calculateur` → `#inference` → `#estimation` → `#match` → `#apprentissage` → `#jouer-j2` → **`#agents`** (nouveau). La navigation globale gagne un lien : `nav.agents` (`#agents`). **L’ancre est publique et stable.** Les trois encarts de visite sont les **premiers éléments** de `#calculateur`, `#estimation` et `#apprentissage`, juste sous le `<h2>` et son `lead`, avant tout réglage (A-03).

`<section id="agents" aria-labelledby>` : `<h2>` `agents.title`, `agents.lead`, `agents.after`, navigation interne (`<nav aria-label=agents.nav.aria>`, ancres 44 px, passage à la ligne, jamais de défilement horizontal), puis trois sous-sections `<section id>` avec un `<h3>` : **`#agents-why`** (`agents.why.title` : curseur, bandeau de différence, cinq cartes), **`#agents-gain`** (`agents.gain.title` : séries, deux graphiques, table, révélation) et **`#agents-moyenne`** (`agents.avg.title` : réglage, calcul, cinq graphiques, table). Séparée de `#jouer-j2` par 48 px (≥ 640 px) ou 32 px et un filet de 1 px `--border`.

**Point focal par sous-section** : `#agents-why`, la **phrase de chaque carte** (Body, sous le tableau de valeurs) ; `#agents-gain`, `ag-regret-you` (Display 28/600, « Votre regret cumulé ») après la révélation, sinon le bloc masqué et son bouton « Révéler J1 » ; `#agents-moyenne`, la **colonne « Moyenne sur les J1 »** de la table (16/600).

**État propre** : `web/src/state/agents.svelte.ts` (mains jouées par agent, posterior de chaque agent, drapeaux de masquage, curseur `agents.cursor`, séries cochées, grandeur de la moyenne, résultat de la moyenne et son réglage de calcul, calcul en cours) et `web/src/state/tour.svelte.ts` (par module : ouvert, étape, réponse, vérifiée, réglage antérieur mémorisé). **Les deux lisent `live`, `liveplay` et les moteurs, et n’écrivent dans `live` / `liveplay` que par les fonctions déjà publiques** (la visite : `moveLivePlayer`, jamais `revealLive`). **La bascule de langue ne remonte aucun composant et conserve tout** : visite ouverte, étape, réponse, curseur, séries, moyenne en cours (WEB-02). Pas d’état dans l’URL.

**Valeurs par défaut** : curseur « au dernier » (suit la dernière main jouée par tous les agents tant que l’apprenant ne l’a pas déplacé) ; **toutes les séries cochées sauf l’oracle** ; grandeur de la moyenne « Gain cumulé » ; horizon VOI = la **valeur médiane** de `VOI_HORIZONS` ; aucune moyenne calculée ; visite ouverte à la première venue (A-04).

**Flux aléatoires séparés [contexte D-02, D-12, plan]** : sur le modèle de `streamRng` et `deriveSeed`, des flux dérivés de la graine du module 3, **un par agent aléatoire et par usage** (`agentEps`, `agentTs`, `agentVoi` si le VOI tire, `avg` pour la moyenne, un sous-flux par J1 de la moyenne). **Les donnes des agents sont celles du flux `play` de l’apprenant** (nombres aléatoires communs, D-02) : changer ε-glouton, Thompson ou l’horizon **ne change ni les donnes ni les autres agents** (test). Le plan mesure le recouvrement des flux (IN-01 de la phase 3) et écrit « distincts », jamais « indépendants ».

**Verrou [contexte D-19 de la phase 4]** : l’horizon VOI **n’est pas verrouillé** par la partie (A-09). Le prior, la graine, le lecteur de l’étape 1 restent verrouillés comme en phase 4 ; les agents n’ajoutent aucun verrou.

### `AgentCard` (`#agents-why`, LIVE-07, LIVE-08, D-03, D-05)

Cinq `<article aria-labelledby>` sur `--panel` (rayon 8 px, padding 16 px), **dans l’ordre fixe** : plug-in, bayésien, ε-glouton, Thompson, valeur de l’information (**jamais triés** par gain ni par regret). Contenu, dans cet ordre :

1. `<h4>` Label 14/600 : nom (`agents.a.*.name`) ; à droite la `MethodBadge` pleine du posterior **de cet agent à la main affichée** (`agents.method.line` précède son texte pour l’agent) ;
2. la **règle** (`agents.a.*.rule`, 14/400) ;
3. le **réglage** : ε-glouton, `agents.eps.fixed` + `agents.eps.note` ; valeur de l’information, **`HorizonPicker`** et `agents.horizon.def` ; les trois autres, `agents.setting.none` (texte, sans cadre) ;
4. **état vide** (aucune main jouée) : `agents.empty.title` seule, **partagée** par les cinq cartes via le bandeau supérieur (une seule fois) ; les règles et les réglages restent visibles ;
5. à partir de la première main : `agents.why.hand` (carte de J2 et coups), puis **`AgentValueTable`** (`ag-vals-{agent}`), puis la **phrase** (`agents.why.*`, Body 16/400, point focal), puis `agents.hand.gain` (`Frac signed`, masqué selon la règle), puis `agents.explore.count` (effectif ; `agents.explore.def` en note, une fois par sous-section) ;
6. pour **ε-glouton** et **Thompson** : `DrawDisclosure` (bouton `ag-draw-toggle-{agent}`, `aria-expanded`, **repliée par défaut**, 44 px) ; elle montre `agents.draw.eps` + `agents.draw.eps.act` pour l’ε-glouton, la table `agents.draw.ts.caption` (six lignes `θ_V`… `φ_R`, `DrawNumber`) pour Thompson, et `agents.draw.note` ;
7. **Carte masquée** (selon « Information cachée ») : les points 5 et 6 sont **remplacés** par un bloc `MaskedValue` (icône œil barré + `agents.masked.unseen` avec `{k}` = `d`, **sans** nombre) et le bouton `lv-reveal-agents` n’est **pas** répété dans chaque carte (un seul, dans `#agents-gain`, avec `agents.reveal.hint` en renvoi). Les points 1 à 3 restent visibles.

**`AgentValueTable`** : colonnes `agents.col.action` puis les colonnes propres à l’agent (plug-in : `agents.val.plugin` ; bayésien : `agents.val.bayes` ; ε-glouton : `agents.val.base` ; Thompson : `agents.val.ts` ; VOI : `agents.val.voi.now`, `agents.val.voi.bonus`, `agents.val.voi.total`), `<caption>` `agents.val.caption`. **Lignes dans l’ordre des coups légaux de J2** (comme `ActionValueCard`), **jamais triées par valeur**. La ligne de l’action **jouée par l’agent** porte une **bordure gauche 3 px `--text`** et le mot `agents.played` (texte + icône coche) : c’est une description de ce que l’agent a fait, pas une recommandation ; **aucun gras, aucune couleur, aucun fond**. En-tête de colonne : `MethodBadge` pleine de la méthode du posterior de l’agent (ou ticket pour Thompson). Valeur absente : `est.nodata`, jamais 0. Région défilante si besoin (390 px), première colonne collante.

**Bandeau de différence** (`ag-diff`, en tête de `#agents-why`, une seule fois) : `agents.diff.banner` ou `agents.diff.same` selon le calcul du moteur (D-14) ; **masqué** (`MaskedValue`) si l’un des deux gloutons est masqué.

**Curseur** (`HandCursor`, `ag-scrub`) : `<input type="range">` natif de 0 à `n` (n = nombre de mains terminées par tous les agents), 44 px, texte `agents.cursor.at`, Début et Fin, flèches ; **le même état est lié à trois instances** (en tête de `#agents-why`, de `#agents-gain` et de `#agents-moyenne`, `data-testid` `ag-scrub-why`, `ag-scrub-gain`, `ag-scrub-avg`) : les déplacer en un point en déplace les deux autres, sans confusion. Pas de lecture automatique. Quand les agents sont en retard : `agents.lag`, plage limitée aux mains calculées.

**`HorizonPicker`** (`ag-horizon`) : fieldset `agents.horizon.group`, pastilles radio 44 px `ag-horizon-{h}` (libellé `agents.horizon.option`, `{h}` ∈ `VOI_HORIZONS`, **aucune lecture libre** d’un nombre), `agents.horizon.note` dessous. **L’horizon est affiché partout où l’agent apparaît** : carte, étiquette de série (`agents.a.voi.short.h`), légende, table, `agents.avg.at`. **Pas d’agent VOI sans horizon explicite** (test : aucune occurrence du nom de l’agent sans `{h}`). Changer l’horizon : l’agent VOI rejoue vos mains depuis le début par lots interruptibles, sa carte passe en `aria-busy` avec `<progress>` déterminé, annonce `agents.horizon.changed` (une seule), la moyenne devient **périmée** pour cet agent (`agents.avg.stale.horizon`).

### `#agents-gain` : `AgentCurve`, `SeriesToggles`, `AgentTable`

- **Premier bloc** : `RevealPanel` (`lv-reveal-agents`) avec `agents.reveal.hint` si J1 n’est pas révélé (**≥ 24 px** de tout autre contrôle) ; sinon `live.reveal.done`.
- **`SeriesToggles`** (`ag-series`) : fieldset `agents.series.group`, une case à cocher 44 px par série (`ag-series-{id}`), pictogramme identique à la légende, mot du style (`agents.style.*`, `live.style.you`). **Aucune série cochée** : `agents.series.none`, aucun tracé. L’oracle n’apparaît dans la liste **qu’après la révélation**.
- **`AgentCurve`** (`ag-curve-gain`, `ag-curve-regret`, `viewBox 0 0 360 264`, un composant, prop `metric`) : **deux graphiques empilés** (gain, regret), chacun avec titre, `alt`, légende HTML, curseur `ag-scrub-gain` partagé. **Gain** (`agents.gain.alt`) : abscisse = main (entiers), ordonnée = gain cumulé entier ; **chaque série d’agent est tracée jusqu’à `d − 1` avant la révélation** (puis interrompue, avec le mot `agents.masked.short` en étiquette), **« Vous » toujours entière**. **Regret** : **graphique remplacé** par le bloc `agents.regret.hidden` + `agents.oracle.zero` tant que J1 n’est pas révélé (comme `live.gain.nash.hidden` en phase 4 : ni série, ni trait, ni étiquette, ni entrée de légende, ni `alt` des séries masquées) ; après la révélation : sept séries (l’oracle n’en fait pas partie, il est la ligne de zéro, étiquetée `agents.oracle.label`), regret ≥ 0, croissant au sens large, ligne de zéro 1 px `--border-strong`. Trait vertical 3 px `--accent` + disque à la main du curseur. Échelle de l’axe des mains par `HAND_AXIS_STEPS` (fonction pure de la longueur) ; `envelope` borne le tracé aux longues parties.
- **Valeur focale `ag-regret-you`** : « Votre regret cumulé » (`agents.regret.you`) à la main du curseur, `OracleNumber` en Display 28/600 sur `--panel`, `role="status"` `aria-live="polite"` ; jamais coloré. Avant la révélation : à sa place le texte `agents.masked.reveal` (Body, icône œil barré).
- **`AgentTable`** (`ag-table`, `agents.table.caption`, **l’équivalent des deux graphiques à la main du curseur**, toujours visible sous le curseur) : six lignes, **« Vous » en premier** puis les cinq agents dans l’ordre fixe, **un filet de 2 px sous « Vous »**, **sans tri**. Colonnes : `agents.col.agent` (nom + horizon pour VOI), `agents.col.gain` (`Frac signed`, 16/600, **colonne focale**), `agents.col.regret` (`OracleNumber`), `agents.col.explore` (effectif). Cellules masquées : `MaskedValue` avec `agents.masked.short`. En-têtes de colonnes `scope="col"`, noms d’agent `scope="row"`. Note `agents.regret.def` (rendue **seulement après la révélation**, sinon `agents.masked.reveal`) et `agents.regret.kind.note`.
- `data-testid` : `ag-reveal` (région du bouton), `lv-reveal-agents`, `ag-series-{id}`, `ag-curve-gain`, `ag-curve-regret`, `ag-regret-you`, `ag-table`, `ag-row-{id}`, `ag-cell-{id}-{gain|regret|explore}` (avec `data-source`, `data-value`).

### `#agents-moyenne` : `AveragePanel`, `AverageBand`, `AverageTable`

- **Réglage et calcul** (`ag-avg-panel`) : `agents.avg.lead` ; pastilles de grandeur (`ag-avg-metric-gain`, `ag-avg-metric-regret`, 44 px, `agents.avg.metric.group`) ; bouton `ag-avg-run` (neutre, `agents.avg.run`, `{n}` = `AVG_J1_COUNT`) ; **désactivé** (`aria-disabled`, texte `agents.avg.need`) tant qu’aucune main n’est jouée à l’étape 2. Pendant le calcul : `aria-busy` sur le panneau, `<progress>` déterminé (`agents.avg.running`), `ag-avg-cancel` (`est.rep.cancel`), le focus passe au bouton d’arrêt au lancement et revient sur `ag-avg-run` à la fin ; arrêté : résultats **partiels étiquetés** (`agents.avg.stopped`, A-10). Le calcul **ne gèle pas la page** (lots, `batches.ts`) ; **aucune lecture automatique**, la moyenne ne se lance jamais seule.
- **Ligne de provenance** (`ag-avg-at`) : `agents.avg.at` (n J1, mains, prior, horizon) ; **état périmé** : `agents.avg.stale.hands` ou `agents.avg.stale.horizon` (icône + texte neutres, **les courbes restent affichées avec leur réglage nommé**, jamais une moyenne d’un autre réglage sans le dire) ; `agents.avg.capped` si le calcul est plafonné **[recherche]** ; `agents.avg.prior.spec` ou `agents.avg.prior.other` selon le prior choisi (une clé par état).
- **Cinq `AverageBand`** (`ag-avgband-{agent}`, `viewBox 0 0 360 192`) en **petits multiples**, ordre fixe des agents, grille à une colonne (< 960 px) ou deux (≥ 960 px, `grid-auto-flow: row`), même axe des mains et **même échelle verticale pour les cinq** (la comparaison est le but), titre `agents.avg.chart.title`, `MethodBadge` `sampled` dans le coin, `alt` `agents.avg.alt`. Dans chaque graphique : moyenne, **bande claire** (dispersion), **bande foncée** (incertitude sur la moyenne), et **la courbe de l’apprenant** (3 px + disques, identique dans les cinq). **Grandeur « regret »** : la courbe de l’apprenant est **absente avant la révélation** (le reste s’affiche), avec le texte `agents.masked.reveal` sous le premier graphique. Légende HTML unique sous les cinq (`agents.legend.mean`, `.spread`, `.ci`, `.you`, pictogrammes identiques), puis `agents.method.sampled.avg`, `agents.avg.band.note`, `agents.avg.caveat`.
- **`AverageTable`** (`ag-avg-table`, `agents.avg.table.caption`, **l’équivalent des cinq graphiques à la main du curseur**) : une ligne par agent (**sans tri**), puis la ligne « Votre partie » séparée par un filet de 2 px ; colonnes `agents.col.agent`, `agents.avg.col.mean` (16/600, colonne focale), `agents.avg.col.ci`, `agents.avg.col.spread`. `SimNumber` partout (marque `sampled` sur chaque nombre et `MethodBadge` pleine dans l’en-tête). La ligne « Votre partie » : gain en `Frac signed` ; regret en `OracleNumber` après la révélation, `MaskedValue` avant.
- **Spécifique voulu** : voir qu’un horizon VOI long pousse à explorer, qu’un horizon court pousse à exploiter, que la moyenne peut distinguer deux agents sans que l’écart existe sur chaque J1, et l’effet d’un prior faux : couverts par la colonne `agents.col.explore`, les deux bandes, `agents.avg.prior.*` et le recalcul après un changement d’horizon.
- `data-testid` : `ag-avg-panel`, `ag-avg-run`, `ag-avg-cancel`, `ag-avg-progress`, `ag-avg-metric-{gain|regret}`, `ag-avg-at`, `ag-avg-stale`, `ag-avgband-{agent}`, `ag-avg-table`, `ag-avg-cell-{agent}-{mean|ci|spread}` (avec `data-source="simulation"`, `data-method="sampled"`).

### `GuidedTour` (WEB-09, D-15 à D-18)

- **Encart repliable** `<section class="tour" aria-labelledby>` sur `--surface`, bordure 2 px `--border-strong`, rayon 8 px, padding 16 px, **pas de modale, pas de calque, aucune trappe de focus**, en tête du module, **au-dessus du bac à sable** qui reste intégralement utilisable en dessous. `data-testid` : `tour-m1`, `tour-m2`, `tour-m3` (région), `tour-toggle-{m}`, `tour-step-{m}`, `tour-prev-{m}`, `tour-next-{m}`, `tour-goto-{m}`, `tour-restore-{m}`, `tour-guess-{m}`, `tour-option-{m}-{id}`, `tour-check-{m}`, `tour-retry-{m}`, `tour-status-{m}`.
- **En-tête** : icône boussole, `<h3>` `tour.title` (16/600), `tour.step` (« Étape k sur n », texte, pas de pastilles colorées), bouton de bascule `aria-expanded` + `aria-controls` : `tour.toggle.hide` ouvert, **`tour.toggle.show` replié** (« Revoir la visite »). Replié : seuls l’en-tête et la bascule sont visibles.
- **Ouverture** : **ouverte à la première venue, repliée ensuite** (D-17, A-04) ; la clé de `localStorage` (une par module) est écrite à la première ouverture ; lecture et écriture dans `try/catch` : indisponible → ouverte à chaque venue, sans message. **[plan]** Lire `localStorage` **avant le premier rendu** : aucun clignotement ouvert → replié. `tour.privacy` en pied d’encart (14/400).
- **Étape** (3 à 5 par module : 4, 4 et 5) : `<h4>` titre (16/600), texte (Body), puis, si l’étape en a une, la **question** (voir `GuessQuestion`) ; **lien d’ancre** `tour-goto-{m}` « Aller à : {target} » (accent n° 6, 44 px) vers l’élément ; **surbrillance** `data-tour-target="true"` posée sur l’élément cible (contour pointillé 3 px `--accent`, accent n° 15) **tant que l’étape est affichée**, retirée au changement d’étape, au repli et à la fin ; **aucun nouvel élément n’est inséré à côté de la cible** (pas de bulle flottante : elle déborderait à 390 px). Un seul élément en surbrillance à la fois.
- **Navigation** : « Précédent » (neutre, `aria-disabled` à la première étape), **« Suivant » primaire** (accent n° 5), « Terminer la visite » à la dernière étape (même bouton, même place), qui **replie l’encart**, annonce `tour.done` et rend le focus au bouton de bascule. **Échap replie la visite** et rend le focus à la bascule ; aucune autre touche capturée. Le focus **reste sur le bouton cliqué** à chaque changement d’étape ; le changement est annoncé dans la zone de statut de la visite (`role="status"`, `tour-status-{m}`) : « Étape k sur n : {titre} », **une seule annonce par changement**.
- **Réglage de la page par une étape (D-18, A-05)** : **avant** la première étape qui règle la page, l’encart affiche `tour.prep.notice` (la liste des changements, construite par le code) ; la visite **mémorise le réglage antérieur** et affiche **`tour-restore-{m}`** (« Rétablir mon réglage d’avant la visite », neutre) tant que la visite est ouverte ; à la fin ou en quittant, **l’apprenant garde la page telle quelle** (`tour.done`). Ce qu’elle règle : module 1, la carte de J2, le coup de J1, J1 = Nash (`tour.prep.m1`) ; module 2, la donne affichée de l’historique, une main à carte cachée (`tour.prep.m2`) ; module 3, **seulement la position du lecteur de l’étape 1** (`tour.prep.m3`), **jamais la graine, le prior ni la révélation** (A-12).
- **Partie en cours (module 3)** : si une décision a été jouée (étape 2 verrouillée), la visite **ne règle rien** (`tour.locked` en tête), lit la page telle qu’elle est, et la question de l’étape 2 est **remplacée** par `tour.guess.locked`. Aucune main jouée n’est effacée par une visite.
- Le texte des visites ne contient **aucun nombre du jeu** (les nombres des justifications viennent du moteur) ; chaque étape est vérifiable par un test qui **rend la page** et trouve la cible.

### `GuessQuestion` (« devinez avant de voir », D-16)

- `<fieldset>` `tour-guess-{m}` : `<legend>` `tour.guess.legend` (Label 14/600) + la question (`tour.mX.q`, Body), **trois ou quatre** options (radios natifs, `tour-option-{m}-{id}`, **ligne entière cliquable de 44 px**, ordre **fixe**). Flèches pour naviguer ; Espace coche. **Aucune option n’est pré-cochée.**
- **« Voir le calcul »** (`tour-check-{m}`, neutre) : `aria-disabled` + `tour.guess.pick` tant qu’aucune option n’est cochée. Au clic : les radios sont **verrouillées** (`aria-disabled`) ; **chaque option reçoit son texte** (`tour.guess.yours` sur l’option cochée, `tour.guess.right` sur la bonne, icône croix ou coche, **jamais la couleur seule**) ; `tour.guess.match` ou `tour.guess.miss` ; puis la **justification calculée** (`tour.mX.a.*`) avec les nombres exacts de la page (`Frac`, `formatFloat`) ; **la cible de l’étape reste en surbrillance** : l’apprenant voit le calcul réel à l’écran. **Pas de score, pas de série, pas de classement** (aucune gamification).
- `tour-retry-{m}` « Changer de réponse » déverrouille et efface le retour. Une seule annonce (`role="status"`) : la phrase `match` ou `miss`.
- **La bonne réponse est calculée** par `answerOf(module)` à partir des **nombres du moteur sur l’état préparé** (A-11) : module 1 compare `P(c1b | mise)` à `P(c1b)` (exacts, `Frac`) ; module 2 vérifie que la trace de log-vraisemblance **ne baisse jamais** (tolérance numérique du moteur) ; module 3 compte, parmi les six paramètres, ceux dont la largeur de l’intervalle à `CREDIBLE_LEVEL` baisse **strictement** entre la main 0 et la main `n`. Aucune de ces trois réponses **ne lit ni ne dévoile la carte cachée ni la vraie CPD de J1**.

### Disposition

- **< 960 px**, une colonne. `#agents` : introduction, curseur, bandeau de différence, cinq cartes (une par ligne), `#agents-gain` (révélation, séries, gain, regret, table), `#agents-moyenne` (réglage, provenance, cinq graphiques, légende, table). Les boutons de visite passent à la ligne ; les options de réponse s’empilent.
- **≥ 960 px** : `#agents-why` : **grille de deux colonnes** `minmax(0, 1fr) / minmax(0, 1fr)` pour les cinq cartes (`grid-auto-flow: row`, **l’ordre du DOM est l’ordre des agents**, la sixième case reste vide) ; `#agents-gain` : séries et courbes à gauche (`7fr`), table et valeur focale à droite (`5fr`), écart de colonnes 32 px ; `#agents-moyenne` : panneau pleine largeur, puis **deux colonnes** de graphiques, table pleine largeur. **Jamais trois colonnes** (une carte ou un graphique de moins de 360 px rendrait le texte SVG inférieur à 14 px). Aucun élément collant en plus du bandeau.
- **390 px** : une colonne ; tables défilantes (première colonne collante) ; `scrollWidth ≤ innerWidth` de la page (l’e2e mobile est étendu) ; la visite tient dans la largeur, texte et boutons à la ligne ; aucun contour de surbrillance ne déborde (marge latérale de 16 px ≥ décalage 4 px + trait 3 px).

### Mouvement (WEB-08) **[phase 2]**

Détection et règles inchangées. **Aucun calcul animé nouveau** : ni les agents, ni la moyenne, ni la visite ne sont des animations. Les cartes, courbes, bandes et tables changent d’état **instantanément** ; la visite change d’étape sans transition ; les barres `<progress>` du rattrapage des agents et de la moyenne sont **déterminées** (valeur réelle), sans motif animé. Transitions CSS héritées de 120 ms (fond, bordure) seulement. En mouvement réduit, rien ne change.

### Clavier et lecteurs d’écran (WEB-08)

- Éléments natifs partout. **Ordre de tabulation = ordre de lecture**, aucun `tabindex` positif. `#agents-why` : curseur → pastilles d’horizon → bascules de tirage (ε-glouton, Thompson) → régions de table. `#agents-gain` : « Révéler J1 » → cases des séries → curseur → région de la table. `#agents-moyenne` : grandeur → « Calculer la moyenne » (→ « Arrêter le calcul » pendant un calcul) → curseur → région de la table. Visite : bascule → texte de l’étape → question → « Voir le calcul » → lien « Aller à… » → Précédent → Suivant → « Rétablir… ».
- Touches : Espace et Entrée activent boutons, cases et pastilles ; flèches pour pastilles radio, options de réponse et curseurs ; Début et Fin pour les curseurs ; **Échap replie la visite** (et seulement elle) ; Échap annule toujours la confirmation de « Recommencer la partie » (contexte distinct). Aucune trappe de focus, aucune boîte modale.
- Nœuds de graphique non focalisables ; chaque graphique a `role="img"`, un titre, un `alt` (qui ne cite **que** les séries affichées et jamais une série masquée), et sa table équivalente à portée de Tab.
- **Annonces** (une zone `role="status"` par module pour `#agents`, partagée avec `lv-status` ; une par visite) : changement d’horizon, début, fin et arrêt de la moyenne, étape de visite, retour de la devinette, réglage rétabli. **Jamais à chaque main des agents** (la main de l’apprenant a déjà `live.status.result`), jamais à chaque lot de calcul.
- Chaque `Frac` et chaque `Flt` garde son `aria-label` parlé (« environ » pour les flottants) ; **la marque est lue** avec chaque nombre : méthode (« exact », « approché (Gibbs) », « par tirages »), « tirage de l’agent », « calculé sous la vraie CPD », ou « masqué ». Une cellule masquée est lue **« masqué »** et rien d’autre. En-têtes `scope`, `<caption>` partout.
- Aucune information par la couleur seule. Cibles de 44 px. Contraste vérifié.

### États d’interaction communs

Inchangés par rapport à 04-UI-SPEC.md (repos, survol `--panel`, focus anneau 2 px, sélectionné 2 px `--accent` + `--accent-soft` + graisse 600, bornes `aria-disabled` + fond `--panel` + bordure pointillée + annonce, contrôle verrouillé, calcul en cours). Ajouts : **donnée masquée** (`MaskedValue`, œil barré + `agents.masked.short`, sur `--panel`) ; **moyenne périmée** (icône + texte neutres, courbes conservées) ; **agent en retard** (`agents.lag`, `aria-busy`).

### États du moteur à rendre

| État | Quand | Rendu |
|------|-------|-------|
| agents à jour | tous les agents ont joué les mains de l’apprenant | cartes complètes selon « Information cachée » |
| agents en retard | rattrapage en cours (A-07) | `agents.lag`, curseur limité, `aria-busy` ; l’apprenant n’attend pas |
| agent en erreur | exception dans le calcul d’un agent | `agents.err.agent` dans sa carte ; les autres continuent ; position conservée |
| moyenne à jour / périmée / partielle / plafonnée / en erreur | voir « `#agents-moyenne` » | une ligne de provenance par état, une clé par état |
| posterior d’un agent exact / approché | comme en phase 4, **par agent** | `MethodBadge` de la carte et de chaque nombre : la méthode d’un agent peut différer de celle de l’apprenant et des autres agents |
| observation impossible | défensif (ne doit pas se produire) | `ImpossibleBlock` + `bayes.impossible.title` ; aucun repli uniforme, aucun NaN |

---

## UI Considerations

> Couverture d’états des éléments de la phase. Les textes d’erreur et d’état vide sont dans `## Copywriting Contract` ; ils ne sont pas répétés ici.

Applicable state considerations resolved: 35 covered, 6 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | cartes d’agent avant la première main | ✅ covered | Bandeau `agents.empty.*` une fois ; règles et réglages visibles |
| empty | courbes et table avant la première main | ✅ covered | `live.gain.empty.*` ; aucun graphique dessiné à vide |
| empty | moyenne avant le premier calcul | ✅ covered | `agents.avg.empty.*` ; bouton visible |
| empty | moyenne alors qu’aucune main n’est jouée | ✅ covered | Bouton `aria-disabled` + `agents.avg.need` |
| loading | agents qui rattrapent la partie | ✅ covered | `agents.lag`, `aria-busy`, curseur limité ; « Main suivante » n’attend pas |
| loading | agent VOI qui rejoue après un changement d’horizon | ✅ covered | Carte `aria-busy`, `<progress>` déterminé, une annonce |
| loading | moyenne sur de nombreux J1 | ✅ covered | Lots interruptibles, `<progress>`, « Arrêter le calcul », page non gelée |
| error | calcul d’un agent | ✅ covered | `agents.err.agent`, les autres continuent |
| error | calcul de la moyenne | ✅ covered | `agents.err.avg`, rien de faux affiché, focus rendu au bouton qui a lancé |
| error | `localStorage` indisponible ou refusé | ✅ covered | `try/catch`, visite ouverte à chaque venue, aucun message |
| partial | agent masqué à partir de la main `d` | ✅ covered | `MaskedValue` + `agents.masked.unseen` ; les autres agents restent lisibles |
| partial | regret et oracle avant la révélation | ✅ covered | Graphique remplacé par `agents.regret.hidden` ; aucun `data-source="oracle"` dans le DOM |
| partial | moyenne arrêtée | ✅ covered | Résultats partiels étiquetés `agents.avg.stopped` |
| stale | moyenne après de nouvelles mains ou un autre horizon | ✅ covered | Courbes conservées avec leur réglage nommé ; `agents.avg.stale.*` |
| stale | visite après un réglage manuel de l’apprenant | ✅ covered | « Rétablir… » écrase ce réglage, explicitement demandé ; jamais automatique |
| stale | nouvelle graine, « Nouveau J1 », « Recommencer la partie » | ✅ covered | Agents et moyenne remis à zéro ; `agents.restart.also` ; aucune donnée d’un autre J1 affichée |
| populated | les deux gloutons jouent la même action ou non | ✅ covered | `agents.diff.same` / `agents.diff.banner`, une clé par état |
| populated | égalité de deux valeurs chez un agent | ✅ covered | `agents.why.tie` (tirage au hasard) ; le mot « indifférent » n’est pas utilisé |
| populated | ε-glouton explore ou exploite | ✅ covered | `agents.why.eps.explore` / `.exploit`, tirage visible dans `DrawDisclosure` |
| populated | trois horizons VOI | ✅ covered | Pastilles, horizon partout où l’agent apparaît, rejeu de l’agent seul |
| populated | prior « loi de génération » ou autre dans la moyenne | ✅ covered | `agents.avg.prior.spec` / `.other` |
| populated | visite ouverte (première venue) ou repliée | ✅ covered | État lu avant le premier rendu ; « Revoir la visite » |
| populated | devinette juste ou fausse | ✅ covered | `tour.guess.match` / `miss`, mots + icône, aucun score |
| populated | visite pendant une partie en cours | ✅ covered | `tour.locked`, étape de la question remplacée par `tour.guess.locked` |
| zero-one-many | une main, plusieurs mains, séries confondues dans les courbes | ✅ covered | Un point = un marqueur ; étiquette partagée « A, B » ; table à toute main |
| zero-one-many | un seul J1 calculé dans la moyenne partielle | ✅ covered | Intervalle de la moyenne `null` → `est.nodata`, jamais 0 |
| exact vs float | tout nombre affiché | ✅ covered | Six natures, six composants, `data-source` + marque ; gardes statiques ; entiers, flottants, simulations jamais dans la même cellule |
| advice | actions des agents vues par l’apprenant | ✅ covered | A-01 : choix visibles seulement après la décision de l’apprenant ; lignes non triées ; bordure et mot « jouée par l’agent », aucun gras ; test de copie (termes interdits) |
| privacy | carte cachée de J1 déductible des agents | ✅ covered | Règle stricte, `MaskedValue`, test métamorphique sur le DOM de `#agents` |
| long-text | noms d’agents, règles, `{param}` plus longs en français | ✅ covered | Passage à la ligne, hauteur minimale 44 px jamais fixe ; `nowrap` seulement sur `Frac` et `Flt` ; étiquettes directes abrégées (`agents.a.*.short`) |
| media | mouvement réduit | ✅ covered | Aucun calcul animé nouveau ; `data-motion="reduced"` ; `emulateMedia` en e2e |
| media | graphiques SVG | ✅ covered | `role="img"` + titre + `alt` (séries affichées seulement) ; texte ≥ 14 px à 390 px ; aucune donnée dans le SVG ; forme + trait + motif + légende |
| interactive-control | visite : clavier, Échap, bascule, aller à la cible | ✅ covered | Boutons et ancres natifs, focus conservé, une annonce par changement |
| interactive-control | toutes les séries décochées | ✅ covered | `agents.series.none`, aucun graphique vide silencieux |
| interactive-control | changement de langue pendant une visite, un calcul ou une partie | ✅ covered | Les deux stores portent l’état ; rien ne se remonte ; le calcul continue |
| overflow | cartes d’agent, tables de valeurs et de gain à 390 px | 🧪 backstop | Régions positionnées, première colonne collante ; `scrollWidth ≤ innerWidth` par `mobile.spec.ts` ; lisibilité par contrôle humain |
| overflow | cinq graphiques de moyenne et deux courbes à 390 px | 🧪 backstop | Une colonne, viewBox de 360, texte ≥ 14 px ; longueur de page à vérifier à la main |
| overflow | encart de visite, texte long et contour de surbrillance à 390 px | 🧪 backstop | Marge de 16 px ≥ décalage + trait ; ergonomie au doigt par contrôle humain |
| overflow | `AgentTable` à six lignes et cinq colonnes | 🧪 backstop | Défilement horizontal interne ; contrôle humain |
| performance | cinq agents (VOI compris) et rattrapage sur une longue partie | 🧪 backstop | Coût par main mesuré par la recherche ; test de non-gel (« Main suivante » répond, `agents.lag`) |
| performance | moyenne sur `AVG_J1_COUNT` J1 et sept séries sur des milliers de mains | 🧪 backstop | Budget mesuré par la recherche ; `AVG_MAX_HANDS` si plafonné et dit ; `envelope` borne les tracés |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | aucun (`Tool: none`) | not applicable |
| third-party | aucun | not applicable : aucun registre, aucun bloc tiers ; **aucune dépendance ajoutée** (ensemble de neuf paquets verrouillé au plan 01-01, vérifié par `web/scripts/audit-lockfile.mjs`) ; ni bibliothèque de graphiques, ni de visite guidée, ni de statistiques : SVG fait main et moteur TypeScript maison |

---

## Alignement avec le code existant

Fichiers que les plans de la phase 5 doivent toucher ou créer. Les noms du moteur sont indicatifs : la recherche et le plan les fixent.

| Fichier | Changement | Pourquoi |
|---------|------------|----------|
| `web/src/App.svelte` | un lien `nav.agents` ; `<Agents />` après `<LivePlay />` | ancre `#agents` publique |
| `web/src/ui/{Agents,AgentCard,AgentValueTable,DrawDisclosure,HorizonPicker,HandCursor,AgentCurve,SeriesToggles,AgentTable,AveragePanel,AverageBand,AverageTable,MaskedValue,OracleNumber,SimNumber,DrawNumber,GuidedTour,GuessQuestion}.svelte` (nouveaux) | composants décrits ci-dessus | contrat d’interface |
| `web/src/ui/charts/Marker.svelte` | formes `cross`, `plus`, `ring` | sept séries distinguables sans couleur |
| `web/src/ui/RevealPanel.svelte` | prop `testid` : ajouter `'lv-reveal-agents'` | révélation depuis `#agents` |
| `web/src/ui/LiveHand.svelte` | dans la confirmation de « Recommencer la partie », ajouter `agents.restart.also` ; la remise à zéro appelle aussi `resetAgents()` | D-02 |
| `web/src/ui/{Calculator,Estimation,Live}.svelte` | `<GuidedTour module=… />` après `lead` ; attribut `data-tour="…"` (sans effet visuel) sur les éléments cibles de `BayesTable`, `EvTable`, `Inference`, `HistoryBrowser`, `EStepPanel`, `EmCurve`, `EstimateTable`, `PriorPicker`, `PosteriorTable`, `MethodPanel`, `LiveHand`, `Agents` | WEB-09 |
| `web/src/state/agents.svelte.ts`, `tour.svelte.ts` (nouveaux) | états décrits ; **aucun accès en écriture** à `scenario`, `estimation`, `match` hors des fonctions publiques de la visite (carte, coup, donne affichée) | l’état survit à la bascule de langue |
| `web/src/state/liveplay.svelte.ts` | après chaque main terminée, notifier `agents` (une main, la donne du flux `play`) ; ne **jamais** passer la carte cachée | D-02, D-03, MAR |
| `web/src/core/…` (nouveau, moteur) | agents (plug-in, prédictif, ε, Thompson, VOI), valeurs par règle, regret et oracle, moyenne sur de nombreux J1, drapeaux de masquage `d`, `answerOf(module)` des trois devinettes ; **aucun nombre calculé dans l’interface** ; `purity.test.ts` couvre les nouveaux modules | WEB-04 |
| `kuhn_bayes/…`, `scripts/export_fixtures.py`, `web/tests/fixtures/` | agents déterministes (plug-in, prédictif) et regret : fonctions Python, fixture, test de concordance (1e-12) ; `--check` en CI | REF-05 étendu, WEB-03 |
| `web/src/core/rng.ts` | étiquettes des flux d’agents et de la moyenne ajoutées à `STREAM_TAGS` | flux séparés |
| `web/src/i18n/fr.ts`, `en.ts` | clés ci-dessus ; parité ; U+00A0 ; test de copie (termes interdits et allowlist) ; garde du nombre de clés `agents.*` et `tour.*` | WEB-02 |
| `web/src/styles/tokens.css` | **aucun changement** | contrat « Design System » |
| `web/e2e/*.spec.ts` | préfixes uniques : **`ag-`** (agents) et **`tour-`** (visites) : aucune occurrence actuelle dans `web/src`, `web/e2e`, `web/tests` ; les sélecteurs globaux existants (`a1-`, `a2-`, `ev-`, `est-`, `em-`, `mt-`, `lv-`, `inf-`…) **ne doivent croiser aucun** `data-testid` de la phase 5 (`ag-` ne commence par aucun d’eux) | les specs comptent ces éléments sur toute la page |
| `web/e2e/` (nouveaux) | `agents.spec.ts` (agents jouent la même donne ; masquage avant révélation, vérification du DOM ; horizon ; moyenne : non-gel, arrêt, périmée ; clavier ; mouvement réduit) et `tour.spec.ts` (ouverture première fois puis repliée, `localStorage` coupé, étapes, devinette, réglage rétabli, partie en cours) ; extension de `mobile.spec.ts` (`scrollWidth`, 390 px) | WEB-08, WEB-09 ; l’e2e ne tourne qu’en CI |
| Tests unitaires (nouveaux) | gardes statiques « aucun nombre d’un `data-source` hors de son composant » et « aucun `data-source="oracle"` avant la révélation » ; **test métamorphique du DOM de `#agents`** (carte cachée) ; symétrie et ordre fixe des cinq cartes ; regret ≥ 0 et croissant ; bonne réponse des trois devinettes calculée et distracteurs faux ; i18n (parité, U+00A0, copie, garde de clés) ; garde « aucun nombre dans un SVG » | rendre les règles du contrat vérifiables |

---

## Points ouverts pour la recherche

Constantes et définitions que le **spike obligatoire (VOI, regret)** fixe et que le plan exporte. Le contrat dit comment chacune est **montrée** ; il ne la chiffre pas.

| Placeholder | Ce qu’il fixe | Où il se voit |
|-------------|----------------|---------------|
| `AGENT_EPS` | valeur de ε (D-12) | `agents.eps.fixed`, `agents.why.eps.*`, `agents.draw.eps` |
| `VOI_HORIZONS` | les quelques horizons proposés et la valeur par défaut (D-11) | pastilles `HorizonPicker`, `agents.a.voi.short.h`, `agents.avg.at` |
| `VOI_DEF` | définition de la VOI (knowledge gradient myope à horizon fini ou autre), de `V*`, coût des mises à jour hypothétiques | `agents.a.voi.rule`, `agents.horizon.def`, colonnes `agents.val.voi.*` |
| `AGENT_BASE_GREEDY` | règle gloutonne de l’ε-glouton (plug-in ou prédictive) | `{base}` dans `agents.a.eps.rule`, `agents.val.base` |
| `EXPLORE_DEF` | ce qu’on compte comme coup d’exploration pour chaque agent | `agents.explore.def`, colonne `agents.col.explore` |
| `AGENT_MASK_POLICY` | règle de masquage (`'strict'` par défaut ; une règle plus fine seulement **avec preuve**) | `MaskedValue`, « Information cachée » |
| `REGRET_DEF` | définition exacte du regret pseudo-espéré à nombres aléatoires communs et de sa base (oracle, D-07) validée **avant l’interface** | `agents.regret.def`, `agents.oracle.label` |
| `AVG_J1_COUNT` | nombre de J1 de la moyenne (D-09) | `agents.avg.run`, `agents.avg.at`, `agents.method.sampled.avg` |
| `AVG_MAX_HANDS` | plafond éventuel de la longueur de la moyenne (seulement si le budget l’impose) | `agents.avg.capped` |
| `AVG_BATCH` | découpage en lots interruptibles (moyenne, rattrapage des agents, rejeu du VOI) | `<progress>`, non-gel |
| `AVG_PERCENTILES` | centiles de la bande claire (5 et 95, **verrouillés** par D-10) | `{lo}`, `{hi}` |
| `AVG_CI_METHOD` | méthode de l’intervalle à 95 % de la moyenne | `agents.avg.col.ci`, bande foncée |
| `AGENT_STREAMS` | étiquettes des flux de l’ε, de Thompson, du VOI, de la moyenne | tests de séparation des flux |
| `HAND_AXIS_STEPS` | suite 1-2-5 de l’axe des mains (existante en phase 4) | `AgentCurve`, `AverageBand` |
| `CREDIBLE_LEVEL` | 0,95 (existant) | `{level}` |

Définitions à trancher par la recherche, **avec leur effet sur ce contrat** :
1. **Fuite par les agents (D-06).** Mesurer, par simulation, ce qu’un apprenant peut déduire de la carte cachée à partir des valeurs, actions, gains et tirages des agents ; proposer le masquage minimal **prouvé**. Si la règle stricte masque trop de mains avant la révélation, proposer une règle plus fine : **seuls les drapeaux `masked` du moteur changent**, aucun composant ni copie.
2. **VOI et horizon.** Fixer la définition et ce que veut dire « mains restantes » dans une partie sans plafond (D-14 de la phase 4) : horizon constant à chaque main ou horizon fini décroissant ; reformuler `agents.a.voi.rule`, `agents.horizon.def` et `agents.why.voi.*` sans changer leur place ni leur forme.
3. **Regret.** Valider la définition (D-07) avant l’interface ; vérifier qu’il ne décroît jamais et qu’il est nul pour la meilleure réponse jouée.
4. **Coût.** Mesurer le coût d’une main pour cinq agents (VOI compris) et celui de la moyenne sur `AVG_J1_COUNT` J1 de la longueur de la partie ; décider du plafond `AVG_MAX_HANDS` ou de l’estimation « par tirages » (D-13) ; dans tous les cas, une approximation porte sa marque.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: FLAG (non bloquant : « Suivant » / « Précédent » gardés comme libellés de navigation, sur le modèle du lecteur des modules 2 et 3)
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-26 (gsd-ui-checker ; sonde des considérations d’interface : les 8 catégories proposées sont couvertes)
