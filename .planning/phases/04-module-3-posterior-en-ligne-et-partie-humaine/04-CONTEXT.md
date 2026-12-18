# Phase 4: Module 3, posterior en ligne et partie humaine - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

Le module 3 met l'apprenant face à un J1 **tiré au hasard et caché**. Il choisit son prior. Il regarde
d'abord le posterior des 6 paramètres de J1 (θ_V, θ_D, θ_R, φ_V, φ_D, φ_R) se mettre à jour main après
main, alors que J2 suit une stratégie fixe (étape 1, sans exploration). Il joue ensuite J2 lui-même, main
par main, contre le même J1, en voyant pour chaque action l'espérance de gain et son intervalle de
crédibilité tirés du posterior (étape 2). La vraie CPD de J1 est révélée à la demande.

La phase livre aussi la référence Python du posterior exact (mélange de produits de Bêta, REF-04), exportée
en fixture et vérifiée en CI, et l'indicateur des paramètres qu'on ne peut pas apprendre (LIVE-10).

Exigences : REF-04, LIVE-01, LIVE-02, LIVE-03, LIVE-04, LIVE-05, LIVE-06, LIVE-10.

Hors phase : les agents automatiques, le regret, l'exploration/exploitation formalisée et les visites
guidées (phase 5).

</domain>

<decisions>
## Implementation Decisions

### Loi de génération et priors
- **D-01 :** J1 est tiré d'une **loi de génération Bêta par paramètre**, les 6 paramètres indépendants.
  Chaque Bêta est centrée sur un J1 plausible : miser peu avec le Valet, souvent avec le Roi, suivre avec
  le Roi, de force modérée (a + b ≈ 4). Les J1 tirés ressemblent à des joueurs, avec de la variété. Les
  valeurs exactes de (a, b) par paramètre sont à la discrétion de Claude (voir plus bas). Toute loi Bêta
  garde le posterior exact sous forme de mélange de produits de Bêta.
- **D-02 :** L'apprenant choisit entre **trois priors** (LIVE-02) :
  1. la loi de génération : le prior bien spécifié, la référence, aux intervalles calibrés ;
  2. l'uniforme Bêta(1, 1) sur chaque paramètre : « je ne sais rien », plus large que la loi de génération ;
  3. un prior **trop confiant et décalé** : une Bêta concentrée sur une mauvaise valeur (par exemple
     « J1 ne bluffe jamais »), pour voir combien de mains il faut pour corriger une conviction fausse.
  Pas de prior libre par curseurs.
- **D-03 :** La révélation de J1 affiche **la vraie valeur de chaque paramètre sur son posterior** : sur
  la densité et sur la bande finale. Une phrase par paramètre dit si la vraie valeur est dans l'intervalle
  à 95 % et rappelle qu'en être hors 1 fois sur 20 est normal pour un prior bien spécifié. Un intervalle
  qui exclut 0 ou 1 n'est pas un bogue.

### Étape 1 : observation (sans exploration)
- **D-04 :** À l'étape 1, J2 suit **Nash seulement** (`NASH_P2`), sans curseurs. φ_c se lit sur la carte
  de J1 : il s'apprend dès que J2 mise après un check, ce que Nash fait avec le Valet (1/3) et le Roi (1).
  Les 6 paramètres sont donc apprenables à l'étape 1 ; l'indicateur LIVE-10 sert surtout à l'étape 2
  (D-16). La recherche le vérifie sur le calcul exact.
- **D-05 :** Les mains défilent avec **un lecteur** : lecture, pause, main suivante, vitesse, curseur de
  position, comme le lecteur de la courbe EM du module 2. Des sauts de 10 et 100 mains sont possibles.
- **D-06 :** L'étape 1 dure **au plus 500 mains**.
- **D-07 :** Le posterior est **exact tant que possible** : exact tant que le mélange tient dans le budget
  mesuré par le spike, puis Gibbs. La bascule est annoncée, et la précision de Gibbs est affichée
  (plusieurs chaînes, R-hat ou équivalent, à préciser par la recherche). Une approximation n'est jamais
  présentée comme exacte.

### Affichage du posterior
- **D-08 :** Le posterior se montre en deux étages :
  - en haut, la **densité** de chaque paramètre à la main courante, avec le prior en pointillé ;
  - en dessous, la **moyenne et l'intervalle à 95 %** au fil des mains, sous forme de bande qui se resserre.
- **D-09 :** L'intervalle de crédibilité est **équiqueue à 95 %** (quantiles 2,5 % et 97,5 %), comme les
  intervalles du module 2.
- **D-10 :** Le badge « exact » ou « approché (Gibbs) » est porté par **chaque nombre et chaque graphique**
  du posterior. Un nombre approché n'apparaît jamais sans sa marque. Une ligne explique la bascule.
- **D-11 :** Une main où la carte de J1 reste cachée est **seulement mentionnée** (« carte cachée : la mise
  à jour mélange les cartes possibles »), sans détail de la répartition. Le moteur et l'interface ne lisent
  jamais la carte cachée (MAR) ; un test métamorphique le vérifie.

### Étape 2 : partie humaine
- **D-12 :** L'apprenant joue **contre le même J1**, avec le posterior acquis à l'étape 1, qui continue de
  se mettre à jour. Il exploite ce qu'il a appris.
- **D-13 :** À chaque décision, l'apprenant voit **l'espérance de gain de chaque action et son intervalle à
  95 %** tirés du posterior (LIVE-06), **sans conseil** : aucune action n'est désignée comme la meilleure.
- **D-14 :** La partie humaine est **libre** : l'apprenant joue autant de mains qu'il veut et clique
  « révéler J1 » quand il le souhaite. Il peut continuer après la révélation, sur la même graine.
- **D-15 :** On montre le **gain cumulé de l'apprenant et celui de Nash** sur les mêmes donnes (nombres
  aléatoires communs, comme le match du module 2).
  *Amendement 2026-12-18 (revue WR-B02, décision d'Étienne) :* le gain cumulé de Nash n'est affiché
  qu'après « Révéler J1 », car ses différences main par main trahissent la carte cachée de J1.
- **D-16 :** L'indicateur LIVE-10 suit la stratégie **effectivement jouée** : à l'étape 2, si l'apprenant
  ne mise jamais après un check avec une carte donnée, le φ correspondant est signalé comme non appris
  avec la stratégie courante.

### Décisions prises après le contrat d'interface (2026-12-15)
- **D-17 :** Lois Bêta validées par l'auteur. Génération : θ_V et φ_V Bêta(1, 3) ; θ_D et φ_D Bêta(2, 2) ;
  θ_R et φ_R Bêta(3, 1). Uniforme : Bêta(1, 1). Prior trop confiant « ne mise et ne suit qu'avec le Roi » :
  Bêta(1, 19) pour θ_V, θ_D, φ_V, φ_D ; Bêta(19, 1) pour θ_R et φ_R.
- **D-18 :** La valeur d'une action affichée à l'étape 2 est la **moyenne de V_a(θ, φ) sous le posterior**,
  avec l'intervalle équiqueue à 95 % de la même loi. Ce n'est pas l'espérance prédictive bayésienne
  (réservée à l'agent de la phase 5).
- **D-19 :** Dès la première décision de l'apprenant à l'étape 2, le prior, la graine et « Nouveau J1 »
  sont verrouillés (`aria-disabled`) et le lecteur de l'étape 1 est figé. « Recommencer la partie » se
  confirme en ligne, sans modale. La partie humaine n'a **pas de nombre maximal de mains** (D-14).

### Choix de Claude après la recherche (2026-12-15, à partir des mesures de 04-RESEARCH.md)
- **D-20 :** Les valeurs d'action constantes (7 sur 12, par exemple se coucher face à une mise vaut −1)
  s'affichent en entier exact (`Frac`), sans marque de méthode ni intervalle. Seules les 5 autres portent
  la marque « par tirages » (posterior exact) ou « approché (Gibbs) ».
- **D-21 :** La cellule de l'indicateur LIVE-10 montre aussi les deux effectifs : cartes de J1 montrées et
  occasions où sa carte est restée cachée. φ_R reçoit des données sous Nash mais s'apprend lentement
  (intervalle de largeur 0,55 après 500 mains) : l'interface le montre au lieu de le cacher.
- **D-22 :** La phrase de révélation sur l'intervalle à 95 % dit que la couverture est vraie **en moyenne
  sur les J1 tirés de la loi de génération**, pas pour chaque J1 : une vraie valeur très proche d'un bord
  (par exemple φ_R > 0,98) sort de l'intervalle bien plus souvent. Avec le prior trop confiant ou l'uniforme,
  la phrase ne promet aucune couverture.
- **D-23 :** Diagnostic de Gibbs : R-hat fractionné, seuil 1,05 ; 4 chaînes de 1 200 itérations dont 200
  de chauffe ; décimales affichées : 3 pour l'exact, 2 pour Gibbs et pour les valeurs par tirages.

### Claude's Discretion
- Placement dans la page : une ou deux sections après `#match`, avec liens de navigation (dans la logique
  de D-12 de la phase 3).
- Paramètres (a, b) exacts de la loi de génération et du prior trop confiant ; ils doivent rester
  conjugués (Bêta) et documentés dans l'interface.
- Seuil de bascule exact → Gibbs, nombre de chaînes et diagnostic : fixés par le spike obligatoire.
- Interaction graine / flux : un flux pour tirer J1, un pour les donnes de l'étape 1, un pour celles de l'étape 2 (`play`, disjoint par construction), un pour Gibbs, sur le modèle
  `streamRng` de la phase 3.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Portée et exigences
- `.planning/ROADMAP.md` § Phase 4 — objectif, critères de réussite, **Research flag** (spike obligatoire
  sur le posterior : taille du mélange, agrégation par paires (u, v), budget de composantes, Gibbs près des
  bords, plusieurs chaînes et R-hat, calibration par simulation, MAR)
- `.planning/REQUIREMENTS.md` — REF-04, LIVE-01 à LIVE-06, LIVE-10
- `.planning/PROJECT.md` — Core Value (exactitude) et décisions clés du module 3

### Recherche existante
- `.planning/research/ARCHITECTURE.md` — `learn/suffstats`, `session/world` (J1 tiré du prior, flux
  `truth` et `deal`), mesure mélange exact (1 500 composantes) contre `gibbs()`
- `.planning/research/STACK.md` — graphiques prévus (densités Bêta prior/posterior, bandes)
- `.planning/research/FEATURES.md` — références pédagogiques

### Décisions des phases précédentes
- `.planning/phases/03-module-2-estimation-et-match/03-CONTEXT.md` — graine et flux (D-13), match à
  nombres aléatoires communs (D-09), « aucune donnée » (D-06), situation impossible (D-16)
- `.planning/phases/03-module-2-estimation-et-match/03-UI-SPEC.md` — lecteur EM, styles de graphiques,
  `Flt`/`FltInterval`, accessibilité
- `.planning/phases/03-module-2-estimation-et-match/03-REVIEW.md` — IN-01 (flux mulberry32 qui se
  recouvrent pour ~0,27 % des graines) : à garder en tête si on ajoute des flux

### Code de référence
- `kuhn_bayes/estimate.py` — `gibbs()`, `posterior_c1()`, `candidates()`, `summarize()`
- `kuhn_bayes/decision.py` — `action_values()`, `best_response()`
- `.planning/codebase/CONCERNS.md` — crash Gibbs (burn-in ≥ itérations, prior nul)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `web/src/ui/PlayableHand.svelte`, `EvTable.svelte` (calculateur, phase 1) : main jouable par J2 et
  espérances de gain par action ; base de l'étape 2.
- `web/src/ui/PlayerControls.svelte` et le lecteur de `EmCurve.svelte` : lecture, pause, pas, vitesse,
  curseur ; base du lecteur de l'étape 1.
- `web/src/ui/GainCurve.svelte`, `web/src/core/match/script.ts` et `stats.ts` : gain cumulé sur donnes
  communes ; base de D-15.
- `web/src/core/rng.ts` (`streamRng`, `deriveSeed`), `SeedField.svelte` : graine visible et flux séparés.
- `web/src/core/learn/patterns.ts`, `estimate.ts` (comptes par motif, cartes candidates) : statistiques
  suffisantes des mains cachées.
- `web/src/ui/Flt.svelte`, `FltInterval.svelte`, `Frac.svelte`, `CiCell.svelte` : seuls moyens d'afficher
  flottants, intervalles et fractions.
- `web/src/ui/charts/scale.ts`, `Marker.svelte` : graduations et marqueurs.

### Established Patterns
- Exactitude : `Rational` exact là où c'est possible ; flottants seulement à la couche d'estimation, et
  marqués. Fixtures Python exportées par `scripts/export_fixtures.py` et vérifiées par `--check` en CI.
- « Aucune donnée » et « impossible » sont `null`, jamais une valeur substituée.
- Calculs longs par lots interruptibles (`web/src/state/batches.ts`), sans geler la page.
- i18n FR/EN avec parité des clés (`web/tests/i18n.test.ts`) ; espaces insécables en français.
- Accessibilité : `aria-disabled`, focus géré, couleur jamais seule, mouvement réduit, cibles de 44 px,
  rien ne déborde à 390 px (région de défilement positionnée).

### Integration Points
- Nouvelles sections de la page unique après `#match`, avec liens dans la navigation.
- Nouveau store d'état propre au module 3 (comme `estimation.svelte.ts` et `match.svelte.ts`).
- Nouvelles fonctions Python (posterior exact) + fixture + test de concordance TS.

</code_context>

<specifics>
## Specific Ideas

- Le prior trop confiant doit rendre visible le temps de correction : une conviction fausse qui cède
  main après main.
- Contrairement au module 2, l'apprenant ne reçoit aucun conseil d'action à l'étape 2 : il lit les
  espérances et décide.

</specifics>

<deferred>
## Deferred Ideas

- Prior libre réglé par curseurs (moyenne et force par paramètre) : non retenu pour cette phase.
- Curseurs sur la stratégie fixe de J2 à l'étape 1 : non retenu (Nash seulement).
- Détail de la répartition d'une main cachée entre les cartes possibles (comme l'étape E du module 2) :
  non retenu, mention seulement.
- Gibbs affiché à côté de l'exact pour voir l'erreur d'approximation : non retenu.

</deferred>

---

*Phase: 04-module-3-posterior-en-ligne-et-partie-humaine*
*Context gathered: 2026-12-15*
