# Walking Skeleton — Kuhn poker bayésien : simulateur interactif

**Phase:** 1
**Generated:** 2026-12-06

## Capability Proven End-to-End

L'apprenant ouvre la page construite sous `/kuhn-poker-bayes/`, choisit α et lit la probabilité que la carte de J1 reste cachée. Le moteur TypeScript la calcule dans le navigateur à partir du réseau bayésien construit sur les CPD, et le résultat est identique, en chaîne exacte, à la fixture exportée par la référence Python (11/27 à α = 1/6).

Chemin prouvé par le traceur (plan 01-02, tâche 1) : `kuhn_bayes/model.py` (`outcomes`, `hidden_probability`) → `scripts/export_fixtures.py` → `web/tests/fixtures/outcomes.json` → `web/src/core/{num,bn,kuhn}` (Rational, Factor, kuhnNetwork) → test golden Vitest → `web/src/App.svelte` → `vite build` sous la base → `web/scripts/check-dist.mjs` (HTTP 200 sous la base, racine refusée).

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Svelte 5.60.2 (runes) + Vite 8.4.1 + TypeScript 6.0.3 strict, Vitest 5.1.2, Playwright 1.65.2 (CI) | Pile retenue par la recherche projet (STACK.md), installée et construite dans un prototype ; TS 7 exclu (svelte-check 4.7.9 ne le prend pas en charge) |
| Data layer | Pas de base de données. Source de vérité = référence Python stdlib (`kuhn_bayes/`), exportée en fixtures JSON versionnées (`web/tests/fixtures/`, hors de `public/`) ; moteur TS pur (`web/src/core/`) en rationnels BigInt via `Field<T>` (Rational ou flottant) | L'exactitude est le produit : chaque nombre affiché doit égaler la référence Python, vérifiée en CI (`--check` pour la péremption, égalité de chaînes « n/d » côté TS) |
| Single source of the game | Python : arbre déclaratif unique `TREE` (D-16). TS : réseau construit des CPD (`kuhnNetwork`, `PARENTS`), dont dérivent énumération, table de Bayes, espérances, tirage et schémas (WEB-04) | Supprime le double codage ; la concordance des deux sources est garantie par les fixtures |
| Auth | Aucune | Site statique public, sans compte ni serveur |
| Deployment target | GitHub Pages par GitHub Actions (`upload-pages-artifact` + `deploy-pages`, SHA épinglées), base `/kuhn-poker-bayes/`, déploiement seulement sur `main` après les jobs `reference` et `web` verts | Lien partageable sans serveur ; le premier déploiement attend l'action humaine D-21 (dépôt rendu public, Pages activé, source GitHub Actions) |
| Directory layout | `web/src/core/{num,bn,kuhn}` (cœur pur, sans DOM ni `Math.random`), `web/src/i18n` (dictionnaires typés fr/en), `web/src/state` (store de langue séparé du store de scénario), `web/src/ui` (composants Svelte), `web/tests` (Vitest + fixtures), `web/e2e` (Playwright), `web/scripts` (contrôles Node) ; Python inchangé à la racine (`kuhn_bayes/`, `scripts/`, `tests/`) | Couches `num → bn → kuhn` de ARCHITECTURE.md ; la langue ne touche jamais le calcul |
| Routing | Page unique, ancres natives (`#regles`, `#main-jouable`, `#reseau`, `#calculateur`) ; aucun routeur, aucun `pushState` | Pas de 404 au rechargement sur Pages ; le routeur par hash arrive en phase 2 |
| Randomness | Interface `Rng` injectée (`mulberry32`), graine tirée dans l'UI | Cœur déterministe et testable |
| CI | Trois jobs : `reference` (unittest + `export_fixtures --check`) ∥ `web` (audit lockfile, check, test, build, check:dist, e2e) → `deploy` (main, après les deux) | Une fixture périmée ou un test rouge bloque le déploiement |

## Stack Touched in Phase 1

- [ ] Project scaffold (framework, build, lint, test runner) : plans 01-01 et 01-02
- [ ] Routing : page unique servie sous `/kuhn-poker-bayes/`, ancres natives (plans 01-02, 01-10, 01-11)
- [ ] Database : sans objet. Équivalent retenu : une lecture réelle de fixture (`outcomes.json`) et un calcul réel du moteur, comparés en chaînes exactes (plan 01-02)
- [ ] UI : un élément interactif branché au moteur, le sélecteur d'α qui recalcule la probabilité de carte cachée (plan 01-02), puis la bascule FR/EN (plan 01-05)
- [ ] Deployment : site construit et servi sous le sous-chemin (contrôle HTTP local, plan 01-02) ; déploiement réel sur Pages après l'action humaine D-21 (plan 01-12)

## Out of Scope (Deferred to Later Slices)

- Animation de l'élimination de variables et de l'arbre de cliques, point de vue extérieur (phase 2)
- Routeur par hash et navigation entre modules (phase 2)
- Stratégie de J2 réglable, estimation naïf/EM à l'écran, match, ligne « valeur de toute la partie » (phase 3, D-14)
- Posterior exact en mélange de Bêta, REF-04 (phase 4)
- Graine visible et rejouable (WEB-05, phase 3) ; contrôles d'animation et accessibilité complète (WEB-06, WEB-08, phase 2)
- Mise en page téléphone soignée (V2-03) : en v1, utilisable sans défilement horizontal de la page

## Subsequent Slice Plan

Chaque phase suivante ajoute une tranche verticale sans changer ces décisions :

- Phase 2 : l'apprenant regarde l'élimination de variables et les messages de l'arbre de cliques atteindre la même fraction que la table de Bayes de la phase 1.
- Phase 3 : l'apprenant estime la CPD de J1 à partir d'un historique (naïf contre EM) et joue un match avec la meilleure réponse.
- Phase 4 : l'apprenant joue J2 contre un J1 caché pendant que son posterior se met à jour à chaque main.
- Phase 5 : l'apprenant compare son jeu à cinq agents, après une visite guidée de chaque module.
