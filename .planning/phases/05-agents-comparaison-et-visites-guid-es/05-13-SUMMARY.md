---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 13
subsystem: testing
tags: [vitest, playwright, svelte-ssr, metamorphic-test, static-guards, e2e, readme]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "stores agents/tour/liveplay, composants #agents, moyenne, visites (plans 05-02 a 05-12, 05-14)"
provides:
  - "test metamorphique de non-fuite de #agents (HTML rendu, moyenne comprise) avec controle positif"
  - "gardes statiques de la phase 5 : natures de nombre, pas de tri, graphiques et tables des agents"
  - "e2e agents, visites guidees et 390 px sur navigateur reel (36 tests passes sur desktop et mobile)"
  - "section README « Module 3 du simulateur : agents, comparaison et visites guidees »"
affects: [verification de phase 5, UAT de la phase 5]

actuals:
  tokens: 13740
  tasks: 3
  commits: 4

plan_head_before: 3f50e02752baa3227c252776e77acad82a000df6
plan_head_after: 1c598694cbb75ec766c7d4bd50e4017c55e29063

tech-stack:
  added: []
  patterns:
    - "test metamorphique sur le HTML rendu : remplacer une carte cachee, rejouer, comparer octet pour octet, avec controle positif apres la revelation"
    - "garde statique par nature de nombre : chaque data-source n'est emis que par son composant, jamais calcule"

key-files:
  created:
    - web/tests/agents-leak.test.ts
    - web/e2e/agents.spec.ts
    - web/e2e/tour.spec.ts
  modified:
    - web/tests/live-static.test.ts
    - web/tests/agents-average-ui.test.ts
    - web/e2e/mobile.spec.ts
    - web/src/ui/AverageTable.svelte
    - web/src/ui/AgentValueTable.svelte
    - web/src/ui/DrawDisclosure.svelte
    - README.md

key-decisions:
  - "Les bornes d'un intervalle de la moyenne sont chacune une SimNumber ; l'enveloppe de l'intervalle n'a plus de data-source, pour que seule SimNumber emette la nature « simulation »"
  - "Les regions defilantes des tables d'agents sont positionnees (position: relative), comme les autres tables du projet, pour contenir les visually-hidden absolus des badges"
  - "L'e2e local tourne reellement (bibliotheques Chromium en espace utilisateur presentes) : E2E-PASSED, aucun report"

requirements-completed: [LIVE-07, LIVE-08, LIVE-09, WEB-09]

coverage:
  - id: D1
    description: "Non-fuite de #agents avant « Reveler J1 » : remplacer la carte cachee de J1 dans une main non vue ne change pas un octet de #agents (moyenne comprise), et le meme comparateur voit la difference apres la revelation"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-leak.test.ts#remplacer la carte cachee de J1 dans une main que l'apprenant n'a pas vue ne change aucun octet de #agents, moyenne comprise"
        status: pass
      - kind: unit
        ref: "web/tests/agents-leak.test.ts#controle positif : apres « Reveler J1 », le meme comparateur voit une transformation qui change l'issue d'un agent"
        status: pass
    human_judgment: false
  - id: D2
    description: "Gardes statiques de la phase 5 : natures de nombre emises par leur seul composant, aucun tri dans les composants d'agent et de moyenne, AgentCurve et AverageBand reconnus comme graphiques, tables des agents en region defilante, chaque regle avec son test negatif"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/live-static.test.ts#phase 5 : natures de nombre et ordre des agents (plan 05-13, D-13, D-07, T-05-33)"
        status: pass
    human_judgment: false
  - id: D3
    description: "e2e de #agents sur navigateur reel : etat cache, focus de la moyenne (ag-avg-cancel puis ag-avg-run), revelation (cinq ag-vals-* dans l'ordre fixe, ag-table, ag-regret-you, deux courbes), moyenne perimee a l'horizon"
    requirement: LIVE-07
    verification:
      - kind: e2e
        ref: "web/e2e/agents.spec.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "e2e des visites : ouverture a la premiere venue, repli apres rechargement, Echap, « Terminer la visite » et focus, une seule cible, partie verrouillee du module 3 intacte"
    requirement: WEB-09
    verification:
      - kind: e2e
        ref: "web/e2e/tour.spec.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Aucun defilement horizontal de la page a 390 px aux ancres agents, agents-why, agents-gain, agents-moyenne avec les trois visites ouvertes, apres la moyenne et apres la revelation, en francais puis en anglais"
    requirement: WEB-09
    verification:
      - kind: e2e
        ref: "web/e2e/mobile.spec.ts#390 px : [e2e-mobile-390] #agents tient dans la largeur"
        status: pass
    human_judgment: false
  - id: D6
    description: "Section README sur les cinq agents, la regle d'information cachee, le regret pseudo-espere, la moyenne et les visites, sans promesse excessive"
    requirement: LIVE-09
    verification: []
    human_judgment: true
    rationale: "La justesse d'un texte de documentation se relit ; chaque affirmation a ete recoupee avec le code et les dictionnaires, mais aucun test ne l'asserte."

duration: "environ 70 min dont environ 50 min d'attente du verrou e2e partage"
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 13: non-fuite, gardes statiques, e2e et README Summary

**Test metamorphique sur le HTML rendu de #agents (carte cachee de J1 remplacee, moyenne comprise, octet pour octet, avec controle positif), gardes statiques par nature de nombre, 36 e2e passes sur navigateur reel, et un bogue de largeur reel a 390 px corrige.**

## Performance

- **Duration:** environ 70 min (dont environ 50 min d'attente du verrou e2e partage avec les autres worktrees)
- **Completed:** 2026-12-28T17:50:21Z
- **Tasks:** 3
- **Files modified:** 10 (3 crees)

## Accomplishments

- `web/tests/agents-leak.test.ts` : cherche, parmi 24 donnes d'etape 2, une main ou J1 s'est couche sans montrer sa carte et ou une autre carte (jamais celle de J2) donne la meme premiere action de J1, la meme reponse de l'apprenant, la meme derniere action et le meme gain. Il rejoue la partie (agents synchrones, moyenne reduite a 2 J1), rend `App` cote serveur, extrait `#agents` en comptant les `<section>` imbriquees et exige un HTML identique. Le test echoue explicitement s'il ne trouve aucune main transformable, verifie que deux rendus du meme etat sont identiques, essaie toutes les transformations des six premieres mains, et le controle positif (apres `revealLive()`) trouve une transformation qui change le HTML.
- `web/tests/live-static.test.ts` : les composants qui importent `state/agents` ou `state/tour` sont des composants du module (30 reconnus, garde « au moins N » relevee) ; `AgentCurve` et `AverageBand` sont des graphiques ; chaque `data-source` `draw`, `oracle`, `simulation`, `masked` n'est emis que par `DrawNumber`, `OracleNumber`, `SimNumber`, `MaskedValue`, et jamais calcule (`data-source={...}`) ; aucun `.sort(` ni `.toSorted(` dans `Agent*`, `Average*`, `averageBand.ts` ; les tables des agents sont en region defilante ; un test negatif sur fichier temporaire pour chaque nouvelle regle.
- e2e : `agents.spec.ts` (un parcours : etat cache, moyenne avec focus, revelation, horizon), `tour.spec.ts` (quatre tests `[e2e-tour-*]`), `mobile.spec.ts` (quatre ancres de plus dans la boucle, lien `nav.agents`, un test `[e2e-mobile-390]`).
- README : section « Module 3 du simulateur : agents, comparaison et visites guidees » avant « Lancer » ; elle ne promet ni victoire de l'agent VOI ni contraste frequent entre plug-in et bayesien.

## Task Commits

1. **Tache 1 (tracer) : test metamorphique et gardes statiques** - `ce762a4` (test)
2. **Tache 2 : e2e agents, visites, 390 px** - `a8b99c2` (fix : bogue de largeur trouve par l'e2e) puis `967ec4e` (test)
3. **Tache 3 : README** - `1c59869` (docs)

**Plan metadata:** commit `docs(05-13)` de ce SUMMARY.

Verification du tracer (porte de la tache 1) : `npm --prefix web test -- agents-leak live-static agents-section agents-average-ui` (111 tests passes) et `npm --prefix web run check` (0 erreur) passes avant d'etendre ; le tracer est donc verifie de bout en bout avant les e2e (« Tracer verified end-to-end - expanding »).

## Files Created/Modified

- `web/tests/agents-leak.test.ts` - non-fuite de `#agents`, controle positif
- `web/tests/live-static.test.ts` - gardes de la phase 5 etendues, tests negatifs
- `web/tests/agents-average-ui.test.ts` - les intervalles de la moyenne se lisent par leurs bornes (`ci-lo`, `ci-hi`, `spread-lo`, `spread-hi`)
- `web/src/ui/AverageTable.svelte` - l'enveloppe d'intervalle ne porte plus `data-source`, ses deux `SimNumber` ont un `data-testid`
- `web/src/ui/AgentValueTable.svelte`, `web/src/ui/DrawDisclosure.svelte` - region defilante positionnee
- `web/e2e/agents.spec.ts`, `web/e2e/tour.spec.ts`, `web/e2e/mobile.spec.ts` - e2e
- `README.md` - section de la phase 5

## E2E locaux

Commande (bibliotheques Chromium en espace utilisateur presentes, navigateur Playwright installe, rien telecharge) :

```
flock <scratchpad>/e2e.lock env CI=1 LD_LIBRARY_PATH=<CHROMELIBS>/usr/lib/x86_64-linux-gnu:<CHROMELIBS>/lib/x86_64-linux-gnu \
  npm --prefix web run e2e -- e2e/agents.spec.ts e2e/tour.spec.ts e2e/mobile.spec.ts --reporter=line
```

Code de sortie : 0. Precede de `npm --prefix web run check` (0 erreur), `npm --prefix web test` (103 fichiers, 2809 tests), `npm --prefix web run build`, `npm --prefix web run check:dist` (OK) et `npm --prefix web run e2e:list` (508 tests, dont les nouveaux fichiers), puis de `python3 -m unittest` (243 tests OK) et `python3 -m scripts.export_fixtures --check` (fixtures a jour).

E2E-PASSED: 36 passed (4.7m)

Fin du rapport `line` : `36 passed (4.7m)` sur les projets `desktop` et `mobile` (agents 2, tour 8, mobile 26 dont les 2 nouveaux). Les huit assertions du plan sont executees : [e2e-agents-hidden], [e2e-agents-reveal] et [e2e-agents-focus] (`test.step` de `agents.spec.ts`), [e2e-tour-persist], [e2e-tour-keyboard], [e2e-tour-target] et [e2e-tour-locked] (`tour.spec.ts`), [e2e-mobile-390] (`mobile.spec.ts`). Les 4,7 minutes comptent l'attente du verrou partage.

## Decisions Made

- Le garde « simulation par SimNumber seul » a rendu l'enveloppe `range` de `AverageTable` fautive : elle portait `data-source="simulation"` sans etre un `SimNumber`. Plutot que d'exempter le fichier, l'enveloppe est devenue neutre et chaque borne (une `SimNumber`) porte la nature et la methode ; le test d'interface en lit les bornes. Le garde reste litteral, sans exception.
- Les e2e des agents ralentissent le processeur (`slowCpu`) seulement pour observer la moyenne en cours (focus sur `ag-avg-cancel`, `<progress>`, `aria-busy`), avec clic `noWaitAfter`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Debordement de 35 px de la page a 390 px apres la revelation**
- **Found during:** Tache 2 (e2e `mobile.spec.ts`, nouveau test `[e2e-mobile-390]` et test existant du module 3, projet `desktop` seulement)
- **Issue:** `scrollWidth` = 425 pour `innerWidth` = 390 des que la carte de l'agent VOI montre sa table de valeurs. Les `visually-hidden` des badges de methode (`position: absolute`, a leur position statique dans la 3e colonne, x = 424) echappaient a l'ecretage de la region defilante `.scroll`, qui n'etait pas positionnee. Le test existant du module 3 (« apres la revelation, a #apprentissage ») echouait deja pour la meme raison depuis que la revelation montre ces tables ; le projet `mobile` (mode mobile de Chromium) masque le defaut.
- **Fix:** `position: relative` sur `.scroll` de `AgentValueTable.svelte` et de `DrawDisclosure.svelte` (meme motif que `AgentTable`, `AverageTable`, `PosteriorTable`...), localise par dichotomie des sections puis par la liste des rectangles de la table.
- **Files modified:** `web/src/ui/AgentValueTable.svelte`, `web/src/ui/DrawDisclosure.svelte`
- **Verification:** `mobile.spec.ts` complet sur les deux projets : 26 passes ; le test existant du module 3 repasse aussi.
- **Committed in:** `a8b99c2`

**2. [Rule 3 - Blocking] Garde statique « simulation par SimNumber seul » incompatible avec l'enveloppe d'intervalle de `AverageTable`**
- **Found during:** Tache 1 (ecriture de la garde de nature de nombre)
- **Issue:** `AverageTable.svelte` emettait `data-source="simulation"` sur ses enveloppes d'intervalle (ci, spread), hors de `SimNumber`.
- **Fix:** voir « Decisions Made » ; `agents-average-ui.test.ts` lit les quatre bornes par leur `data-testid`.
- **Files modified:** `web/src/ui/AverageTable.svelte`, `web/tests/agents-average-ui.test.ts`
- **Verification:** `agents-average-ui` et `live-static` passent ; la suite complete aussi.
- **Committed in:** `ce762a4`

---

**Total deviations:** 2 auto-fixed (1 bogue, 1 bloquant)
**Impact on plan:** deux fichiers de production touches hors de `files_modified` pour une ligne de CSS chacun, et un fichier de composant de la moyenne ; aucun changement de comportement visible ni de contrat de donnees. Aucun nouveau paquet.

## Issues Encountered

- Le test existant `mobile.spec.ts` du module 3 (« apres la revelation ») echouait sur le projet `desktop` avant le correctif de la deviation 1 ; il n'est plus en echec.
- `vitest` n'affiche pas `console.log` ici : la recherche de la main transformable a ete verifiee en levant une erreur dans un test jetable (supprime). La premiere main transformable de la graine par defaut est la main 4 (J1 Valet, J2 Roi, J1 mise, l'apprenant se couche).

## Known Stubs

Aucun.

## Threat Flags

Aucun nouveau point d'entree, chemin d'authentification ni acces fichier : seuls des tests, un attribut de rendu et deux lignes de CSS ont change.

## User Setup Required

None - no external service configuration required.

## Éléments pour l'UAT de la phase

Les huit assertions e2e du plan sont executees et passees ici (voir « E2E locaux ») ; la passe e2e complete de l'orchestrateur avant la verification de phase reste la porte d'apres fusion. Restent pour l'UAT, parce qu'aucun test ne les asserte sur un vrai appareil :

- (d) Moyenne complete sur 200 mains en environ 100 s sans geler la page (plan 05-10). Mesure du plan 05-10 sur machine chargee, en Node : 30 J1 x 200 mains extrapole a environ 310 s ; sur machine au repos, mesure de l'orchestrateur : 30 J1 x 100 mains environ 36 s et x 200 mains environ 95 s. Le present e2e n'a lance que 3 mains (moyenne en une dizaine de secondes meme avec le processeur ralenti huit fois) : la duree et la fluidite de la page sur 200 mains restent a verifier a la main sur un vrai navigateur, avec l'arret en cours de calcul.
- (e) Rattrapage des agents et rejeu de l'horizon sur une longue partie (plan 05-07) : cout mesure du `setHorizon(200)` jusqu'a la fin de la file : 2,5 s a 220 mains et 21,5 s a 450 mains (machine partagee, bornes hautes), a verifier sur un vrai navigateur que l'attente est annoncee (`agents.horizon.changed`, puis `agents.lag`) et acceptable.
- (f) Lisibilite au doigt et a l'oeil a 390 px des cartes, tables, bandes et du contour de surbrillance des visites (plans 05-04, 05-09, 05-11, 05-12). Les e2e ne mesurent que la largeur de la page et la position des regions, pas la lisibilite.
- (g) Relecture humaine du texte de la section README de la phase 5 (justesse et ton), le seul livrable sans test.

## Next Phase Readiness

La phase 5 n'a plus de plan a executer : la verification de phase peut commencer apres la fusion et la passe e2e complete de l'orchestrateur. Aucun bloquant connu ; les points (d), (e), (f), (g) ci-dessus sont a l'UAT.

## Self-Check: PASSED

- Fichiers crees presents : `web/tests/agents-leak.test.ts`, `web/e2e/agents.spec.ts`, `web/e2e/tour.spec.ts`.
- Commits presents dans la branche : `ce762a4`, `a8b99c2`, `967ec4e`, `1c59869`.
- Criteres d'acceptation : `grep -c "resetLivePlay(" web/tests/agents-leak.test.ts` >= 1, `grep -c "AverageBand" web/tests/live-static.test.ts` >= 1, `grep -c "toSorted" web/tests/live-static.test.ts` >= 1, `ag-avg-cancel` dans `agents.spec.ts`, `tour-m1` dans `tour.spec.ts`, `agents-moyenne` dans `mobile.spec.ts`, une seule section README `## Module 3 du simulateur : agents` et `kuhn.tour` present.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
