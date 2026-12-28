---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 06
subsystem: ui
tags: [svelte, typescript, vitest, guided-tour, em, log-likelihood, a11y]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "socle de visite (GuidedTour, GuessQuestion, store tour.svelte.ts, TOUR_STEPS.m2, catalogue tour.m2.*) du plan 05-04"
  - phase: 03-estimation
    provides: "estimation().em.trace, store du module 2 (estView, hiddenHands, selectHand, setReveal), sous-sections #est-historique, #est-em, #est-comparaison"
provides:
  - "core/tour/answers.ts : answerM2, EM_MONOTONE_TOL (verdict up/other sur la trace de log-vraisemblance seule)"
  - "state/tour.svelte.ts : reponse, preparation, retablissement et annonce du module 2 (prepareM2, restoreM2, answerForM2, hasSavedSetting)"
  - "<GuidedTour module=\"m2\" /> en tete de #estimation ; data-tour sur les trois sous-sections visees"
affects: [05-08, 05-13, visite guidee du module 3]

actuals:
  tokens: 9300
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "reponse de devinette dont les nombres sont des accesseurs : ils se mettent en forme au rendu, dans la langue du moment (la reponse survit a la bascule de langue sans composant dedie aux flottants)"
    - "reglage memorise d'un module a la forme propre (savedM2/preparedM2), bouton « Retablir » commande par hasSavedSetting(m)"
    - "une etape vise une sous-section par son id public deja present (anchor) plutot qu'un second id"

key-files:
  created:
    - web/tests/tour-section.test.ts
  modified:
    - web/src/core/tour/answers.ts
    - web/src/core/tour/steps.ts
    - web/src/state/tour.svelte.ts
    - web/src/ui/Estimation.svelte
    - web/src/ui/GuidedTour.svelte
    - web/src/ui/HistoryBrowser.svelte
    - web/src/ui/EmCurve.svelte
    - web/src/ui/EstimateTable.svelte
    - web/tests/tour.test.ts

key-decisions:
  - "La bonne option « up » n'est donnee que si la trace ne baisse jamais ET que l'EM a abouti (statut ok) : une execution qui a echoue ne dit pas « sans jamais baisser »."
  - "answerM2 ne recoit que la trace de log-vraisemblance : il ne peut ni lire ni devoiler une carte cachee (T-05-14)."
  - "La preparation du module 2 leve le filtre « montrees » et place la page de l'historique sur la donne affichee, pour que la donne cachee figure dans la liste ; le reglage d'avant est memorise (donne, filtre, page, revelation) et rendu champ par champ seulement si l'apprenant n'y a pas touche."
  - "Sans donne a carte cachee dans l'historique : rien n'est regle, rien n'est memorise, aucune annonce de preparation."
  - "Les trois etapes du module 2 visent les ids publics est-historique, est-em, est-comparaison (anchor) : ces racines ont deja un id, on ne peut pas y poser `tour-target-*`."

patterns-established:
  - "Un test qui truque la trace EM (vi.mock partiel du store d'estimation, passe-plat par defaut) verifie le cas « la trace baisserait » que l'EM reel ne produit jamais"

requirements-completed: [WEB-09]

coverage:
  - id: D1
    description: "Le module 2 s'ouvre sur l'encart tour-m2, premier element de #estimation sous le lead, avec quatre etapes dans l'ordre fixe : historique, panneau de l'etape E, courbe de log-vraisemblance (question), table de comparaison"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour-section.test.ts#l'encart tour-m2 est le premier element de #estimation apres le lead"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#encart du module 2 (rendu serveur) > quatre etapes dans l'ordre fixe"
        status: pass
      - kind: e2e
        ref: "web/e2e/tour-tmp.spec.ts#visite du module 2 (controle ponctuel, non commite, desktop et mobile)"
        status: pass
    human_judgment: false
  - id: D2
    description: "La preparation affiche la premiere donne a carte cachee, revelation desactivee, apres l'avoir annoncee (tour.prep.m2) ; le reglage d'avant est memorise et retablissable champ par champ"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#preparation du module 2 : une donne a carte cachee, revelation desactivee (D-18, T-05-14)"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#encart du module 2 (rendu serveur) > l'etape 1 annonce la preparation avec le numero de la donne"
        status: pass
    human_judgment: false
  - id: D3
    description: "La bonne reponse de la devinette est calculee sur la trace EM de la page (up si la log-vraisemblance ne baisse jamais, tolerance relative 1e-9) avec premiere valeur, derniere valeur et nombre d'iterations ; sinon aucune option n'est juste"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#answerM2 : la reponse vient de la trace de log-vraisemblance (T-05-15)"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#devinette du module 2 : le store la calcule sur la trace EM de la page"
        status: pass
    human_judgment: false
  - id: D4
    description: "Les distracteurs « baisse », « zigzag » et « depend de la graine » sont faux sur l'etat prepare et sur d'autres graines"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#answerM2 > les distracteurs sont faux sur l'etat prepare et sur d'autres graines"
        status: pass
    human_judgment: false
  - id: D5
    description: "Chaque etape du module 2 met en evidence un element reel de la page (sous-sections par leur id public, data-tour sur leurs racines)"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour-section.test.ts#module 2 : cibles de la visite dans la page (rendu serveur)"
        status: pass
      - kind: e2e
        ref: "web/e2e/tour-tmp.spec.ts#data-tour-target pose puis retire a chaque etape (controle ponctuel, non commite)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Ton et justesse des textes de la visite du module 2 (aucune promesse de preuve, aucun score), aspect de la surbrillance d'une sous-section entiere a 390 px"
    verification: []
    human_judgment: true
    rationale: "Les textes viennent du catalogue du plan 05-02 ; la surbrillance couvre une sous-section entiere (plus large qu'un tableau), son aspect a 390 px est un controle visuel repris au plan 05-13."

duration: 75min
completed: 2026-12-28
status: complete
plan_head_before: a05ba653b06c87e0f7219a40b176f8015c99f91b
plan_head_after: 969a7dda0fd931bfa06377ab67c37ffb4266937e
commits: 3
---

# Phase 5 Plan 06: visite guidee du module 2 Summary

**Visite guidee du module 2 en tete de #estimation : preparation d'une donne a carte cachee (revelation desactivee, reglage d'avant retablissable) et devinette « la log-vraisemblance de l'EM » dont la bonne reponse est calculee sur la trace EM reelle de la page.**

## Performance

- **Duration:** ~75 min (attente des suites vitest et e2e comprise)
- **Started:** 2026-12-28T10:45:00Z (approx.)
- **Completed:** 2026-12-28T12:10:00Z (approx.)
- **Tasks:** 2 (tracer, tdd)
- **Files modified:** 10 (1 cree, 9 modifies)

## Accomplishments

- **`answerM2`** (`core/tour/answers.ts`) : `up` si, pour tout k, `loglik[k+1] >= loglik[k] - 1e-9 * max(1, |loglik[k]|)` et que toutes les valeurs sont finies, sinon `other` ; renvoie premiere valeur, derniere valeur et nombre d'iterations. Il ne recoit que la trace : jamais une main, donc jamais une carte cachee.
- **Reponse du store** (`answerForM2`) : lit `estimation().em.trace` au clic. `up` n'est donne pour juste que si la trace est monotone et que l'EM a abouti (`status: ok`) ; sinon `correct = null` et `tour.m2.a.other`. Les nombres de la justification sont des accesseurs formates par `formatFloat` / `formatCount` au rendu, donc ils suivent la bascule de langue. La reponse est retiree des que l'historique change (cle `estSituationKey()`), jamais pour un simple changement de donne, de filtre ou de revelation.
- **Preparation** (`prepareM2`) : premiere donne de `hiddenHands()`, `setReveal(false)`, `selectHand`, filtre « montrees » leve et page de la liste placee sur la donne ; annonce par `tour.prep.m2` avec le numero de la donne (`formatCount`). Sans donne cachee : rien de regle ni de memorise, pas d'annonce.
- **Retablissement** (`restoreM2`) : donne, filtre, page et revelation rendus champ par champ, seulement si le champ vaut encore ce que la preparation avait pose ; un changement de situation (autre graine) n'ecrase rien. Bouton « Retablir mon reglage » commande par `hasSavedSetting(m)`.
- **Page** : `<GuidedTour module="m2" />` juste apres le `lead` de `#estimation` ; `data-tour` sur les racines des trois sous-sections visees.

## Task Commits

1. **Tache 1 (tracer) : visite du module 2, preparation et devinette sur la trace EM** - `0bb92b2` (feat)
2. **Tache 2 : cibles reelles du module 2** - RED `79a2546` (test), GREEN `969a7dd` (feat)

Tracer : `<verify>` automatise seul en mode `end-of-phase` : relance (tour, estimation, purity, check) avant d'etendre, vert (« Tracer verified end-to-end — expanding »).

## TDD Gate Compliance

La tache 2 est `tdd="true"` dans un plan `type: execute` : RED puis GREEN respectes.

- **RED** (`79a2546`) : trois des sept tests de `web/tests/tour-section.test.ts` echouent sur leurs assertions prevues (`data-tour history` attendu 1 recu 0 ; `tour-target-history` absent ; racines sans `data-tour`) ; le quatrieme echec initial etait une erreur du test (l'index de la balise ouvrante `<section class="tour`) corrigee avant le commit. Evaluation semantique : le test cible s'execute (pas d'erreur d'import ni de syntaxe), l'echec porte sur l'attribut attendu.
- **GREEN** (`969a7dd`) : sept tests verts.
- Le classifieur `gsd_run check tdd-red-evidence` n'a pas ete lance : `workflow.tdd_mode` n'est pas active et le plan n'est pas `type: tdd`.

## Files Created/Modified

- `web/src/core/tour/answers.ts` - `answerM2`, `EM_MONOTONE_TOL`
- `web/src/core/tour/steps.ts` - les etapes 1, 3 et 4 du module 2 visent les ids publics des sous-sections
- `web/src/state/tour.svelte.ts` - reponse, preparation, retablissement, annonce du module 2 ; champs `savedM2` / `preparedM2`
- `web/src/ui/Estimation.svelte` - encart `<GuidedTour module="m2" />` sous le lead
- `web/src/ui/GuidedTour.svelte` - annonce de preparation masquee quand la liste des changements est vide ; bouton « Retablir » par `hasSavedSetting`
- `web/src/ui/HistoryBrowser.svelte`, `EmCurve.svelte`, `EstimateTable.svelte` - attribut `data-tour` sur la racine
- `web/tests/tour.test.ts` - answerM2, devinette du module 2, preparation et retablissement, encart (rendu serveur), trace EM truquee
- `web/tests/tour-section.test.ts` - cibles et placement du module 2 dans la page (etendu au module 3 par 05-08)

## Decisions Made

Voir `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Les racines des sous-sections ont deja un id : pas de `id="tour-target-*"`**
- **Found during:** Tache 2
- **Issue :** le plan demande `data-tour` ET `id="tour-target-history|emcurve|compare"` sur l'element racine de `HistoryBrowser`, `EmCurve` et `EstimateTable`. Ces racines portent deja `id="est-historique"`, `id="est-em"`, `id="est-comparaison"` (la navigation interne et les liens de la page en dependent) ; un element n'a qu'un id, et cibler un element interne (au plus un par composant, toujours rendu) aurait surligne un fragment sans rapport avec le titre de l'etape.
- **Fix :** `data-tour="history|emcurve|compare"` sur les racines (criteres d'acceptation verifies, et marge de defilement sous le bandeau collant), et les etapes 1, 3 et 4 du module 2 visent les ids publics existants par `anchor(...)`, comme l'etape 2 le fait deja pour `est-etape-e`. Le plan 05-04 avait prevu ce mecanisme (« element dont l'id public existe deja »).
- **Files modified:** `web/src/core/tour/steps.ts`, `web/src/ui/HistoryBrowser.svelte`, `web/src/ui/EmCurve.svelte`, `web/src/ui/EstimateTable.svelte`, `web/tests/tour-section.test.ts`
- **Verification:** `tour-section.test.ts` (chaque etape pointe un id present une fois) ; controle e2e ponctuel : surbrillance posee puis retiree a chaque etape.
- **Committed in:** `969a7dd`

**2. [Rule 2 - Missing critical] Exactitude de la devinette dans deux cas que le plan ne decrivait pas**
- **Found during:** Tache 1 (conception)
- **Issue :** (a) un EM dont l'execution a echoue (`impossible` ou `bug`) peut avoir un debut de trace monotone : dire « sans jamais baisser » serait inexact ; (b) les nombres de la justification formates a la valeur de la langue au clic resteraient figes apres une bascule de langue.
- **Fix :** (a) `up` exige `em.status === 'ok'` en plus de la monotonie ; (b) `params.first`, `params.last` et `params.it` sont des accesseurs formates au rendu (le contrat `TourAnswer` est inchange).
- **Files modified:** `web/src/state/tour.svelte.ts`
- **Verification:** test « les nombres suivent la langue » ; trace truquee non monotone sans option juste.
- **Committed in:** `0bb92b2`

**3. [Rule 3 - Blocking] `GuidedTour.svelte` etendu (fichier hors de la liste du plan)**
- **Found during:** Tache 1
- **Issue :** la preparation du module 2 ne regle rien quand l'historique n'a aucune donne cachee, mais l'encart annoncait toujours « la visite regle la page : . » ; et le bouton « Retablir » ne lisait que `saved` (reglage du module 1).
- **Fix :** l'annonce n'est rendue que si `prepareChanges(module)` n'est pas vide ; le bouton lit `hasSavedSetting(module)`.
- **Files modified:** `web/src/ui/GuidedTour.svelte`
- **Verification:** tests du rendu serveur de l'encart du module 2 (avec et sans donne cachee) ; tests du module 1 inchanges et verts.
- **Committed in:** `0bb92b2`

**4. [Rule 3 - Blocking] Dependances npm installees par `npm ci`**
- Le worktree n'avait pas `node_modules` ; `npm --prefix web ci` depuis le lockfile approuve, aucun paquet ajoute ni modifie.

---

**Total deviations:** 4 (1 Rule 2, 3 Rule 3)
**Impact on plan:** la deviation 1 change la cible technique de trois etapes (l'element et la surbrillance restent ceux que le plan veut : la sous-section) ; aucun contrat entre plans ne change (les noms de l'interface du plan sont tous presents). Le plan 05-13 doit viser `#est-historique`, `#est-em` et `#est-comparaison` pour `data-tour-target`, pas `#tour-target-*`.

## Issues Encountered

- Premier passage e2e (estimation, em-curve, i18n, smoke, mobile : 88 tests, desktop et Pixel 7) : 5 delais de 30 s sur des tests sans lien (mobile x3, em-curve, i18n) pendant que l'autre worktree travaillait ; relances seuls (`--last-failed`) : 5 sur 5 verts. Meme symptome de charge que celui note aux plans 05-02 et 05-04.
- Premiere version du test de placement : l'index de `data-testid="tour-m2"` tombait apres la balise `<section` ; corrige par l'index de `<section class="tour`.

## Known Stubs

Aucun. `answerFor` renvoie encore `null` pour le module 3 et `tourLocked` reste `false` : points d'extension du plan 05-08.

## Threat Flags

Aucune surface nouvelle. T-05-14 : `setReveal(false)` a la preparation, `answerM2` ne recoit que la trace, tests. T-05-15 : verdict calcule sur la trace reelle, cas non monotone sans option juste (trace truquee), tests. T-05-SC : aucun paquet ajoute.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Le plan 05-08 (module 3) reutilise `hasSavedSetting`, `savedM2`/`preparedM2` comme modele pour son reglage et ajoute `answerFor('m3')`, `prepareChanges('m3')`, `tourLocked('m3')` ; `tour-section.test.ts` est a etendre au module 3.
- A faire au plan 05-13 : e2e committe de la visite du module 2 (le controle ponctuel est passe en desktop et Pixel 7, son fichier n'est pas conserve) et verification visuelle a 390 px de la surbrillance d'une sous-section entiere.
- A relire par un humain en fin de phase : ton des textes de la visite du module 2.

## Self-Check: PASSED

- Fichiers : `web/tests/tour-section.test.ts` cree et present ; fichiers modifies presents (`answers.ts`, `steps.ts`, `tour.svelte.ts`, `Estimation.svelte`, `GuidedTour.svelte`, `HistoryBrowser.svelte`, `EmCurve.svelte`, `EstimateTable.svelte`, `tour.test.ts`).
- Commits `0bb92b2`, `79a2546`, `969a7dd` presents dans l'historique ; RED (`79a2546`) avant GREEN (`969a7dd`).
- Criteres d'acceptation : `grep -c "export function answerM2"` = 1 ; `GuidedTour module="m2"` = 1 ; `data-tour="history|emcurve|compare"` = 1 chacun.
- `npm --prefix web test` (94 fichiers, 2533 tests) vert ; `npm --prefix web run check` 0 erreur ; `npm --prefix web run build` reussi ; e2e : 83 verts au premier passage, 5 delais rejoues seuls et verts, controle ponctuel de la visite vert.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
