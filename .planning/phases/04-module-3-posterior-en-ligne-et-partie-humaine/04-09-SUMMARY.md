---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 09
subsystem: ui
tags: [svelte, live-module, prior, seed, a11y]
requires:
  - phase: 04-08
    provides: store live (setLivePrior, setLiveSeed, lockLive, announceLive), Live.svelte, lecteur d'observation
provides:
  - PriorPicker (trois priors en pastilles radio, table des lois a priori lue du moteur)
  - SeedField parametre par props (instances est et lv)
  - sous-section #live-reglages avec verrou D-19
affects: [04-11, 04-13]
tech-stack:
  added: []
  patterns: [composant partage pilote par props au lieu de lire un store de module, aria-disabled avec clic annule pour un radio verrouille]
key-files:
  created:
    - web/src/ui/PriorPicker.svelte
    - web/tests/live-setup.test.ts
    - web/e2e/live-setup.spec.ts
  modified:
    - web/src/ui/SeedField.svelte
    - web/src/ui/SetupPanel.svelte
    - web/src/ui/Live.svelte
    - web/tests/setup-panel.test.ts
key-decisions:
  - "SeedField ne lit plus aucun store : la graine active est un prop et le champ affiche toujours String(seed) ; un texte refuse ou normalise est remis dans input.value a la main."
  - "Radios verrouilles : aria-disabled et preventDefault au clic (la pastille cochee reste le prior actif), sans attribut disabled."
  - "Le message live.locked avec cadenas est rendu une fois dans #live-reglages (Live.svelte), pas dans chaque controle."
requirements-completed: [LIVE-01, LIVE-02]
duration: 1 session (reprise apres limite de debit)
completed: 2026-12-16
status: complete
commits: 4
plan_head_before: a9cc558d03af79ca0b8e5292f816a3d2a7d3f422
plan_head_after: 609938d
actuals:
  tokens: 28000
  tasks: 3
  commits: 4
coverage:
  - deliverable: "Trois priors en pastilles radio, ordre spec/flat/wrong, spec par defaut, sans prior libre"
    verification:
      - {kind: test, ref: "web/tests/live-setup.test.ts#trois priors", status: pass}
      - {kind: e2e, ref: "web/e2e/live-setup.spec.ts#a l'ouverture", status: pass}
    human_judgment: false
  - deliverable: "Table des lois a priori lue du moteur (Beta entiers, moyenne exacte, force)"
    verification:
      - {kind: test, ref: "web/tests/live-setup.test.ts#table des lois a priori", status: pass}
    human_judgment: false
  - deliverable: "Changer de prior : retour main 0, theta_R = 19/20, memes mains"
    verification:
      - {kind: e2e, ref: "web/e2e/live-setup.spec.ts#Trop confiant et decale", status: pass}
    human_judgment: false
  - deliverable: "Champ de graine lv (validation, Nouveau J1) et module 2 intact"
    verification:
      - {kind: test, ref: "web/tests/live-setup.test.ts#graine du J1 cache", status: pass}
      - {kind: test, ref: "web/tests/setup-panel.test.ts#instance du module 2", status: pass}
      - {kind: e2e, ref: "web/e2e/live-setup.spec.ts#graine invalide", status: pass}
      - {kind: e2e, ref: "web/e2e/estimation.spec.ts", status: pass}
    human_judgment: false
  - deliverable: "Verrou D-19 sur pastilles, champ et bouton"
    verification:
      - {kind: test, ref: "web/tests/live-setup.test.ts#partie verrouillee", status: pass}
    human_judgment: true
    rationale: "Le verrou n'est declenche que par la premiere decision de l'etape 2 (plan 04-11) : le rendu et les setters sont testes ici, le geste de l'apprenant en jeu reste a verifier dans le navigateur."
---

# Phase 4 Plan 09: Reglages du module 3 Summary

**Choix du prior parmi trois (table des lois lue du moteur) et graine du J1 cache par une instance de SeedField pilotee par props, avec verrou D-19, sans changer le module 2.**

## Accomplishments

- `PriorPicker` : trois pastilles radio `lv-prior-spec|flat|wrong` dans l'ordre du moteur, phrase du prior coche, table `lv-prior-table` (Beta(a, b) entiers, moyenne exacte `Frac`, force a + b), aucun curseur. Les valeurs viennent de `PRIORS`/`priorMean`/`priorStrength`.
- `SeedField` : props `seed, onSeed, testidPrefix, idPrefix, hintKey, newKey, changedKey, announce, locked`, plus aucune lecture de store. Instance `est` (SetupPanel) avec les memes identifiants qu'avant, instance `lv` (Live) avec `lv-seed`, `lv-seed-new`.
- `Live.svelte` : sous-section `#live-reglages`, lien `live.nav.setup`, message `live.locked` avec cadenas quand la partie est verrouillee.

## Task Commits

1. Tache 1 (tracer) : `54ad2bc` feat(04-09) PriorPicker et #live-reglages
2. Tache 2 RED : `09ba843` test(04-09) tests lv-seed, verrou, garde crypto, instance est
3. Tache 2 GREEN : `14e8290` feat(04-09) SeedField parametre, instance lv, verrou
4. Tache 3 : `609938d` test(04-09) e2e live-setup.spec.ts

## Verification

- `npm --prefix web run check` : 0 erreur ; `build` et `check:dist` OK ; `e2e:list` liste 16 tests de live-setup.spec.ts.
- vitest : live-setup (15), setup-panel, estimation-section, live-section, scroll-containment, purity : verts.
- e2e (wrapper avec verrou) : live-setup 16/16, estimation + mobile 56/56, live 26/26 (desktop et mobile).
- Critères d'acceptation : `lv-prior-` 7, `type="range"` 0, `id="live-reglages"` 1, `testidPrefix` 6, `testidPrefix="est"` 1, `testidPrefix="lv"` 1, `setEstSeed|announceEst|state/estimation` dans SeedField 0.

## Deviations from Plan

None - plan executed exactly as written. Deux precisions d'implementation :
- `SeedField` annonce `changedKey` avec la graine non formatee ; pour l'instance lv, cette annonce remplace celle de `setLiveSeed` (meme texte, sans separateur de milliers).
- Le texte d'erreur reste `est.seed.invalid` pour les deux instances, comme le demande le plan.

## Issues Encountered

- Une execution complete de vitest sous charge parallele a fait echouer par depassement de delai trois tests de temps sans lien avec ce plan (`posterior-action`, `prepared`, `rng`). Ils passent isoles (57/57) et dans une autre execution complete. Non corriges (hors perimetre).
- Un appel Bash de `git` compose a ete refuse par le garde de l'environnement ; le registre `plan_head_before` n'a pas ete ecrit sur disque, la valeur est la base attendue du plan.

## Known Stubs

None.

## Threat Flags

None. T-04-19 (saisie de graine) : `parseSeed`, graine active gardee, `aria-invalid`. T-04-20 (verrou) : `aria-disabled` + setters qui rendent false, teste cote serveur et par le store.

## Next Phase Readiness

Pret pour 04-11 (partie jouee) : `lockLive()` fige deja pastilles, champ et bouton ; `live.locked` s'affiche avec le cadenas.

## Self-Check: PASSED

Fichiers crees presents (PriorPicker.svelte, live-setup.test.ts, live-setup.spec.ts) ; commits 54ad2bc, 09ba843, 14e8290, 609938d presents sur la branche.
