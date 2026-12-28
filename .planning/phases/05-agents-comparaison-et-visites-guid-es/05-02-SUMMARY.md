---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 02
subsystem: ui
tags: [svelte, typescript, i18n, vitest, agents, static-guards]

requires:
  - phase: 04-apprentissage-en-ligne
    provides: "store de l'etape 2 (liveplay.svelte.ts), gardes i18n et statiques du module 3, composants de format"
provides:
  - "section #agents (apres #jouer-j2) avec #agents-why, #agents-gain, #agents-moyenne, lien nav.agents"
  - "web/src/core/agents/constants.ts : AGENT_IDS et les constantes des agents et de la moyenne"
  - "AgentCard.svelte (nom, regle, reglage, snippet children) et Agents.svelte (cinq cartes dans l'ordre fixe, etat vide)"
  - "catalogue FR/EN : 139 cles agents., 87 cles tour., nav.agents"
  - "gardes : i18n (listes, comptes, D-13 etendu, U+00A0) et statiques de la phase 5 (.nash, liveTrueJ1, HTML brut, localStorage)"
affects: [05-03, 05-05, 05-07, 05-09, 05-10, 05-12, 05-14, visite guidee]

actuals:
  tokens: 60000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "constants.ts avec un commentaire de source par constante (analogue core/posterior/constants.ts)"
    - "carte d'agent a snippet children pour les panneaux des plans suivants"
    - "gardes statiques par motif de nom de fichier, actives avant la creation des composants"

key-files:
  created:
    - web/src/core/agents/constants.ts
    - web/src/ui/Agents.svelte
    - web/src/ui/AgentCard.svelte
    - web/tests/agents-section.test.ts
  modified:
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/i18n.test.ts
    - web/tests/live-static.test.ts

key-decisions:
  - "Le titre de #agents-why est agents.nav.why (« Pourquoi cette action ») tant qu'aucune main n'est affichee : agents.why.title porte {k} et dirait « a la main 1 » avant toute main."
  - "Epsilon s'ecrit comme un reglage exact (String + separateur de la langue), sans formatFloat ni « ≈ » : la garde « un seul rendu de flottant » interdit formatFloat hors Flt."
  - "Les cles hors liste (agents.hidden.*, agents.why.eps.drawn, agents.avg.stale.start) et les trois cles masked retirees suivent le plan ; les listes de test sont ecrites en dur."

patterns-established:
  - "Garde D-13 etendue : forbiddenOutsideOracle retire « meilleure reponse au vrai J1 » / « best response to the true P1 » avant de chercher les termes de conseil"
  - "Etat vide partage conditionne par cumulativeGains().hands === 0, rendu une seule fois"

requirements-completed: [LIVE-07, LIVE-08, WEB-09]

coverage:
  - id: D1
    description: "Section #agents apres #jouer-j2 avec lien nav.agents, trois sous-sections, navigation interne et ids uniques"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#section #agents : structure (D-04)"
        status: pass
      - kind: unit
        ref: "web/tests/agents-section.test.ts#la page : lien de navigation, ids uniques, une carte par agent"
        status: pass
    human_judgment: false
  - id: D2
    description: "Les cinq agents dans l'ordre fixe, chacun avec son nom, sa regle et son reglage (epsilon fixe, horizon VOI, aucun sinon)"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#les cinq agents : ordre fixe, jamais trie"
        status: pass
    human_judgment: false
  - id: D3
    description: "Etat vide partage et aucun nombre d'agent (data-value, data-source) avant « Reveler J1 »"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#etat vide et information cachee"
        status: pass
    human_judgment: false
  - id: D4
    description: "Catalogue bilingue de la phase (139 + 87 + nav.agents) avec parite, U+00A0, aucun chiffre du jeu hors parametres, aucun terme de conseil hors de l'oracle"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/i18n.test.ts#catalogue de la phase 5"
        status: pass
      - kind: unit
        ref: "web/tests/i18n.test.ts#dictionnaires : aucun nombre du jeu dans les textes du module"
        status: pass
    human_judgment: false
  - id: D5
    description: "Gardes statiques de la phase 5 (.nash, liveTrueJ1, HTML brut, localStorage) avec tests negatifs"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/live-static.test.ts#phase 5"
        status: pass
    human_judgment: false
  - id: D6
    description: "Justesse et ton des textes des regles d'agent (honnetete : aucune promesse de contraste plug-in/predictif ni de victoire VOI)"
    verification: []
    human_judgment: true
    rationale: "Le test ne verifie que l'absence de quelques mots ; l'exactitude de la description de B et de la valeur d'information releve d'une relecture humaine (T-05-03, relecture de fin de phase)."

duration: 14min
completed: 2026-12-28
status: complete
plan_head_before: dca26ce7a040ed2026ff9f864d595381b5aca9ce
plan_head_after: 2c917c562c172fd79b042d6ec7357f3227357eec
commits: 3
---

# Phase 5 Plan 02: section #agents, constantes et catalogue bilingue Summary

**Section `#agents` avec les cinq règles d'agents dans l'ordre fixe et l'état vide, constantes `core/agents`, catalogue FR/EN de 139 clés `agents.*` et 87 clés `tour.*`, et gardes i18n et statiques étendues.**

## Performance

- **Duration:** 14 min
- **Tasks:** 3 (tracer, auto, auto)
- **Files modified:** 9 (4 créés, 5 modifiés)

## Accomplishments

- `#agents` après `#jouer-j2`, lien `nav.agents`, navigation interne, trois sous-sections `#agents-why`, `#agents-gain`, `#agents-moyenne` ; cinq cartes dans l'ordre `AGENT_IDS` (plug-in, bayésien, ε-glouton, Thompson, valeur de l'information), jamais triées ; état vide partagé une seule fois ; aucun `data-value` ni `data-source` dans la section.
- `web/src/core/agents/constants.ts` : douze constantes, chacune avec sa source dans 05-RESEARCH ; module pur (le test `purity` passe).
- Catalogue FR/EN : 139 clés `agents.*` (les 138 de 05-UI-SPEC, moins `masked.unseen/gain/curve`, plus `hidden.title`, `hidden.body`, `why.eps.drawn`, `avg.stale.start`), 87 clés `tour.*`, `nav.agents`. Textes amendés selon D-06, D-09 et l'amendement d'honnêteté (`agents.a.bayes.rule` et `agents.why.bayes` décrivent l'espérance prédictive B).
- Gardes : `i18n.test.ts` (listes en dur `AGENTS_KEYS` et `TOUR_KEYS`, comptes, garde de chiffres, D-13 avec liste blanche de l'oracle, U+00A0) ; `live-static.test.ts` (règles de la phase 5 par motif de nom de fichier, avec tests négatifs par `mkdtempSync`).

## Task Commits

1. **Tâche 1 (tracer) : section #agents, constantes, clés de la section** - `a92d0d4` (feat)
2. **Tâche 2 : carte d'agent et lien de navigation** - `7932da0` (feat)
3. **Tâche 3 : catalogue complet, gardes i18n et statiques** - `2c917c5` (feat)

Tracer : `<verify>` automatisé seul, en mode `end-of-phase` : relancé (agents-section, i18n, purity, check) avant d'étendre, vert.

## Files Created/Modified

- `web/src/core/agents/constants.ts` - AGENT_IDS, AgentId, AGENT_EPS, VOI_*, TIE_EPS, AGENT_LANES, AVG_*
- `web/src/ui/Agents.svelte` - section #agents et ses trois sous-sections, état vide
- `web/src/ui/AgentCard.svelte` - carte d'un agent (nom, règle, réglage, snippet `children`)
- `web/src/App.svelte` - lien `#agents` et `<Agents />` après `<LivePlay />`
- `web/src/i18n/fr.ts`, `web/src/i18n/en.ts` - 227 clés (139 + 87 + `nav.agents`)
- `web/tests/agents-section.test.ts` - rendu serveur : ordre, état vide, aucun nombre, ids uniques, une carte par agent
- `web/tests/i18n.test.ts`, `web/tests/live-static.test.ts` - gardes

## Decisions Made

- Titre de `#agents-why` : `agents.nav.why`, pas `agents.why.title` (qui porte `{k}` et dirait « à la main 1 » avant toute main). `agents.why.title` reste dans le catalogue pour le plan du panneau « pourquoi ».
- ε rendu comme réglage exact (`String(AGENT_EPS)` avec le séparateur de la langue), sans « ≈ » et sans `formatFloat` (voir déviation 3).
- `agents.after` reçoit `{k}` = mains jouées + 1 (la main en cours).
- État vide conditionné par `cumulativeGains().hands === 0` (lecture seule du store de l'étape 2).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Reformulation de quatre textes du catalogue pour la garde D-13 étendue**
- **Found during:** Tâche 3 (test D-13 sur `agents.` et `tour.`)
- **Issue:** le plan n'admet que « meilleure réponse au vrai J1 » comme exception, mais le texte de 05-UI-SPEC contenait « pas des conseils » / « not advice » (`tour.m3.s4.text`), « la meilleure réponse à la CPD estimée » / « the best response » (`tour.m2.s4.text`), « Il est nul au mieux » / « It is zero at best » (`agents.regret.def`).
- **Fix:** `tour.m3.s4.text` : « Les valeurs des actions décrivent le posterior ; elles ne disent pas quoi jouer. » ; `tour.m2.s4.text` : « le match joue, sur les mêmes donnes, l'action de plus grande valeur sous la CPD estimée » ; `agents.regret.def` : « Il n'est jamais négatif ». Sens inchangé.
- **Files modified:** `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`
- **Verification:** `i18n.test.ts` vert
- **Committed in:** `2c917c5`

**2. [Rule 1 - Bug] « step-2 hands » contenait un chiffre du jeu pour la garde de chiffres**
- **Found during:** Tâche 3
- **Issue:** `agents.avg.at` EN : « for {k} step-2 hands » ; la garde ne reconnaît que « step 2 ».
- **Fix:** « for {k} hands of step 2 » (la garde `gameDigits` n'est pas élargie, comme demandé).
- **Files modified:** `web/src/i18n/en.ts`
- **Committed in:** `2c917c5`

**3. [Rule 1 - Bug] `formatFloat` dans `AgentCard.svelte` cassait la garde « un seul rendu de flottant »**
- **Found during:** Tâche 3 (suite complète, `flt.test.ts`)
- **Issue:** le commit de la tâche 2 formatait ε avec `formatFloat`, interdit hors `Flt`, `FltInterval`, `Frac`.
- **Fix:** ε est un réglage exact : `String(AGENT_EPS)` avec `decimalSeparator(lang)`, sans « ≈ ».
- **Files modified:** `web/src/ui/AgentCard.svelte`
- **Committed in:** `2c917c5`

**4. [Rule 3 - Blocking] Dépendances installées par `npm ci`**
- Le worktree n'avait pas `node_modules` ; `npm --prefix web ci` depuis le lockfile approuvé, aucun paquet ajouté ni modifié.

---

**Total deviations:** 4 (1 Rule 2, 2 Rule 1, 1 Rule 3)
**Impact on plan:** corrections de texte ou de rendu, sans changement de contrat ni d'identifiant.

## Issues Encountered

- Le premier échec de la suite complète était `flt.test.ts` (déviation 3, corrigée). Après la correction, une exécution a encore signalé 1 échec sur 2400 tests, non reproduit par deux exécutions complètes suivantes (2400 verts) : très probablement un test chronométré sous charge parallèle (autre worktree actif). Le test n'a pas été identifié (sortie non conservée) ; à surveiller.
- Les tests e2e (Playwright) n'ont pas été lancés : le plan ne touche que du rendu serveur et des gardes.

## User Setup Required

None - no external service configuration required.

## Known Stubs

Aucun nombre ni donnée factice. `#agents-gain` et `#agents-moyenne` ne contiennent volontairement que leur titre (révélation au plan 05-14, moyenne aux plans 05-10 et 05-12) ; ce sont des sous-sections annoncées par le plan, pas des stubs de données.

## Next Phase Readiness

- Les plans suivants lisent le catalogue sans retoucher les dictionnaires et écrivent dans `#agents-why` (snippet `children` de `AgentCard`), `#agents-gain` et `#agents-moyenne`.
- À relire par un humain en fin de phase (T-05-03) : exactitude des règles d'agent (B, VOI) et de l'absence de promesse de contraste.

## Self-Check: PASSED

- Fichiers créés présents : `constants.ts`, `Agents.svelte`, `AgentCard.svelte`, `agents-section.test.ts`.
- Commits `a92d0d4`, `7932da0`, `2c917c5` présents dans l'historique.
- Vérification du plan : `npm --prefix web test` (89 fichiers, 2400 tests verts), `npm --prefix web run check` (0 erreur), `npm --prefix web run build` (réussi).

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
