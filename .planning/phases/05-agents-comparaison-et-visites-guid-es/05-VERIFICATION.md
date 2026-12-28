---
phase: 05-agents-comparaison-et-visites-guid-es
verified: 2026-12-28T19:30:00Z
status: human_needed
score: 4/4 must-haves verified
covered_files: [".planning/phases/05-agents-comparaison-et-visites-guid-es/05-01-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-01-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-02-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-02-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-03-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-03-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-04-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-04-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-05-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-05-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-06-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-06-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-07-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-07-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-08-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-08-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-09-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-09-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-10-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-10-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-11-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-11-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-12-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-12-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-13-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-13-SUMMARY.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-14-PLAN.md", ".planning/phases/05-agents-comparaison-et-visites-guid-es/05-14-SUMMARY.md", "kuhn_bayes/agents.py", "web/src/App.svelte", "web/src/core/agents/average.ts", "web/src/core/agents/regret.ts", "web/src/core/agents/step.ts", "web/src/core/agents/voi.ts", "web/src/core/tour/steps.ts", "web/src/state/agents.svelte.ts", "web/src/state/tour.svelte.ts", "web/src/ui/Agents.svelte", "web/src/ui/GuidedTour.svelte"]
covered_digest: "v4:sha256:d08d7cdc90839e7ad86bb3599fe5063314fb410353cc76f8169636b8334b6efe"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Lancer la moyenne sur 30 J1 dans un vrai navigateur (ordinateur, puis téléphone) avec une partie de 200 mains, puis une partie de 100 mains"
    expected: "Le calcul tourne en tâche de fond sans geler la page, la progression avance, « Arrêter » rend les J1 terminés avec l'étiquette « par tirages », et la durée est du même ordre que la mesure Node (environ 95 s à 200 mains, 36 s à 100 mains)"
    why_human: "Le temps de calcul dans un navigateur dépend de la machine ; seule la mesure Node (poste au repos) existe, et le README la présente comme telle"
  - test: "Jouer plus de 50 mains à l'étape 2, révéler J1, puis changer l'horizon VOI (10, 50, 200) et parcourir le curseur de main"
    expected: "Les agents rattrapent les mains jouées (message « rattrape »), le VOI seul rejoue après un changement d'horizon, le curseur partagé reste cohérent entre les trois sous-sections, rien ne se fige sur une longue partie"
    why_human: "Rattrapage et rejeu sur longue partie : la fluidité perçue et la lisibilité du message de retard ne se prouvent pas par test"
  - test: "Ouvrir la page à 390 px de large (doigt, pas seulement émulation) et parcourir #agents, #agents-gain, #agents-moyenne et les trois visites"
    expected: "Rien ne déborde, cibles tactiles utilisables, courbes et tableaux lisibles, légende des bandes claire, pictogrammes de séries distinguables sans la couleur"
    why_human: "Lisibilité et ergonomie tactile ; les gardes statiques et e2e vérifient l'absence de débordement mais pas la lisibilité"
  - test: "Relire les textes FR et EN : règles des cinq agents, phrases « pourquoi cette action », bandeau plug-in contre bayésien, légendes de la moyenne, trois visites et leurs devinettes (dont la justification de answerM3 après CR-B01)"
    expected: "Textes exacts, sans promesse que la VOI gagne ni que plug-in et bayésien diffèrent souvent, ton pédagogique, typographie française correcte"
    why_human: "Justesse et ton d'un texte pédagogique : jugement éditorial (le premier critère du workspace est l'exactitude)"
  - test: "Relire la section README « Module 3 du simulateur : agents, comparaison et visites guidées »"
    expected: "Décrit fidèlement le comportement livré (règle d'information cachée, 30 J1, plafond 200 mains, durée mesurée en Node et dépendante de la machine)"
    why_human: "Relecture de documentation"
  - test: "Sur la première visite d'un module (localStorage vierge), dérouler la visite complète avec le clavier seul, puis activer « mouvement réduit » dans le système"
    expected: "Étapes accessibles au clavier, surbrillance d'un élément réel sans modale ni calque, aucune animation avec mouvement réduit, bouton « Revoir la visite » fonctionnel, partie en cours du module 3 non effacée"
    why_human: "Ressenti d'usage (clavier, lecteur d'écran, mouvement réduit) au-delà des assertions automatiques"
---

# Phase 5 : Agents, comparaison et visites guidées - Rapport de vérification

**Objectif de phase :** As a learner, I want to compare my play with five learning agents after a guided tour of each module, so that I understand the exploration-exploitation trade-off.
**Vérifié le :** 2026-12-28T19:30:00Z
**Statut :** human_needed
**Re-vérification :** Non, vérification initiale (HEAD 596cafd)

## Atteinte de l'objectif

### Vérités observables (critères de succès de la feuille de route)

| # | Vérité | Statut | Preuve |
|---|--------|--------|--------|
| 1 | Cinq agents (glouton plug-in, glouton bayésien prédictif, ε-glouton, Thompson avec tirage joint par main, VOI avec horizon affiché) jouent sur les mêmes donnes et le même J1 que l'apprenant | VERIFIED | `web/src/core/agents/constants.ts` : `AGENT_IDS = ['plugin','bayes','eps','ts','voi']`, `AGENT_EPS = 0.1`, `VOI_HORIZONS = [10,50,200]`. `step.ts` : `chooseGreedy` avec règle d'égalité commune, `epsStep` (flux `eps`), `tsStep` (`posterior.sampleJoint`, tirage joint unique par main), `voiStep` (`B + (H-1)·KG`). `agents.svelte.ts` : chaque agent joue la même donne (`deal.resolve(decision.played)`) depuis ses propres comptes. Tests passés : `agents-store.test.ts` (« memes c2 et a1 que l'apprenant », « un agent qui se couche n'observe pas la carte », « restartGame vide les cinq historiques »), `agents-streams`, `agents-voi`, `golden.agents`. Python : `tests.test_agents` 22 OK, `export_fixtures --check` « fixtures a jour » |
| 2 | Un panneau explique pourquoi chaque agent a choisi son action à la main courante | VERIFIED | `AgentDecision` porte entrées par action, `reason`, `draw`, `explore`, `valueMethod` ; rendu par `AgentCard.svelte` + `AgentValueTable.svelte` + `DrawDisclosure.svelte`, chaque nombre par son composant marqué. Tests `agents-panel.test.ts` (verts). Honnêteté du texte : bandeau plug-in/bayésien (WR-B07 corrigé), phrase VOI « par tirages » (WR-B03 corrigé), pas de promesse que la VOI gagne |
| 3 | Gain cumulé et regret pseudo-espéré de l'apprenant comparés à ceux des agents sur sa partie, puis en moyenne sur de nombreux J1, avec bandes | VERIFIED (humain pour le temps navigateur) | `regret.ts` : `regretOf` = max − ev, plancher de bruit 1e-12, `cumulativeRegret` jamais décroissant (`agents-regret.test.ts` vert). Partie : `AgentCurve`, `AgentTable`, `SeriesToggles`, accès gardés par `live.revealed` (D-06 amendé). Moyenne : `average.ts` (`createAverageRun`, 30 J1 = `AVG_J1_COUNT`, plafond `AVG_MAX_HANDS = 200`, Gibbs léger, quantile de Student exact, bande 5-95 et IC 95 %), `AveragePanel/AverageBand/AverageTable/AverageLegend`, courbe de l'apprenant seule dans la dispersion, plafond dit à l'écran (`agents.avg.capped`). Tests `agents-average`, `agents-average-ui`, `agents-gain`, `agents-curve-long` verts |
| 4 | Chacun des trois modules s'ouvre sur une courte visite guidée avec « devinez avant de voir », puis laisse place au bac à sable | VERIFIED | `GuidedTour module="m1|m2|m3"` monté dans `Calculator.svelte`, `Estimation.svelte`, `Live.svelte`. `core/tour/steps.ts` : 4, 4 et 5 étapes, une étape `question: true` par module, options à choix multiple (4, 4, 3). `tour.svelte.ts` : clé `kuhn.tour.{m}.v1`, ouverte à la première venue puis repliée, préparation d'état et rétablissement. Tests `tour.test.ts`, `tour-section.test.ts` verts ; e2e `tour.spec.ts` (persistance, clavier, cible unique, partie verrouillée) listé et passé selon l'orchestrateur |

**Score :** 4/4 vérités vérifiées (0 présentes mais comportement non exercé).

Vérités comportementales (transitions et invariants d'annulation) : le non-accès aux données avant révélation est prouvé par le test métamorphique `agents-leak.test.ts` (remplacer la carte cachée de J1 ne change pas un octet de `#agents`, moyenne comprise, avec contrôle positif après révélation) ; le redémarrage et le rejeu par `agents-store.test.ts` (`restartGame`, `resetLivePlay`, `setHorizon(200)` rejoue le seul VOI à l'identique, un écouteur qui lève n'abat pas `decide`). Aucune de ces vérités n'est laissée sur la seule présence de symboles.

### Artefacts requis

| Artefact | Attendu | Statut | Détails |
|----------|---------|--------|---------|
| `kuhn_bayes/agents.py` + `web/tests/fixtures/agents.json` | Référence Python des agents, fixture exportée | VERIFIED | 204 lignes ; `export_fixtures --check` à jour ; 22 tests Python |
| `web/src/core/agents/{constants,moments,values,step,voi,regret,average}.ts` | Moteur des agents, regret, moyenne | VERIFIED | Substantiel, pur, sans lecture de la carte cachée (`regretOf` seul prend la vraie CPD, après révélation) |
| `web/src/state/agents.svelte.ts` | Store alimenté main par main | VERIFIED | File de calcul par lots, accès gardés par la révélation |
| `web/src/ui/Agents.svelte` et composants (carte, tables, courbes, moyenne) | Section `#agents` | VERIFIED | Montée dans `App.svelte` (l.71), lien de navigation « Agents » (l.60) |
| `web/src/core/tour/*`, `web/src/state/tour.svelte.ts`, `GuidedTour.svelte`, `GuessQuestion.svelte` | Visites guidées | VERIFIED | Câblées dans les trois modules |
| `web/tests/agents-*.test.ts`, `golden.agents.test.ts`, `tour*.test.ts`, `web/e2e/agents.spec.ts`, `tour.spec.ts` | Tests | VERIFIED | 13 fichiers, 416 tests passés lors de cette vérification |

### Vérification des liens clés

| De | Vers | Via | Statut | Détails |
|----|------|-----|--------|---------|
| `liveplay.svelte.ts` | `agents.svelte.ts` | `onStageTwo` (socle d'écouteurs, sans import circulaire) | WIRED | Chaque main terminée déclenche les cinq agents ; erreurs d'écouteur isolées (WR-A03) |
| `agents.svelte.ts` | `core/agents/step.ts` | `agentStep(agent, input)` | WIRED | Entrée limitée aux comptes, prior, graine, contexte ; ni carte cachée ni vraie CPD |
| `agents.svelte.ts` | `core/agents/regret.ts` | `regretOf` via `revealedJ1()` | WIRED | Regret nul avant révélation |
| `Agents.svelte` | store | `agentRecords`, `learnerRegretSeries`, `shownHand` | WIRED | Rien d'agent rendu avant `live.revealed` |
| `AveragePanel` | `average.ts` | `createAverageRun` + `runBatches` | WIRED | Lancement par clic, interruptible, provenance gardée (`agents.avg.setting`) |
| `Calculator/Estimation/Live.svelte` | `GuidedTour.svelte` | `<GuidedTour module=…>` | WIRED | Une visite par module |
| `App.svelte` | `Agents.svelte` | import + `<Agents />` | WIRED | |

### Trace du flux de données (niveau 4)

| Artefact | Variable | Source | Données réelles | Statut |
|----------|----------|--------|-----------------|--------|
| `AgentCard` | `record` | `agentRecords(shown)` ← décisions de `agentStep` sur les donnes de `liveplay` | Oui | FLOWING |
| `AgentCurve/AgentTable` | séries de gain, regret | `records` + `regretOf(revealedJ1())` | Oui | FLOWING |
| `AverageBand/AverageTable` | `agents.avg.result` | `createAverageRun` (J1 tirés de `drawJ1`, Gibbs, agents réels) | Oui, marqués « par tirages » | FLOWING |
| `GuessQuestion` | réponse | `answers.ts` calculée sur l'état réel de la page | Oui | FLOWING |

### Vérifications comportementales ponctuelles

| Comportement | Commande | Résultat | Statut |
|--------------|----------|----------|--------|
| Référence Python des agents | `python3 -m unittest tests.test_agents` | 22 tests OK | PASS |
| Fixtures à jour | `python3 -m scripts.export_fixtures --check` | « fixtures a jour » | PASS |
| Moteur, store, panneau, moyenne, visites, fuite, i18n (13 fichiers vitest) | `npx vitest run tests/agents-*.test.ts tests/golden.agents.test.ts tests/tour*.test.ts tests/i18n.test.ts` | 416 passés, 0 échec | PASS |
| Porte après fusion (npm ci, unittest 243, check fixtures, svelte-check, vitest, build, check:dist, e2e:list) | Preuve de l'orchestrateur, non rejouée | OK à 596cafd | PASS (citée) |
| Suite Playwright complète | Preuve de l'orchestrateur, non rejouée | 506 passés, 1 ignoré, 1 échec (`repetitions.spec.ts:34` mobile, test de phase 3 sensible à la charge, 14/14 au rejeu en série) | PASS (citée) |

### Exécution des sondes (probes)

Étape 7c : sans objet. Aucune sonde `probe-*.sh` déclarée par les plans de la phase ; la preuve exécutable est la suite de tests ci-dessus.

### Couverture des exigences

| Exigence | Plans sources | Description | Statut | Preuve |
|----------|---------------|-------------|--------|--------|
| LIVE-07 | 05-01, 05-02, 05-03, 05-05, 05-07, 05-09, 05-13, 05-14 | Cinq agents (plug-in, bayésien prédictif, ε-glouton, Thompson, VOI avec horizon explicite) | SATISFIED | `constants.ts`, `step.ts`, `voi.ts`, `values.ts`, fixture `agents.json` concordante, tests verts |
| LIVE-08 | 05-02, 05-05, 05-09, 05-13, 05-14 | Panneau expliquant le choix de chaque agent à la main courante | SATISFIED | `AgentCard`, `AgentValueTable`, `DrawDisclosure`, `agents-panel.test.ts` |
| LIVE-09 | 05-01, 05-03, 05-07, 05-10, 05-11, 05-12, 05-13 | Gain cumulé et regret pseudo-espéré comparés, mêmes donnes et même J1, puis moyenne sur de nombreux J1 avec bandes | SATISFIED | `regret.ts`, `average.ts`, `AgentCurve`, `AveragePanel`, `AverageBand`, tests verts (temps navigateur en vérification humaine) |
| WEB-09 | 05-02, 05-04, 05-06, 05-08, 05-13 | Visite guidée par module avec « devinez avant de voir » puis bac à sable | SATISFIED | `GuidedTour` dans les trois modules, `tour.test.ts`, `tour-section.test.ts`, `tour.spec.ts` |

Les quatre identifiants des plans (LIVE-07, LIVE-08, LIVE-09, WEB-09) sont présents dans `REQUIREMENTS.md` (cochés, « Phase 5 | Complete ») et correspondent exactement à ceux de la feuille de route. Aucune exigence orpheline.

### Anti-modèles détectés

| Fichier | Ligne | Motif | Gravité | Impact |
|---------|-------|-------|---------|--------|
| (88 fichiers modifiés par la phase, hors `.planning`) | - | Marqueurs `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, `PLACEHOLDER` | Aucun trouvé | Aucun |

Constats de revue (`05-REVIEW.md`) : 18 dans le périmètre (1 critique CR-B01, 10 avertissements, 7 informations), 18 corrigés (`05-REVIEW-FIX.md`). Trois informations laissées telles quelles par décision de l'orchestrateur (IN-A02 `agents.errors` sans garde de révélation côté store, seul consommateur gardé ; IN-A04 ; IN-B02), toutes sans effet sur l'objectif.

### Vérification humaine requise

Le décompte automatique est complet, mais six points relèvent d'un jugement ou d'un environnement réel (voir le frontmatter `human_verification`) :

1. **Temps de la moyenne dans un navigateur.** Seule la mesure Node (95 s à 30 J1 x 200 mains, 36 s à 100 mains) existe. Attendu : page non gelée, arrêt propre, durée du même ordre.
2. **Rattrapage et rejeu sur longue partie.** Jouer plus de 50 mains, révéler, changer l'horizon VOI, parcourir le curseur.
3. **Lisibilité à 390 px au doigt.** Pas de débordement (garde statique), mais lisibilité des courbes, tableaux et légende de bandes non prouvable par test.
4. **Relecture des textes** FR et EN : règles des agents, phrases d'explication, visites et devinettes (en particulier la justification de la devinette du module 3 après CR-B01).
5. **Relecture de la section README** du module 3.
6. **Visite au clavier et mouvement réduit** sur localStorage vierge.

### Résumé des écarts

Aucun écart bloquant. Les quatre critères de succès de la feuille de route sont observables dans le code, câblés bout en bout, et couverts par des tests qui s'exécutent et passent (Python 22 OK, fixtures à jour, 416 tests vitest ciblés verts, porte complète et e2e confirmés par l'orchestrateur). L'amendement D-06 (agents visibles seulement après « Révéler J1 ») est prouvé par un test métamorphique avec contrôle positif ; l'amendement D-09 (30 J1, au plus 200 mains, marque « par tirages », plafond dit à l'écran) est dans les constantes, le moteur et l'interface. Le statut est `human_needed` uniquement à cause des éléments ci-dessus, qui ne sont pas vérifiables par programme.

---

_Vérifié le : 2026-12-28T19:30:00Z_
_Vérificateur : Claude (gsd-verifier)_
