---
phase: 01-socle-v-rifi-et-calculateur-de-j2
verified: 2026-12-08T10:30:00Z
status: human_needed
score: 5/5 must-haves verified
covered_files:
  - .github/workflows/ci.yml
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-01-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-01-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-02-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-02-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-03-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-03-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-04-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-04-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-05-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-05-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-06-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-06-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-07-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-07-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-08-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-08-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-09-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-09-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-10-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-10-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-11-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-11-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-12-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-12-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-13-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-13-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-14-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-14-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-15-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-15-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-16-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-16-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-17-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-17-SUMMARY.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-18-PLAN.md
  - .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-18-SUMMARY.md
  - kuhn_bayes/decision.py
  - kuhn_bayes/estimate.py
  - kuhn_bayes/model.py
  - scripts/export_fixtures.py
  - web/src/App.svelte
  - web/src/core/kuhn/calculator.ts
  - web/src/core/kuhn/network.ts
  - web/src/core/kuhn/payoff.ts
  - web/src/core/num/rational.ts
  - web/src/ui/Calculator.svelte
covered_digest: "v4:sha256:c6e32fa3daf7b989dfd1ac5025a4f1762f66c4bdb6a7508488932bf3589dec63"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Passage téléphone réel et ordinateur sur le site en ligne (https://etirouthier.github.io/kuhn-poker-bayes/), en français puis en anglais"
    expected: "La page s'ouvre sans installation, la bascule FR/EN garde carte, CPD et action, aucun défilement horizontal, les contrôles se manipulent au pouce"
    why_human: "Chromium ne tourne pas dans ce conteneur ; les 116 tests Playwright de la CI émulent un viewport mais ne remplacent pas un vrai appareil"
  - test: "Lisibilité des fractions empilées (composant Frac) dans la table de Bayes et le tableau d'espérance, à 390 px et sur ordinateur"
    expected: "Numérateur et dénominateur se lisent sans effort, le signe moins et le drapeau ≈ en mode décimal sont distincts"
    why_human: "Jugement visuel ; le test Vitest ne vérifie que le balisage (data-value, aria-label)"
  - test: "Bandeau sticky à 390 px : bascule fraction/décimal et bascule de langue sur une seule ligne"
    expected: "Une ligne de 60 px, aucune coupure de libellé en français comme en anglais"
    why_human: "Rendu réel des polices et des libellés ; non vérifiable par grep"
  - test: "Table de poker et figures à 390 px, dont le libellé « J2 se couche » dans l'arbre de jeu (WR-05)"
    expected: "Aucun libellé tronqué ni chevauché ; le libellé de feuille suit le champ folder du moteur (0 abattage, 2 J2 se couche, 1 J1 se couche)"
    why_human: "Le correctif WR-05 (GameTree.svelte) est postérieur à la dernière exécution CI de Playwright (3a81c36) et n'a aucun test de composant ; l'e2e n'a pas été relancé sur HEAD"
  - test: "Ergonomie des curseurs (alpha et six curseurs au pas de 1/12) sur écran tactile et au clavier"
    expected: "Cibles assez grandes, valeur exacte annoncée (aria-valuetext), bascule en « Libre » dès qu'on touche un curseur"
    why_human: "Ergonomie tactile ; non automatisable ici"
  - test: "Arbitrer l'écart avec UI-SPEC sur l'ordre de tabulation de PokerTable"
    expected: "Décision : garder l'ordre actuel du DOM (siège J1 et jetons d'action, puis cartes de J2) ou le remplacer par l'ordre de 01-UI-SPEC.md ligne 325 (cartes de J2, puis jetons de J1)"
    why_human: "Constaté dans web/src/ui/PokerTable.svelte : le siège J1 (ligne 20, jetons ligne 30) précède les cartes de J2 (ligne 55-58). La spec dit « ordre de tabulation = ordre de lecture (J2 cartes, puis jetons de J1) ». C'est un choix de conception, pas un défaut de calcul ; WEB-08 complet est de toute façon en phase 2"
  - test: "Relancer l'e2e Playwright sur HEAD après les correctifs de revue WR-01 à WR-06 (par exemple en poussant, une fois que l'utilisateur l'aura décidé)"
    expected: "116 tests verts sur HEAD ; le site en ligne est rebuild avec les correctifs"
    why_human: "Le push est volontairement en attente de l'utilisateur ; le site en ligne (index-BBumGcSL.js) correspond à 3a81c36, pas à HEAD"
---

# Phase 1 : Socle vérifié et calculateur de J2, rapport de vérification

**Objectif de la phase :** As a learner, I want to get J2's exact posterior and expected gains in my browser, so that I can trust every number I see. L'apprenant ouvre un lien GitHub Pages, en français ou en anglais, et obtient du point de vue de J2 le posterior exact sur la carte de J1 et l'espérance de gain de chaque coup, calculés par un moteur web validé contre la référence Python corrigée.
**Vérifié le :** 2026-12-08
**Statut :** human_needed
**Re-vérification :** Non, vérification initiale

Aucun écart bloquant n'a été trouvé : les cinq critères de succès du ROADMAP sont vérifiés dans le code et par des exécutions que j'ai lancées moi-même. Le statut est `human_needed` uniquement parce que des contrôles visuels et tactiles, promis par les plans, restent à faire par un humain, et parce que les correctifs de revue ne sont pas encore passés par l'e2e.

## Mode MVP

Le ROADMAP déclare `Mode: mvp` et l'objectif est bien une user story valide ("As a learner, I want to ..., so that ..."). La clause `[outcome]` est « je peux faire confiance à chaque nombre que je vois ». Elle est vérifiée par la chaîne : fixtures Python versionnées, égalité exacte en TS, un seul réseau d'où tout dérive.

### Couverture du parcours utilisateur

| Étape | Attendu | Preuve dans le code | Statut |
| ----- | ------- | ------------------- | ------ |
| Ouvrir un lien | Page en ligne sans installation | HTTP 200 sur `https://etirouthier.github.io/kuhn-poker-bayes/`, le JS et `favicon.svg` répondent 200, `check-dist.mjs` affiche OK | ✓ |
| Choisir la langue | FR/EN, langue du navigateur au départ | `web/src/state/locale.svelte.ts` (`detectLocale`), bascule dans `App.svelte` | ✓ |
| Fixer la situation | Carte de J2, CPD de J1, action observée | `PokerTable.svelte`, `ProfilePicker.svelte`, store `scenario.svelte.ts` | ✓ |
| Lire le posterior | Table de Bayes en fractions exactes | `BayesTable.svelte` alimentée par `bayesTable()` en `RationalField` | ✓ |
| Lire les espérances | Gain de chaque action de J2, « indifférent » en cas d'égalité | `EvTable.svelte` + `bestResponse()` | ✓ |
| Observation impossible | Message explicite, jamais NaN | `BayesTable.svelte` (`data-testid="impossible"`), aucun `NaN` dans `web/src` hors un commentaire de `rational.ts` | ✓ |

## Atteinte de l'objectif

### Vérités observables (critères de succès du ROADMAP)

| # | Vérité | Statut | Preuve |
| - | ------ | ------ | ------ |
| 1 | Lien GitHub Pages, ordinateur ou téléphone, sans installation ; bascule FR/EN sans perte de carte, de CPD ni d'action | ✓ VERIFIED | Site en ligne (200, dépôt `PUBLIC`, déploiement CI `success`). `scenario.svelte.ts` n'importe pas `locale.svelte.ts` et inversement ; `i18n.test.ts` vérifie mêmes clés et mêmes paramètres FR/EN. `e2e/i18n.spec.ts` couvre « conserve l'état complet : profil, curseurs, cartes, action, affichage » ; ces tests ont passé en CI (116 passed). Contrôle sur appareil réel : voir vérification humaine |
| 2 | Posterior exact et espérance de chaque action en fractions avec bascule décimale ; égalité « indifférent » ; observation impossible signalée sans NaN | ✓ VERIFIED | `calculator.ts` (`bayesTable`, `actionValues`, `bestResponse`) ; `golden.calculator.test.ts` compare 66 situations × 11 profils à `calculator.json` en `Rational` exact, avec au moins 5 cas impossibles et le cas `tie`. Clés i18n `ev.tie` et `bayes.impossible` présentes dans les deux langues. `Frac.svelte` et `format.ts` gèrent la décimale avec drapeau ≈ |
| 3 | Nombres dérivés d'une seule définition du jeu ; concordance CI avec les fixtures : 11/27 à α = 1/6, −1/18 pour J1 quel que soit α, somme nulle par feuille | ✓ VERIFIED | `kuhnNetwork()` dans `network.ts` construit les 5 CPD ; `joint`, `hiddenProbability`, `gameValue`, `leafPaths` et `leafSummaries` en dérivent (pas de liste de feuilles ni de gains écrite à la main ; `payoffs` calcule `j1` et `j2` séparément, la somme nulle est un vrai contrôle). `golden.outcomes.test.ts` : `hidden` = `11/27` ; `tests/test_fixtures.py::test_payoffs_are_zero_sum_and_game_value_is_one_eighteenth` ; `purity.test.ts` interdit `Math.random`, `window`, `document`, imports de Svelte ou de `ui/state/i18n` dans `src/core` |
| 4 | Référence Python : refus de α hors [0, 1/3], burn-in ≥ itérations, prior non positif ; « pas de donnée » au lieu de NaN ; EM avec log-vraisemblance par itération et tolérance | ✓ VERIFIED | Exécuté : `nash_p1(-1/100)` et `nash_p1(1/2)` lèvent `ValueError`, `nash_p1(0)` et `nash_p1(1/3)` passent. `estimate.py` : `gibbs` lève `ValueError` pour `burn_in >= iterations`, `a <= 0`, `b <= 0` ; `naive` renvoie `None` (type `MaybeParams`). `em` renvoie `EMResult` avec trace `EMStep` (`loglik`, `log_posterior`), paramètre `tol`, `converged`, et refuse une baisse réelle (`ArithmeticError`). `python3 -m unittest` : 73 tests OK |
| 5 | Export des fixtures JSON versionnées ; fixture périmée = CI en échec ; déploiement seulement après tests verts | ✓ VERIFIED | `python3 -m scripts.export_fixtures --check` : « fixtures a jour », code 0 (6 fichiers dans `web/tests/fixtures/` : outcomes, payoffs, calculator, estep, estimators, datasets). `ci.yml` : job `reference` lance `unittest` puis `export_fixtures --check` ; job `deploy` a `needs: [reference, web]` et ne tourne que sur push vers `main`. Run `48033426389` : reference, web, deploy tous `success` |

**Score :** 5/5 vérités vérifiées, 0 présente sans preuve de comportement.

### Artefacts requis

| Artefact | Attendu | Statut | Détails |
| -------- | ------- | ------ | ------- |
| `kuhn_bayes/model.py`, `kuhn_bayes/decision.py` | Arbre unique, gains, EV, meilleure réponse, profils | ✓ VERIFIED | `TREE`, `leaves`, `payoff`, `PROFILES`, `action_values`, `best_response`, `exploitation` ; 23 tests `test_decision` OK |
| `kuhn_bayes/estimate.py` | None, ValueError, EM avec log-vraisemblance | ✓ VERIFIED | Voir vérité 4 |
| `scripts/export_fixtures.py` | Export et `--check` | ✓ VERIFIED | `--check` exécuté, code 0 |
| `web/src/core/**` (num, bn, kuhn, rng) | Moteur pur, 874 lignes | ✓ VERIFIED | Pureté testée ; aucune valeur affichée écrite à la main |
| `web/src/ui/*.svelte`, `App.svelte` | Règles, main jouable, réseau, calculateur | ✓ VERIFIED | Tous importés et utilisés dans `App.svelte` ; sections `#regles`, `#main-jouable`, `#reseau`, `#calculateur` dans l'ordre D-03 |
| `web/tests/fixtures/*.json` | Fixtures versionnées | ✓ VERIFIED | Présentes et à jour |
| `.github/workflows/ci.yml` | CI reference ∥ web → deploy | ✓ VERIFIED | Actions épinglées par SHA, audit du lockfile avant `npm ci --ignore-scripts` (WR-01 corrigé) |
| `web/scripts/audit-lockfile.mjs`, `web/scripts/check-dist.mjs` | Garde des dépendances et du dist | ✓ VERIFIED | Audit exécuté : « OK lockfile conforme » ; `check-dist` : OK |

### Vérification des liens clés

| De | Vers | Via | Statut | Détails |
| -- | ---- | --- | ------ | ------- |
| `Calculator.svelte` | `core/kuhn/calculator.ts` | `bayesTable`, `actionValues`, `bestResponse` sur `kuhnNetwork(RationalField, currentP1(), NASH_P2)` | WIRED | Calcul en `$derived`, réactif au scénario |
| `Calculator.svelte` | `BayesTable`, `EvTable`, `PokerTable`, `ProfilePicker` | import et rendu | WIRED | `EvTable` masqué seulement si `decision.ok` est faux (observation impossible) |
| `scenario.svelte.ts` | `core/kuhn/presets.ts` | `PRESETS`, `toP1Cpd`, `nashCursors` | WIRED | `presets.test.ts` compare aux profils de `calculator.json` |
| `App.svelte` | `locale.svelte.ts` | `t()`, `setLocale` | WIRED | Bascule indépendante du scénario |
| Fixtures Python | tests Vitest | `readFileSync('./fixtures/*.json')` | WIRED | `golden.*.test.ts` (calculator, outcomes, payoffs, estep) |
| `ci.yml` `deploy` | `reference` et `web` | `needs` | WIRED | Déploiement après tests verts |

### Trace du flux de données (niveau 4)

| Artefact | Variable | Source | Données réelles | Statut |
| -------- | -------- | ------ | --------------- | ------ |
| `BayesTable.svelte` | `table` | `bayesTable(net, c2, a1)` sur le réseau issu du scénario | Oui, rationnels BigInt, comparés à Python | ✓ FLOWING |
| `EvTable.svelte` | `values`, `best` | `actionValues`, `bestResponse` | Oui | ✓ FLOWING |
| Probabilité de carte cachée (`hidden-probability`) | `hiddenProbability(net)` | Loi jointe du réseau | Oui (`11/27` à α = 1/6, vérifié par fixture) | ✓ FLOWING |
| `GameTree.svelte` | gains et `folder` | `leafSummaries()` | Oui, rien de codé en dur (WR-05) | ✓ FLOWING |
| `PlayableHand.svelte` | tirages | `sample.ts` ancestral sur le réseau | Oui, validé à 4σ | ✓ FLOWING |

### Contrôles comportementaux

| Comportement | Commande | Résultat | Statut |
| ------------ | -------- | -------- | ------ |
| Référence Python | `python3 -m unittest` | 73 tests OK | ✓ PASS |
| Fixtures à jour | `python3 -m scripts.export_fixtures --check` | « fixtures a jour », code 0 | ✓ PASS |
| Moteur et UI (tests unitaires) | `npx vitest run` (dans `web/`) | 15 fichiers, 297 tests OK | ✓ PASS |
| Types | `npm run check` | 0 erreur, 0 avertissement, 277 fichiers | ✓ PASS |
| Build | `npm run build` | OK | ✓ PASS |
| Dist sous le sous-chemin | `node scripts/check-dist.mjs --url https://etirouthier.github.io/kuhn-poker-bayes/` | OK dist sous /kuhn-poker-bayes/ | ✓ PASS |
| Validation de α | `nash_p1` avec −1/100, 1/2, 1/3, 0 | ValueError, ValueError, OK, OK | ✓ PASS |
| e2e Playwright | `playwright test --list` local (non exécuté) ; CI `116 passed` | 116 tests listés ; passés en CI sur 3a81c36 | ✓ PASS (CI) |

Le tirage de la main jouable est un résultat aléatoire : `sample.test.ts` compare chaque fréquence à sa probabilité exacte à 4σ (WEB-03 : « test statistique pour les sorties aléatoires »).

### Exécution des sondes

Aucune sonde `probe-*.sh` déclarée ou présente : étape sans objet.

### Couverture des exigences

Les 11 identifiants de la phase apparaissent dans le frontmatter des plans et dans REQUIREMENTS.md. Aucune exigence orpheline (REQUIREMENTS.md rattache à la phase 1 exactement ces 11).

| Exigence | Plans | Description | Statut | Preuve |
| -------- | ----- | ----------- | ------ | ------ |
| REF-01 | 01-03, 01-04, 01-15 | Bugs de la référence corrigés | ✓ SATISFIED | Vérité 4, exécutions ci-dessus |
| REF-02 | 01-04 | Gains, EV, meilleure réponse, invariants | ✓ SATISFIED | `decision.py`, tests `test_decision` et `test_fixtures` (somme nulle, −1/18 pour toute α de la grille) |
| REF-03 | 01-03, 01-09, 01-15 | Log-vraisemblance EM et tolérance | ✓ SATISFIED | `em()`, `EMResult`, tests WR-06 |
| REF-05 | 01-02, 01-09, 01-12, 01-14, 01-16 | Export des fixtures, CI échoue si périmées | ✓ SATISFIED | `--check` code 0 ; étape CI `reference` |
| WEB-01 | 01-01, 01-02, 01-12, 01-13, 01-14 | Lien GitHub Pages sans installation | ✓ SATISFIED (contrôle appareil réel humain) | Site 200, dépôt public |
| WEB-02 | 01-05, 01-08, 01-10, 01-18 | Bascule FR/EN sans perte d'état | ✓ SATISFIED | Stores séparés, `i18n.test.ts`, e2e CI |
| WEB-03 | 01-02, 01-09, 01-16, 01-17 | Concordance exacte/1e-12/statistique avec les fixtures | ✓ SATISFIED | `golden.*.test.ts`, `sample.test.ts` (4σ) |
| WEB-04 | 01-02, 01-04, 01-10, 01-16 | Jeu défini une seule fois | ✓ SATISFIED | `network.ts` source unique ; `purity.test.ts` |
| WEB-07 | 01-07, 01-08, 01-17 | Fractions, bascule décimale, impossible explicite | ✓ SATISFIED | `Frac.svelte`, `format.ts`, `BayesTable.svelte` |
| INF-01 | 01-06, 01-08, 01-18 | Choix de C2, CPD de J1, A1 ; posterior sur C1 | ✓ SATISFIED | `PokerTable`, `ProfilePicker`, `BayesTable` |
| INF-02 | 01-07 | EV exacte de chaque action, « indifférent » | ✓ SATISFIED | `EvTable`, `actionValues`, `bestResponse`, golden |

### Décisions de CONTEXT.md

D-01 à D-03 (règles, main jouable, réseau, calculateur dans cet ordre) : sections présentes dans `App.svelte`. D-04, D-05, D-12, D-13 : `PokerTable`, `BayesTable`, `EvTable` (meilleure action et « indifférent »). D-06 : `detectLocale`. D-07 : clés de noms de cartes testées. D-08, D-09 : six profils et six curseurs au pas de 1/12 (`presets.ts`) ; l'alpha de Nash est donc sur la grille {0, 1/12, 1/6, 1/4, 1/3}, ce que D-09 et la liberté laissée à Claude permettent. D-10 : `NASH_P2` fixe. D-11 : convention de gain net, ante compris (`payoffs`). D-14 : aucune valeur de toute la partie dans `Calculator.svelte`. D-15, D-16, D-17, D-19 : vérifiés dans le code Python. D-21 : dépôt `PUBLIC`, déploiement réussi. Aucune décision contredite.

### Anti-patterns

| Fichier | Ligne | Motif | Gravité | Impact |
| ------- | ----- | ----- | ------- | ------ |
| `web/src/ui/Calculator.svelte` | 11 | Indentation à 4 espaces sur l'import de `t` | ℹ️ Info | Cosmétique, sans effet |

Aucun `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, `PLACEHOLDER` dans les fichiers de la phase (hors fixtures). Aucun stub ni composant vide. WR-07 (garde `g === 0n` dans `Rational.of`, catégorie « necessity ») est volontairement hors périmètre du correctif de revue : informatif, sans impact sur l'objectif.

### Vérification humaine requise

Voir la liste du frontmatter (`human_verification`). En résumé :

1. **Passage téléphone et ordinateur réels** sur le site en ligne, en FR et EN.
2. **Lisibilité des fractions empilées** à 390 px et sur ordinateur.
3. **Bandeau sur une seule ligne** à 390 px.
4. **Table de poker et figures à 390 px**, notamment « J2 se couche » dans l'arbre (WR-05).
5. **Ergonomie des curseurs** (tactile et clavier).
6. **Arbitrage de l'écart UI-SPEC** : l'ordre de tabulation de `PokerTable.svelte` place le siège J1 et ses jetons avant les cartes de J2, alors que `01-UI-SPEC.md` ligne 325 demande « J2 cartes, puis jetons de J1 ». Écart confirmé dans le DOM ; je le range en UNCERTAIN (décision de conception) et non en échec, car aucun critère de succès du ROADMAP ni aucune exigence de la phase 1 ne porte sur l'ordre de tabulation (WEB-08 est en phase 2).
7. **Relancer l'e2e sur HEAD** : les correctifs WR-01 à WR-06 sont locaux, non poussés. Le site en ligne et le run CI `48033426389` correspondent à `3a81c36`. Les modifications postérieures touchant le code livré sont `estimate.py`, `estep.ts`, `rational.ts` et `GameTree.svelte` ; `vitest`, `unittest`, `check`, `build` et `export_fixtures --check` sont verts sur HEAD, mais aucun e2e n'a tourné dessus.

### Résumé des écarts

Aucun écart bloquant. Les remarques à connaître :

- Les cinq critères de succès sont atteints et reposent sur des exécutions de cette vérification, pas sur les SUMMARY.
- Les fixtures couvrent l'EM, le naïf et l'E-step (`estimators.json`, `estep.json`, `datasets.json`), mais le critère 5 ne demande pas le posterior exact, qui rejoint le script en phase 4 (REF-04, hors phase).
- Le ROADMAP indique encore `Phase 1 ... [ ]` dans la liste des phases alors que les 18 plans sont cochés : à mettre à jour par l'orchestrateur à la clôture.
- `.planning/state.json` n'est pas suivi par git (non lié à la vérification).

---

_Vérifié le : 2026-12-08_
_Vérificateur : Claude (gsd-verifier)_
