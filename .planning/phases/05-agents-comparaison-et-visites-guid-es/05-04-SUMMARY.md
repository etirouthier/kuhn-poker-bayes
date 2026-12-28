---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 04
subsystem: ui
tags: [svelte, typescript, vitest, guided-tour, localstorage, a11y, exact-rationals]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "catalogue tour.* (87 cles FR/EN), garde statique localStorage limitee a state/tour.svelte.ts (plan 05-02)"
  - phase: 01-calculateur
    provides: "bayesTable exact, scenario (carte de J2, coup de J1, profil, curseurs), Frac"
provides:
  - "core/tour/steps.ts : TOUR_MODULES, TOUR_STEPS (4/4/5), TOUR_OPTIONS, tourStorageKey, TOUR_M1_CONTEXT, TOUR_M3_HANDS, targetId"
  - "core/tour/answers.ts : answerM1 (verdict up/down/same sur la table de Bayes exacte, null si impossible)"
  - "state/tour.svelte.ts : tourView, tourStatus, readSeen/markSeen gardes, toggle/next/prev/finish/close, chooseOption/checkGuess/retryGuess, guessVerdict/guessStale/dropStaleGuess, prepareTour/enterStep/restoreTour, tourLocked"
  - "GuidedTour.svelte (encart repliable sans modale, surbrillance d'un element reel) et GuessQuestion.svelte (devinette a choix multiple calculee)"
  - "visite du module 1 en tete de #calculateur ; cibles data-tour=bayes et data-tour=ev"
affects: [05-06, 05-08, 05-13, 05-14, visite guidee des modules 2 et 3]

actuals:
  tokens: 18000
  tasks: 3
  commits: 6

tech-stack:
  added: []
  patterns:
    - "reponse de devinette generique TourAnswer {correct, also, key, params, refs, rationals} : les modules 2 et 3 ajoutent leur answerFor sans toucher aux composants"
    - "preparation a l'entree sur l'etape (enterStep) une fois par ouverture, memoire en copie profonde, retablissement champ par champ"
    - "reponse perimee detectee par la cle du reglage de la page (situationKey) et retiree par un effet"

key-files:
  created:
    - web/src/core/tour/steps.ts
    - web/src/core/tour/answers.ts
    - web/src/state/tour.svelte.ts
    - web/src/ui/GuidedTour.svelte
    - web/src/ui/GuessQuestion.svelte
    - web/tests/tour.test.ts
  modified:
    - web/src/ui/Calculator.svelte
    - web/src/ui/BayesTable.svelte
    - web/src/ui/EvTable.svelte
    - web/src/state/scenario.svelte.ts
    - web/e2e/calculator.spec.ts

key-decisions:
  - "La bonne reponse du module 1 est calculee pour la mise de J1 que la question nomme (a1 = mise), avec la carte de J2 et le profil de J1 de la page : la question dit « une fois qu'il a mise », la reponse ne depend donc pas du coup que l'apprenant a choisi ensuite."
  - "Une reponse calculee est retiree des que la carte de J2 ou le profil de J1 change : le calcul affiche ne contredit jamais la table a l'ecran (le choix reste coche)."
  - "L'option « Elle devient egale a 1 » est donnee pour vraie (champ also) quand la mise rend la carte certaine, au lieu d'etre marquee fausse."
  - "La preparation de la page se fait a l'entree sur l'etape qui prepare (ouverture, Suivant, Precedent), une seule fois par ouverture ; Retablir ne re-prepare pas."
  - "markSeen est appele par un effet de GuidedTour (visite ouverte), pas a l'initialisation du module : les visites des modules 2 et 3 n'ecrivent rien tant que leur encart n'existe pas."

patterns-established:
  - "Un encart de visite n'ajoute aucun <header> : le bandeau de la page reste le seul (les e2e le designent par sa balise)"
  - "Les data-testid d'une section a liste exacte (D-14) sont ajoutes a la liste du test e2e quand un composant y entre"

requirements-completed: [WEB-09]

coverage:
  - id: D1
    description: "Encart de visite repliable en tete de #calculateur sous le lead, sans modale ni calque ; bascule aria-expanded, Echap replie et rend le focus a la bascule"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#page : la visite du module 1 ouvre le calculateur"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#encart de visite du module 1 (rendu serveur)"
        status: pass
      - kind: e2e
        ref: "web/e2e/tour-tmp.spec.ts#visite du module 1 (controle ponctuel, non commite, desktop et mobile)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Quatre etapes dans l'ordre fixe, Precedent aria-disabled a l'etape 1, « Terminer la visite » a la derniere (replie, annonce tour.done), une seule annonce par changement"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#etapes : ordre fixe et navigation"
        status: pass
    human_judgment: false
  - id: D3
    description: "Surbrillance d'un seul element reel de la page (data-tour-target), retiree au changement d'etape, au repli et a la fin"
    requirement: WEB-09
    verification:
      - kind: e2e
        ref: "web/e2e/tour-tmp.spec.ts#visite du module 1 (controle ponctuel, non commite)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Ouverte a la premiere venue puis repliee ; cle kuhn.tour.m1.v1 = \"1\" ; toute autre valeur ou un stockage qui leve : non vue, sans exception ni message"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#memoire « vue » : stockage garde (D-17, T-05-08)"
        status: pass
      - kind: e2e
        ref: "web/e2e/tour-tmp.spec.ts#stockage bloque (controle ponctuel, non commite)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Devinette a choix multiple (quatre options, ordre fixe, aucune cochee), calcul non montre avant une reponse, bonne reponse et nombres de la justification calcules sur la table de Bayes exacte, pas de score"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#answerM1 : la reponse vient de la table de Bayes exacte (T-05-10)"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#devinette : ordre des gestes et verrouillage (store)"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#devinette : rendu de GuessQuestion dans l'encart (rendu serveur)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Preparation de la page annoncee puis faite (J2 Dame, J1 mise, J1 Nash au alpha d'ouverture), reglage memorise en copie, « Retablir mon reglage » champ par champ sans ecraser un changement de l'apprenant ; la page reste telle quelle a la fin"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#preparation de la page (D-18)"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#entree sur une etape : la preparation a lieu au passage sur l'etape qui prepare, une seule fois"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#cibles du module 1 dans la page (rendu serveur)"
        status: pass
    human_judgment: false
  - id: D7
    description: "A 390 px le contour de surbrillance (decalage 4 px + trait 3 px) ne depasse jamais de la fenetre et l'encart tient dans la largeur"
    requirement: WEB-09
    verification:
      - kind: e2e
        ref: "web/e2e/tour-tmp.spec.ts#mobile : la visite tient dans la largeur (scrollWidth, controle ponctuel, non commite)"
        status: pass
    human_judgment: true
    rationale: "Le controle mesure scrollWidth du document a 390 px a l'etape 1 et 2 ; l'aspect du contour (visibilite, chevauchement avec un voisin) est un controle visuel, deja designe vérité backstop et repris au plan 05-13."
  - id: D8
    description: "Ton et justesse des textes de la visite et de la justification (aucune promesse de preuve, aucun score)"
    verification: []
    human_judgment: true
    rationale: "Les textes viennent du catalogue du plan 05-02 ; leur exactitude et leur ton relevent de la relecture humaine de fin de phase (T-05-03)."

duration: 90min
completed: 2026-12-28
status: complete
plan_head_before: c796994d4974ebca1ea1e74390d5b1069477d099
plan_head_after: 313bd813ac6836dbd1617d1f1b6bf1d0f9f62ca5
commits: 6
---

# Phase 5 Plan 04: socle de la visite guidee et visite du module 1 Summary

**Visite guidee du module 1 (encart repliable sans modale, surbrillance d'un element reel, memoire « vue » gardee, devinette dont la reponse et les nombres sont calcules sur la table de Bayes exacte, preparation de la page et « Retablir mon reglage »), avec un socle generique que les modules 2 et 3 reutilisent.**

## Performance

- **Duration:** ~90 min (attente des suites de tests et des e2e comprise)
- **Started:** 2026-12-28T10:45:00Z (approx.)
- **Completed:** 2026-12-28
- **Tasks:** 3 (tracer, tdd, tdd)
- **Files modified:** 11 (6 crees, 5 modifies)

## Accomplishments

- **Encart de visite** en premier element de `#calculateur` apres le `lead` : `<section>` repliable (`aria-expanded`/`aria-controls`), ni modale ni calque ni trappe de focus, Echap replie et rend le focus a la bascule, le focus reste sur le bouton clique a chaque etape, une seule annonce « Etape k sur n : titre » par changement, `tour.done` a la fin.
- **Surbrillance** d'un seul element reel (`data-tour-target="true"`, contour 3 px pointille `--accent`), pose et retiree par un effet : changement d'etape, repli, fin, destruction.
- **Memoire « vue »** : `kuhn.tour.m1.v1` = `"1"` ; autre valeur, absence de `window` ou stockage qui leve : « non vue », aucun message ; verifie par tests unitaires (stockage qui leve, valeurs `"true"`, `"0"`, `""`) et dans Chromium (stockage bloque : ouverte a chaque venue, aucune erreur de page).
- **Devinette** `answerM1` : compare posterior et prior de la carte c1b avec l'egalite exacte des rationnels (`up` 1/2 vers 3/4 sous Nash, `same`, `down`, `null` si impossible). Rien n'est ecrit en dur : les nombres de la justification viennent de `Frac` sur la table de la page.
- **Preparation et retablissement** : J2 Dame, J1 mise, J1 Nash au alpha d'ouverture, reglage anterieur en copie profonde, retablissement champ par champ (un champ que l'apprenant a change depuis reste a lui).
- **Cibles** `data-tour="bayes"` et `data-tour="ev"` sur les racines de `BayesTable` et `EvTable`, et `data-tour="calculator"` sur `.calc-inputs`.

## Task Commits

1. **Tache 1 (tracer) : visite du module 1 ouverte a la premiere venue, etapes et surbrillance** - `9e9b008` (feat)
2. **Tache 2 : devinette du module 1** - RED `b27eeeb` (test), GREEN `1d3a467` (feat)
3. **Tache 3 : cibles, preparation et retablissement** - RED `838b130` (test), GREEN `4623218` (feat)
4. **Correction apres e2e : un seul `<header>`, liste D-14 des data-testid** - `313bd81` (fix)

Tracer : `<verify>` automatise seul en mode `end-of-phase` : relance (tour, purity, check) avant d'etendre, vert (« Tracer verified end-to-end — expanding »).

## TDD Gate Compliance

Taches 2 et 3 (`tdd="true"`), plan `type: execute` : sequence RED puis GREEN respectee pour chacune.

- **RED tache 2** (`b27eeeb`) : 19 tests de `web/tests/tour.test.ts` echouent sur leurs assertions prevues (`expected null not to be null`, `expected false to be true`, `expected function to throw`, fieldset de devinette absent du rendu) contre des stubs (`answerM1` renvoie `null`, fonctions du store sans effet). Les 22 tests precedents restent verts. Evaluation semantique : les tests cibles s'executent (pas d'erreur d'import ni de syntaxe), l'echec porte sur le comportement prevu.
- **RED tache 3** (`838b130`) : 17 tests echouent sur leurs assertions (reglage non prepare, `saved` reste `null`, cibles `data-tour` absentes, bouton de retablissement absent) contre des stubs sans effet ; les tests de refus (sans reglage memorise, hors etape qui prepare) passent des le RED, ils gardent le GREEN.
- Le classifieur `gsd_run check tdd-red-evidence` n'a pas ete lance : la configuration n'active pas `workflow.tdd_mode` et le plan n'est pas `type: tdd`.

## Files Created/Modified

- `web/src/core/tour/steps.ts` - modules, etapes (4/4/5), options, cle de stockage versionnee, contexte du module 1
- `web/src/core/tour/answers.ts` - `answerM1` (pur, ne lit ni l'etat ni la carte cachee)
- `web/src/state/tour.svelte.ts` - stockage garde, navigation, annonce, devinette, preparation, retablissement
- `web/src/ui/GuidedTour.svelte` - encart, surbrillance, Echap, annonce de preparation, bouton de retablissement
- `web/src/ui/GuessQuestion.svelte` - devinette (options natives, marques texte + icone, justification par `Frac`)
- `web/src/ui/Calculator.svelte` - `<GuidedTour module="m1" />` apres le lead, cible `calculator`
- `web/src/ui/BayesTable.svelte`, `web/src/ui/EvTable.svelte` - attributs `data-tour` et `id` sur la racine
- `web/src/state/scenario.svelte.ts` - `DEFAULT_ALPHA_K` exporte (valeur d'ouverture d'alpha, source unique)
- `web/tests/tour.test.ts` - 67 tests (stockage, etapes, devinette, preparation, cibles, rendu)
- `web/e2e/calculator.spec.ts` - la liste exacte D-14 des data-testid de `#calculateur` admet ceux de la visite

## Decisions Made

Voir `key-decisions`. Points a retenir pour les plans 05-06 et 05-08 :

- `answerFor(m)` (interne a `tour.svelte.ts`) renvoie `null` pour m2 et m3 : chaque plan y ajoute sa reponse ; `TourAnswer.refs` (noms de cartes ou d'actions traduits au rendu) et `also` (autres options vraies) s'ajoutent au contrat du plan.
- `TourViewState.saved` et `prepared` sont typees `M1Setting` ; les plans suivants elargissent ce type en union.
- `questionRefs(m)` et `prepareChanges(m)` sont a etendre pour m2 et m3 (parametres de `tour.m2.q`, `tour.m3.q`, `tour.prep.m2`, `tour.prep.m3`).
- `tourLocked(m)` renvoie `false` pour tous les modules ; le plan 05-08 le definit pour m3. Les rendus `tour.locked` et `tour.guess.locked` sont deja en place.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `DEFAULT_ALPHA_K` exporte depuis le store du scenario**
- **Found during:** Tache 1
- **Issue:** « setAlpha a la valeur par defaut du store » : cette valeur (2) n'etait qu'un litteral dans `scenario.svelte.ts`.
- **Fix:** constante exportee, utilisee pour l'etat initial et pour la preparation (une seule source).
- **Files modified:** `web/src/state/scenario.svelte.ts`
- **Committed in:** `9e9b008`

**2. [Rule 1 - Bug] Un second `<header>` dans l'encart cassait l'e2e du bandeau**
- **Found during:** verification e2e apres la tache 3 (`e2e/i18n.spec.ts` : `page.locator('header')` en mode strict)
- **Fix:** l'en-tete de l'encart est un `div` ; test unitaire qui interdit un second `<header>`.
- **Files modified:** `web/src/ui/GuidedTour.svelte`, `web/tests/tour.test.ts`
- **Committed in:** `313bd81`

**3. [Rule 1 - Bug] La liste exacte D-14 des `data-testid` de `#calculateur` refusait ceux de la visite**
- **Found during:** verification e2e apres la tache 3 (`e2e/calculator.spec.ts`, deux cas par projet)
- **Fix:** la liste admet les identifiants `tour-*-m1` (encart, devinette) ; elle continue de refuser toute ligne de valeur de partie.
- **Files modified:** `web/e2e/calculator.spec.ts`
- **Committed in:** `313bd81`

**4. [Rule 2 - Missing critical] Exactitude de la devinette dans quatre cas que le plan ne decrivait pas**
- **Found during:** Taches 2 et 3 (conception)
- **Issue:** (a) quand la mise rend la carte certaine (posterior 1), « Elle devient egale a 1 » est vrai en plus de « Elle augmente » : marquer l'une fausse serait inexact ; (b) la reponse calculee devient fausse si l'apprenant change la carte de J2 ou le profil de J1 apres le calcul ; (c) les noms de cartes de la justification etaient figes dans la langue du clic ; (d) la question dit « une fois qu'il a mise » : la reponse doit porter sur la mise meme si l'apprenant a ensuite choisi « check ».
- **Fix:** (a) champ `also` (options vraies aussi), `acceptedOptions` ; (b) `situationKey`, `guessStale`, `dropStaleGuess` et un effet qui retire la reponse perimee en gardant le choix ; (c) `TourAnswer.refs` traduit au rendu ; (d) la table est construite pour `TOUR_M1_CONTEXT.a1` avec la carte de J2 et le profil de la page.
- **Files modified:** `web/src/state/tour.svelte.ts`, `web/src/ui/GuessQuestion.svelte`, `web/src/ui/GuidedTour.svelte`
- **Committed in:** `1d3a467`

**5. [Rule 3 - Blocking] Dependances npm installees par `npm ci`**
- Le worktree n'avait pas `node_modules` ; `npm --prefix web ci` depuis le lockfile approuve, aucun paquet ajoute ni modifie.

---

**Total deviations:** 5 (2 Rule 1, 1 Rule 2, 2 Rule 3)
**Impact on plan:** ajouts de correction ou d'exactitude, aucun changement de contrat entre plans ; les noms de l'interface du plan (`tourView`, `tourStatus`, `chooseOption`, `checkGuess`, `retryGuess`, `prepareTour`, `restoreTour`, `toggleTour`, `nextStep`, `prevStep`, `finishTour`, `readSeen`, `markSeen`, `tourLocked`) sont tous presents.

## Issues Encountered

- Deux tests chronometres de la suite complete (`live-section.test.ts`, `liveplay-board.test.ts`) ont depasse leur delai de 5 s sous la charge parallele (deux executions de la suite, un test different a chaque fois) ; chacun passe seul. Meme symptome que celui note au plan 05-02, sans lien avec ce plan.
- Le controle e2e ponctuel a d'abord echoue sur `click()` d'un bouton `aria-disabled` (Playwright le traite comme desactive) : `click({ force: true })`, comme dans le reste du projet.

## Known Stubs

Aucun nombre ni donnee factice. `answerFor` renvoie `null` pour les modules 2 et 3 et `tourLocked` renvoie `false` : ce sont les points d'extension annonces par le plan pour 05-06 et 05-08, sans effet tant que leurs encarts n'existent pas.

## Threat Flags

Aucune surface nouvelle hors du modele de menaces du plan (T-05-08 : lecture et ecriture gardees de `kuhn.tour.m1.v1`, T-05-09 : un booleen, T-05-10 : reponse calculee).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Les plans 05-06 (module 2) et 05-08 (module 3) reutilisent `GuidedTour` et `GuessQuestion` sans les modifier : ils ajoutent `answerFor`, `questionRefs`, `prepareChanges`, `tourLocked` et leurs cibles.
- A faire plus tard (plan 05-13) : e2e committe de la visite et mesure `scrollWidth` a 390 px ; le controle ponctuel de ce plan (desktop et Pixel 7) est passe mais son fichier n'est pas conserve.
- A relire par un humain en fin de phase : ton des textes de la visite (T-05-03) et aspect du contour de surbrillance a 390 px.

## Self-Check: PASSED

- Fichiers crees presents : `steps.ts`, `answers.ts`, `tour.svelte.ts`, `GuidedTour.svelte`, `GuessQuestion.svelte`, `tour.test.ts`.
- Commits `9e9b008`, `b27eeeb`, `1d3a467`, `838b130`, `4623218`, `313bd81` presents dans l'historique.
- `npm --prefix web test` (90 fichiers) : vert, hors deux delais de 5 s sous charge qui passent seuls (voir Issues) ; `npm --prefix web run check` : 0 erreur ; `npm --prefix web run build` : reussi.
- Suite e2e complete (desktop et Pixel 7, 502 tests dont 6 du controle ponctuel de la visite, supprime ensuite) : 501 verts, 1 saute (deja saute avant ce plan).

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
