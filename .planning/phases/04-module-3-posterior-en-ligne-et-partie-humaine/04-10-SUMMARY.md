---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 10
subsystem: ui
tags: [svelte, live-module, svg, posterior, accessibility, gibbs]
requires:
  - phase: 04-09
    provides: store live (setLivePrior, announceLive, posteriorAtPosition), reglages, lecteur d'observation
provides:
  - MethodPanel (methode du posterior affiche, diagnostic R-hat, ligne et annonce de la bascule exact -> Gibbs)
  - PosteriorBoard (six ParamCard, props compact / extraSeries / truth reservees a l'etape 2)
  - PosteriorDensity (prior en pointilles, posterior lisse en exact, histogramme en escalier de 40 cases en Gibbs)
  - PosteriorBand (moyenne et intervalle de la main 0 a la main affichee, aplat exact, hachures Gibbs, trait de bascule)
  - charts/posterior.ts (geometrie pure : densityScale, densityPath, bandSegments, switchX, bandLinePath, bandAreaPath)
  - store live : bandSeries, switchPosition, noteShownPosition, diagThresholdText
affects: [04-11, 04-12, 04-13]
tech-stack:
  added: []
  patterns: [geometrie de graphique pure et testee a part du composant, annonce a double chemin (fin de calcul du store + $effect du panneau) car $effect ne tourne pas sous vitest node, table repliable comme equivalent accessible d'un graphique]
key-files:
  created:
    - web/src/ui/charts/posterior.ts
    - web/src/ui/PosteriorDensity.svelte
    - web/src/ui/PosteriorBand.svelte
    - web/src/ui/ParamCard.svelte
    - web/src/ui/PosteriorBoard.svelte
    - web/src/ui/MethodPanel.svelte
    - web/tests/posterior-charts.test.ts
    - web/tests/live-board.test.ts
    - web/e2e/live-board.spec.ts
  modified:
    - web/src/state/live.svelte.ts
    - web/src/ui/Live.svelte
    - web/src/ui/PosteriorTable.svelte
key-decisions:
  - "Aucun nombre n'est ecrit dans un SVG hors graduations : moyenne, bornes et R-hat passent par PosteriorNumber / PosteriorInterval (data-source=posterior, data-method) ; la courbe ne sert jamais a calculer un nombre."
  - "Gibbs : histogramme en escalier de 40 cases fixes sur [0 ; 1], jamais de noyau, pour que les bords (phi_R = 1, theta_D = 0) restent honnetes."
  - "La bascule est annoncee une seule fois par (graine, prior) : le drapeau switchAnnounced vit dans le store, remis a zero par restart et resetLive."
  - "Le nom du diagnostic est le symbole R-chapeau ecrit dans MethodPanel (constante DIAG_NAME), car le catalogue live.* est ferme a 150 cles."
patterns-established:
  - "Un test SSR ne peut pas exercer $effect : la logique d'annonce est une fonction du store (noteShownPosition) appelee aussi a la fin de drive(), le $effect du panneau ne fait que la rappeler a chaque changement de main affichee."
requirements-completed: [LIVE-04]
duration: 2 sessions (reprise apres compaction du contexte)
completed: 2026-12-16
status: complete
commits: 4
plan_head_before: 7520856f325ea63974b005b05e6e7483ac39d3e9
plan_head_after: fea0d671856805e119d0612c45240e99723f8172
actuals:
  tokens: 26000
  tasks: 3
  commits: 4
coverage:
  - deliverable: "Panneau de methode : pastille, ligne exacte ou Gibbs, diagnostic R-hat marque et avertissement au-dessus du seuil"
    verification:
      - {kind: test, ref: "web/tests/live-board.test.ts#panneau de methode a la main 0", status: pass}
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#a l'ouverture", status: pass}
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#au-dela de la bascule", status: pass}
    human_judgment: false
  - deliverable: "Bascule exact -> Gibbs : ligne nommant deux mains consecutives, annonce unique, retour a exact en revenant"
    verification:
      - {kind: test, ref: "web/tests/live-board.test.ts#annonce de la bascule exact -> Gibbs", status: pass}
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#au-dela de la bascule", status: pass}
    human_judgment: false
  - deliverable: "Six cartes avec densite (prior pointille, exact lisse, Gibbs en escalier de 40 cases, sans nombre dans le SVG)"
    verification:
      - {kind: test, ref: "web/tests/posterior-charts.test.ts", status: pass}
      - {kind: test, ref: "web/tests/live-board.test.ts#six cartes avec leur densite", status: pass}
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#au-dela de la bascule", status: pass}
    human_judgment: false
  - deliverable: "Bande de la main 0 a la main affichee, axe handAxisMax, aplat exact, hachures Gibbs, trait de bascule"
    verification:
      - {kind: test, ref: "web/tests/live-board.test.ts#PosteriorBand", status: pass}
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#au-dela de la bascule", status: pass}
    human_judgment: false
  - deliverable: "Equivalents accessibles : role img, titre, alternative, legende HTML, table repliable de la bande avec PosteriorNumber"
    verification:
      - {kind: test, ref: "web/tests/live-board.test.ts#table repliable de la bande", status: pass}
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#la table de la bande se deplie", status: pass}
    human_judgment: false
  - deliverable: "Lisibilite de l'histogramme de Gibbs pres des bords (phi_R, theta_D)"
    verification:
      - {kind: e2e, ref: "web/e2e/live-board.spec.ts#au-dela de la bascule", status: pass}
    human_judgment: true
    rationale: "Backstop de l'UI-SPEC : la structure (40 cases fixes, escalier) est testee ; le jugement de lisibilite pres des bords reste a faire a l'oeil. Une capture de phi_R a la main 420 a ete regardee pendant l'execution et paraissait lisible, ce n'est pas un contrôle humain formel."
---

# Phase 4 Plan 10: Tableau de bord du posterior Summary

**Panneau de methode, six cartes de densite et bandes au fil des mains pour le posterior en ligne, avec bascule exact -> Gibbs expliquee, annoncee une seule fois, et tables repliables comme equivalents accessibles.**

## Accomplishments

- `MethodPanel` dit comment le posterior de la main affichee a ete calcule : pastille pleine, nombre de composantes en exact, chaines, tirages et echauffement en Gibbs, puis le R-hat maximal (un `PosteriorNumber`) et son seuil. Il nomme la derniere main exacte et la premiere main approchee, ou dit qu'aucune bascule n'a eu lieu dans les mains calculees.
- `PosteriorBoard` affiche six `ParamCard` en deux colonnes (theta a gauche, phi a droite) a partir de 960 px, une colonne dessous. Les props `compact`, `extraSeries` et `truth` sont deja la pour l'etape 2.
- `PosteriorDensity` trace le prior en pointilles et le posterior : courbe lisse en exact (103 points), escalier de 40 cases en Gibbs. Moyenne en disque, intervalle en barre a capuchons, aucun nombre dans le SVG.
- `PosteriorBand` trace de la main 0 a la main affichee : aplat plein en exact, hachures en Gibbs, trait vertical et mot de bascule. A la main 0 c'est un disque et une barre. L'axe suit `handAxisMax`.
- Le store gagne `bandSeries` (un point par main calculee, avec la methode de chaque position), `switchPosition`, `noteShownPosition` et `diagThresholdText`.
- Annonce de la bascule : une seule fois par graine et prior, verifiee dans le vrai navigateur par un `MutationObserver` sur la zone de statut (une entree, apres 400 mains, et toujours une apres un aller-retour).
- Mesures de l'e2e : bascule a la main 395 (derniere main exacte 394) avec la graine par defaut ; 101 lignes dans la table de la main 100.

## Task Commits

1. Tache 1 (tracer) : `f028b30` feat(04-10) panneau de methode et cartes du posterior avec leur densite
2. Tache 2 (tdd), RED : `a84290f` test(04-10) bande au fil des mains, table repliable et annonce unique de la bascule (19 tests en echec avant l'implementation)
3. Tache 2 (tdd), GREEN : `9bec6a2` feat(04-10) bande au fil des mains, table repliable et annonce unique de la bascule
4. Tache 3 : `fea0d67` test(04-10) e2e du tableau de bord du posterior et de la bascule

## Verification

- `npm --prefix web test -- live-board posterior-charts live-store scroll-containment purity` : 5 fichiers, 86 tests passes.
- `npm --prefix web run check` : 0 erreur, 0 avertissement.
- `npm --prefix web run build` et `check:dist` : OK.
- `live-board.spec.ts` : 5 passes, 1 ignore (le test de bascule saute le profil mobile, voir ci-dessous).
- Specs existantes `live`, `live-setup`, `mobile` : lancees ensemble avec `live-board`, 66 passes, 1 ignore, 3 echecs de delai (voir Issues). Rejouees une par une, les trois passent.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Nom du diagnostic en dur**
- **Found during:** tache 1
- **Issue:** le catalogue de textes est ferme a exactement 150 cles `live.*` ; la cle `live.method.diag.name` prevue n'existait pas et en ajouter une casse le test de verrouillage.
- **Fix:** le symbole R-chapeau (le meme que l'en-tete de `PosteriorTable`) est une constante de `MethodPanel`.
- **Files modified:** `web/src/ui/MethodPanel.svelte`
- **Commit:** f028b30

**2. [Rule 1 - Bug] Alternative du graphique et zone de defilement**
- **Found during:** tache 2
- **Issue:** le test de confinement du defilement exige `position: relative` sur toute region defilante qui contient un texte de pastille masque.
- **Fix:** la region de la table repliable est `position: relative` avec `max-height: 320px`.
- **Files modified:** `web/src/ui/ParamCard.svelte`
- **Commit:** 9bec6a2

**3. [Rule 3 - Blocking] Annonce dans un environnement sans $effect**
- **Found during:** tache 2
- **Issue:** vitest tourne en environnement node avec le build serveur : `$effect` ne s'y execute pas, donc l'annonce de la bascule ne pouvait pas etre testee par un composant.
- **Fix:** `noteShownPosition` est une fonction du store, appelee a la fin de `drive()` ; le `$effect` de `MethodPanel` la rappelle a chaque changement de main affichee.
- **Files modified:** `web/src/state/live.svelte.ts`, `web/src/ui/MethodPanel.svelte`
- **Commit:** 9bec6a2

**4. [Rule 3 - Blocking] Test e2e de bascule non joue sur mobile**
- **Found during:** tache 3
- **Issue:** quatre sauts de 100 mains pesent une trentaine de secondes ; le profil mobile les rejoue sans rien verifier de plus sur la bascule.
- **Fix:** ce test est ignore sur le profil mobile ; la mise en page mobile est verifiee par le test d'ouverture (une colonne, aucun debordement horizontal).
- **Files modified:** `web/e2e/live-board.spec.ts`
- **Commit:** fea0d67

**Total deviations:** 4 auto-fixed. **Impact:** aucun sur le perimetre ; les nombres affiches sont ceux du moteur.

## Issues Encountered

- Lancer `live`, `live-setup`, `mobile` et `live-board` dans une seule commande (2 workers) a donne 3 echecs de delai : `live.spec.ts` « arreter un saut de 100 sous processeur ralenti » (bureau) et `mobile.spec.ts` « les commandes du module 2 gardent des cibles de 44 px » (bureau et mobile, `scrollIntoViewIfNeeded` jamais stable). Ils ne viennent pas d'une regression : le second test passe en 18 s avec le tableau de bord comme sans lui (30 s de delai par defaut), et les deux passent seuls (`live.spec.ts` ralenti : 2 passes en 1,2 min ; `mobile.spec.ts` : 2 passes en 29 s). Ces deux tests ralentissent le processeur ; ils sont sensibles a la charge de la machine quand une autre execution tourne en parallele. A surveiller si l'integration les revoit echouer.
- Le premier essai de lancement d'e2e a ete interrompu pour verifier une capture (un bouton « decimal » fixe de la page recouvrait le bas de la capture ; ce n'est pas du tableau de bord).

## Known Stubs

None. La prop `truth` de `PosteriorDensity` et de `PosteriorBoard` est typee mais non utilisee : elle est reservee a l'etape 2 (plan 04-11/04-13) et n'affiche rien ici.

## Threat Flags

None. Aucun point d'entree reseau, chemin d'authentification ou acces fichier ajoute.

## Next Phase Readiness

- Les props `compact`, `extraSeries` et `truth` de `PosteriorBoard` sont prets pour la vue de l'etape 2 (la verite de J1 sur la bande, les series de comparaison).
- A faire a l'oeil : lisibilite de l'histogramme de Gibbs pres des bords sur une vraie page (`human_judgment` ci-dessus).

## Self-Check: PASSED

Fichiers crees presents (`PosteriorBand.svelte`, `PosteriorDensity.svelte`, `ParamCard.svelte`, `PosteriorBoard.svelte`, `MethodPanel.svelte`, `charts/posterior.ts`, `live-board.test.ts`, `posterior-charts.test.ts`, `live-board.spec.ts`) et commits `f028b30`, `a84290f`, `9bec6a2`, `fea0d67` presents dans l'historique.
