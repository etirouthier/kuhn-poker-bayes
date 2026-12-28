# Phase 5: Agents, comparaison et visites guidées - Research

**Researched:** 2026-12-26
**Domain:** agents d'apprentissage bayésien (glouton plug-in, glouton prédictif, ε-glouton, Thompson, valeur de l'information) sur le posterior en ligne de la phase 4 ; regret pseudo-espéré ; moyenne sur de nombreux J1 ; visites guidées
**Confidence:** HIGH sur les définitions, l'exactitude (TS = Python exact à 1e-15) et les coûts mesurés ; MEDIUM sur les valeurs de réglage (ε, horizons, nombre de J1) ; LOW sur la citation littérature du knowledge gradient (non vérifiée)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Où jouent les agents**
- **D-01 :** Chaque agent **part du posterior acquis à l'étape 1** du module 3, avec le prior choisi par l'apprenant, comme l'apprenant (D-12 de la phase 4). Même information au départ, mêmes donnes ensuite.
- **D-02 :** Les agents jouent **en parallèle des mains de l'apprenant** : à chaque main que l'apprenant joue à l'étape 2, les cinq agents jouent la même donne (nombres aléatoires communs, flux `play`). Ils ont toujours autant de mains que l'apprenant ; pas de nombre maximal (D-14, D-19 de la phase 4). « Recommencer la partie » remet aussi les agents à zéro.
- **D-03 :** Chaque agent a **son propre posterior** : ses actions décident de ce qu'il observe (une carte reste cachée s'il se couche), donc ses mises à jour diffèrent de celles de l'apprenant. Le moteur et l'interface ne lisent jamais la carte cachée (MAR, D-11 de la phase 4) ; les règles de méthode (exact puis Gibbs, marque sur chaque nombre, D-07 et D-10 de la phase 4) s'appliquent à chaque agent.
- **D-04 :** Les agents vivent dans une **section `#agents` après `#jouer-j2`**, avec son lien de navigation. `#jouer-j2` n'est pas alourdie.
- **D-05 :** Le panneau « pourquoi cette action » (LIVE-08) montre, pour chaque agent à la main courante, **les valeurs qu'il a calculées pour chaque action selon sa règle** (plug-in, prédictive, tirage de Thompson, valeur avec bonus d'information) **puis une phrase** (« il suit parce que… », « il explore : tirage ε »). Les nombres portent leur marque de méthode. Le panneau ne conseille pas l'apprenant (D-13 de la phase 4) : il décrit les agents.
- **D-06 :** Information cachée : rien dans `#agents` ne doit permettre de déduire la carte cachée de J1 avant la révélation, par analogie avec l'amendement de D-15 (phase 4). En particulier, le **regret** (qui dépend du vrai J1) et tout gain d'oracle ne s'affichent qu'**après « Révéler J1 »**. Les gains réalisés des agents, eux, ne dépendent que de leurs actions et de ce qui a été montré : la recherche vérifie qu'ils ne fuient rien (par exemple un agent qui suit révèle la carte de J1 au showdown, ce que l'apprenant n'a peut-être pas vu) et propose le masquage nécessaire.

**Regret et moyenne sur de nombreux J1**
- **D-07 :** Le regret est mesuré **contre la meilleure réponse au vrai J1** : à chaque main, espérance de gain de la meilleure action contre le vrai J1 (sachant la carte de J2 et l'action de J1) moins celle de l'action jouée. C'est le **regret pseudo-espéré** à nombres aléatoires communs ; il est nul au mieux et ne décroît jamais. Base de comparaison étiquetée « meilleure réponse au vrai J1 (oracle) ».
- **D-08 :** La moyenne sur de nombreux J1 porte sur **les cinq agents seulement**. La partie de l'apprenant apparaît comme **une seule courbe** située dans la dispersion des agents : on ne rejoue pas une règle qu'on ne connaît pas.
- **D-09 :** Les J1 de la moyenne suivent **le même déroulé que la partie de l'apprenant** : chaque J1 est tiré de la **loi de génération** (la vérité, D-17 de la phase 4) ; une étape 1 observée sous Nash, de la même longueur que celle de l'apprenant ; puis autant de mains d'étape 2 que l'apprenant en a jouées. Les agents utilisent **le prior choisi par l'apprenant** (avec la loi de génération, prior et vérité coïncident ; avec un autre prior, on voit son effet).
- **D-10 :** Les bandes de la moyenne montrent **les deux, distinguées** : une bande claire pour la dispersion entre J1 (centiles 5 et 95) et une bande foncée pour l'incertitude sur la moyenne (intervalle à 95 %). La légende dit lequel est lequel.

**Agent valeur de l'information (VOI)**
- **D-11 :** L'horizon de l'agent VOI est **réglable parmi quelques valeurs** (par exemple 10, 50, 200 mains restantes), toujours affiché à côté de l'agent. Pas d'agent VOI sans horizon explicite. La définition exacte (knowledge gradient myope à horizon fini ou autre), V* et le coût des mises à jour hypothétiques sont fixés par le spike obligatoire de la recherche.
- **D-12 :** L'ε de l'agent ε-glouton est **fixe et affiché** (valeur à la discrétion de Claude, par exemple 0,1). Le tirage d'exploration a son propre flux aléatoire et il est signalé dans le panneau d'explication.
- **D-13 :** Si un calcul d'agent (valeur prédictive, VOI) est trop coûteux en exact, on l'estime **par tirages du posterior, avec la marque** « par tirages » ou « approché (Gibbs) », comme D-20 de la phase 4. Aucune approximation n'est présentée comme exacte.
- **D-14 :** Glouton plug-in (valeur à la moyenne du posterior, « équivalence de certitude ») et glouton bayésien (espérance prédictive) restent **distincts** et nommés comme tels ; la différence entre eux est expliquée dans le panneau quand elle change l'action.

**Visites guidées (WEB-09)**
- **D-15 :** Chaque module s'ouvre sur un **encart repliable en tête de module**, de 3 à 5 étapes avec Précédent et Suivant. Chaque étape met en évidence un élément de la vraie page, **sans modale ni calque**. Accessible au clavier, tient à 390 px, mouvement réduit respecté ; le bac à sable reste en dessous.
- **D-16 :** La question « devinez avant de voir » est à **choix multiple** (3 ou 4 réponses). L'apprenant répond, puis la page montre le vrai calcul ; la bonne réponse est justifiée par les nombres exacts affichés.
- **D-17 :** La visite est **ouverte la première fois puis repliée** : le navigateur retient qu'elle a été vue (`localStorage`, rien n'est envoyé), avec un bouton « Revoir la visite ». Si `localStorage` est indisponible, la visite s'ouvre simplement à chaque venue.
- **D-18 :** Une visite **prépare l'état de la page** (une donne, une graine, un réglage) pour que l'étape soit visible, **puis rend la main** : à la fin ou en quittant, l'apprenant garde la page telle quelle pour jouer. La visite ne verrouille rien et n'efface pas une partie en cours sans le dire (en particulier l'étape 2 du module 3, verrouillée par D-19 de la phase 4).

### Claude's Discretion
- Valeur de ε (D-12) et valeurs exactes de l'horizon VOI (D-11), fixées par la recherche.
- Nombre de J1 dans la moyenne (D-09) et découpage du calcul en lots interruptibles, selon le budget mesuré.
- Disposition de `#agents` (tableau des cinq agents, courbes de gain et de regret, panneau d'explication), mise en page à 390 px.
- Texte des visites et choix des trois devinettes (une par module), dans le respect de l'exactitude.
- Flux aléatoires des agents (tirage de Thompson, tirage ε, tirages de valeur) sur le modèle `streamRng`.
- Fixture Python et tests de concordance pour les agents déterministes (plug-in, prédictif) et pour le regret.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LIVE-07 | Cinq agents (plug-in, prédictif, ε-glouton, Thompson à tirage joint par main, VOI à horizon affiché) jouent les mêmes donnes contre le même J1 | §« Définitions exactes des cinq agents » : formules fermées à partir de trois moments E[θ_c], E[φ_c], E[θ_c φ_c] du posterior ; mesures de coût par main ; flux `drawRng` par agent et par main ; mémoïsation des posteriors identiques |
| LIVE-08 | Panneau « pourquoi cette action » par agent | §« Ce que le panneau peut montrer » : valeurs P / B / tirage / Q = B + (H−1)·KG, règle d'égalité, comptes d'exploration ; masquage `strict` |
| LIVE-09 | Gain cumulé et regret pseudo-espéré contre les agents, sur sa partie puis en moyenne sur de nombreux J1, avec bandes | §« Regret » (définition, positivité, oracle Python) ; §« Moyenne sur de nombreux J1 » (moteur léger mesuré, 30 J1, plafond 200 mains, IC de Student, centiles 5/95) |
| WEB-09 | Visite guidée par module avec « devinez avant de voir », puis bac à sable | §« Visites guidées » : API de store par étape, réponses calculées, `localStorage` protégé, jamais de révélation de J1 |
</phase_requirements>

## Summary

Les cinq agents se calculent presque entièrement à partir de **trois moments du posterior par carte** : E[θ_c], E[φ_c] et E[θ_c·φ_c]. Les deux premiers sont déjà fournis par `marginal()` (mélange exact ou Rao-Blackwell Gibbs) ; le troisième se lit sur les mêmes composantes du mélange de θ_c (x = b − (b a priori + non[θ_c]) donne le nombre de « non » de φ_c attribué par les mains cachées). Avec eux, la valeur **plug-in** (équivalence de certitude, `valueOf` aux moyennes), la valeur **prédictive bayésienne** (rapport d'espérances E[w_c·G]/E[w_c]) et le **bonus VOI** (knowledge gradient en ligne) se calculent en forme fermée. J'ai vérifié ces formules sur 72 contextes contre une référence **Python en Fractions exactes** : écart maximal 1,1e-15 sur les moments, F, P, B et KG (`spike05/e3.test.ts`, `spike05/py/ref.py`).

**Constat qui change le plan : plug-in et prédictif ne se distinguent presque jamais par leur action.** Elles sont **identiques** après une mise (toutes les actions) et pour `check` après un check ; elles ne diffèrent que pour `mise` après un check, et seulement par la covariance a posteriori Cov(θ_c, φ_c), non nulle uniquement quand des mains cachées « check, mise, J1 se couche » existent pour la carte c. Mesure : sur 144 contextes par (prior, longueur), l'action diffère 0 à 2 fois (≤ 1,4 %) ; sur 40 J1 × 150 mains, gain et regret moyens de plug-in et prédictif sont presque confondus (regret 2,29 contre 2,28 ; 0,94 contre 0,91). D-14 est donc respectée (deux règles distinctes, nommées, expliquées quand l'action change), mais le panneau dira « même action » la quasi-totalité du temps, et **l'interface ne doit pas promettre un contraste fréquent**.

**Autres constats mesurés.** (1) Le regret est ≥ 0 par construction et se confirme à l'oracle Python exact (480 valeurs : écart max 2,2e-16, 0 regret négatif). (2) Le coût par main d'un agent est négligeable jusqu'à ~100 mains d'étape 1 (< 4 ms ; VOI 12-17 ms), puis monte avec le nombre d'états exacts (300 mains : base 26-46 ms, Thompson 58-97 ms, VOI 124-177 ms avec reconstruction exacte), et reste ~25 ms (VOI ~90-105 ms) quand Gibbs prend le relais (> 1e6 états). Calculer le bonus VOI **par repondération des tirages** (0,4-0,7 ms par contexte) au lieu de reconstruire les posteriors hypothétiques ramène le VOI au coût de la base (+ <2 ms), au prix d'un bruit relatif de 7-14 % sur le bonus (0 inversion d'action sur 60 contextes avec 4×1200 tirages). (3) **Le masquage `strict` est nécessaire (aucune règle plus fine prouvable à coût raisonnable) mais lourd** : il cache en médiane 40 à 85 % des mains 1-50 après la première main non vue (mesure sur quatre stratégies d'apprenant) ; l'échappatoire naturelle est « Révéler J1 ». (4) La moyenne sur de nombreux J1 n'est faisable que par un **moteur léger** (Gibbs 4×300, burn 100, ≈ 3 ms par agent et par main) : ≈ 17 ms × n2 par J1 pour les cinq agents, donc 30 J1 × 200 mains ≈ 100 s en arrière-plan (lots, annulable, résultats partiels) ; le résultat est étiqueté « par tirages » (SimNumber), jamais exact.

**Primary recommendation:** Implémenter les cinq agents comme **une fonction pure `agentStep` sur les trois moments du posterior** (une seule construction de posterior par agent et par main, mémoïsée par comptes), avec le bonus VOI par repondération des tirages (marque « par tirages »), le regret évalué après la révélation à partir de l'historique `(c2, a1, action)` par `valueOf` au vrai J1 (validé à l'oracle Python exact), le masquage `strict` à partir du premier showdown inconnu de l'apprenant, et une moyenne limitée à 30 J1 et 200 mains par un moteur Gibbs léger étiqueté approché. Ajouter un module Python `kuhn_bayes/agents.py` (stdlib) et un builder de fixture `agents` (≈ +4 s sur `--check`, mesuré actuellement à 18,1 s).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Définition et calcul des cinq agents (valeurs, tirages, bonus) | Navigateur : `web/src/core/agents/` (TypeScript pur) | Python `kuhn_bayes/agents.py` (référence, tests) | Le cœur reste sans DOM ni Svelte (comme `core/posterior/`) ; Python est l'oracle exact des deux agents déterministes, du regret et du KG |
| Flux aléatoires des agents | `core/rng.ts` (`drawRng` par agent et par main) | — | Reproductibilité indépendante de l'ordre de calcul et de l'horizon |
| État des agents main par main, masquage `d`, courbes | Store Svelte `state/agents.svelte.ts` (nouveau) | `state/liveplay.svelte.ts` (source des donnes et des actions) | Même séparation que `liveplay` ; le store n'écrit jamais un nombre, il relaie le moteur |
| Regret (oracle) | `core/agents/regret.ts` | Python `decision.action_values` | Calculé seulement après `live.revealed`, depuis l'historique ; jamais stocké avant |
| Moyenne sur de nombreux J1 | `core/agents/average.ts` + `state/batches.ts` (`runBatches`) | — | Tout dans le navigateur, par lots de 25 ms, annulable |
| Visites guidées | Composants UI + `state/tour.svelte.ts` | stores des modules 1-3 (API publiques) | La visite pilote les réglages par les setters existants, sans toucher aux parties en cours |
| Persistance « visite vue » | `localStorage` (navigateur) | — | Aucun envoi ; indisponible → ouverte à chaque venue (D-17) |
| Hébergement | Site statique (GitHub Pages) | — | Aucun serveur ; rien de nouveau |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Svelte | 5 (déjà épinglé) | Composants `#agents`, visites | Existant [VERIFIED: web/package.json, lu cette session] |
| TypeScript strict | déjà épinglé | `core/agents/*` | Existant |
| Vitest | 5.1.2 (la sortie de mes spikes affiche `RUN  v5.1.2`) | tests unitaires, goldens, test métamorphique SSR | Existant |
| Playwright | existant | e2e (`web/e2e/*.spec.ts`) | Existant |
| Python 3.11 stdlib | — | `kuhn_bayes/agents.py`, fixture | Contrainte D-19 : référence sans dépendance tierce |

### Supporting
Aucun. Aucune bibliothèque de statistiques n'est nécessaire : l'IC de Student et les centiles se calculent en quelques lignes ; les lois Bêta, les mélanges et Gibbs sont déjà dans `core/posterior/`.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Moteur léger pour la moyenne | Web Worker (Vite le supporte sans paquet) | Ne gèlerait plus rien, mais ajoute un canal de messages, une seconde copie de la config et des tests ; `runBatches` + moteur léger suffit au budget mesuré (≈ 100 s annulable) |
| Bonus VOI par repondération des tirages | Reconstruction exacte des posteriors hypothétiques | Exacte (et vérifiable à 1e-12 par Python), mais 100-226 ms par contexte à 300-400 mains (mesuré) ; à garder comme **niveau exact** sous 60 000 états |
| Un seul niveau (tirages) | Deux niveaux (exact si ≤ 60 000 états, sinon tirages) | Deux niveaux = deux chemins à tester, mais le niveau exact est contrôlable contre Python et sert d'oracle au niveau tirages |

**Installation:** aucune. `npm install` n'est pas à lancer ; `web/scripts/audit-lockfile.mjs` n'est pas concerné.

## Package Legitimacy Audit

Aucun paquet externe n'est installé par cette phase (ni npm, ni PyPI). Aucune vérification `package-legitimacy` n'est requise.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (aucun) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 apprenant: decide(a2) sur la main k  (liveplay.svelte.ts)
        │  donne k = script {c1,c2,uA1,uTie,uA3} (flux `play`, communs à tous)
        │  résultat appris: shown_learner[k], gain_learner[k]
        ▼
 agents.svelte.ts  ── file de travail (runBatches, lots de 25 ms) ── « Main suivante » n'attend jamais
        │   pour chaque agent a ∈ {plugin, predictive, eps, thompson, voi(H)} et la main k :
        ▼
 counts_a(k-1)  ──mémo par (comptes, prior)──►  posterior de l'agent   [exact si ≤ 1e6 états, sinon Gibbs 4×1200]
        │                                          │ moments par carte : E[θ_c], E[φ_c], E[θ_c φ_c]  (via marginal())
        │                                          │ tirages joints (Thompson, bonus VOI par repondération)
        ▼                                          ▼
   contexte (c2, a1) ─────────────►  agentStep(kind, moments, tirages, flux drawRng(seed, lane, k))
                                         → { valeurs par action, action, raison (suit | explore ε | tirage | bonus) , marque de méthode }
        ▼
   resolveStageTwo(vrai J1, script k, action)  →  observed (carte de J1 montrée ou non), gain_a[k]
        ▼
   counts_a(k) = counts_a(k-1) + countPatterns(observed)       (MAR : une main cachée n'entre que par n1[c2], n4[c2])
        │
        ├──► histoire[k] = { c2, a1, action, gain, shown_a }          (pas de regret ici)
        ├──► masque strict : d_a = 1re main k où shown_a[k] ∧ ¬shown_learner[k]  → drapeaux `masked` (k ≥ d_a, gain dès k = d_a)
        └──► si live.revealed : regret_a[k] = max_a' valueOf(vrai J1) − valueOf(vrai J1, action)   (calculé ici seulement)

 Moyenne (bouton, jamais automatique) : pour j = 1..AVG_J1_COUNT
   seed_j = deriveSeed(seed, tag_moyenne ^ j) → drawJ1(seed_j) (loi de génération) → étape 1 sous Nash (longueur = live.position)
   → étape 2 de min(n2, AVG_MAX_HANDS) mains → cinq agents sur le MOTEUR LÉGER (Gibbs 4×300, burn 100) → gain et regret cumulés
   → agrégat par main : moyenne, IC95 Student, centiles 5/95  (étiquette « par tirages »)
```

### Recommended Project Structure
```
web/src/core/agents/
├── moments.ts      # E[θ], E[φ], E[θφ] depuis marginal() (exact ou Gibbs RB) ; moments d'un posterior hypothétique
├── values.ts       # plug-in, prédictive, F, KG (reconstruction exacte et repondération de tirages)
├── step.ts         # agentStep : règle, tirage (ε, Thompson), égalité, raison, drapeau d'exploration
├── regret.ts       # regretOf(vrai J1, c2, a1, action) via valueOf ; cumul ; oracle
├── mask.ts         # première main non vue d_a ; drapeaux masked (règle `strict`)
├── average.ts      # un J1 de la moyenne, agrégat (moyenne, Student, centiles)
└── constants.ts    # AGENT_EPS, VOI_HORIZONS, AGENT_LANES, AVG_*, TIE_EPS
web/src/state/agents.svelte.ts   # file de travail, historique, mémo des posteriors, masquage, annonce unique
web/src/state/tour.svelte.ts     # étape, « vue » (localStorage protégé), réponse choisie
web/src/ui/Agents*.svelte, Tour*.svelte   # composants du 05-UI-SPEC (préfixes de test ag- / tour-)
kuhn_bayes/agents.py             # référence Python exacte (Fractions) : moments, P, B, F, KG, regret
scripts/export_fixtures.py       # + builder `agents` (fixture web/tests/fixtures/agents.json)
```

### Définitions exactes des cinq agents (LIVE-07)

Notation. Contexte `(c2, a1)` : après une mise (`a1 = mise`) J2 choisit `suit` / `couche` ; après un check, `check` / `mise`. Candidats c ≠ c2. `s_c = +1` si la carte de J2 bat c, sinon `−1`. Poids `w_c = θ_c` (après mise) ou `1 − θ_c` (après check). Gain conditionnel à c1 = c : après mise, `couche = −1`, `suit = 2 s_c` ; après check, `check = s_c`, `mise = 1 + (2 s_c − 1) φ_c`. Les valeurs sont celles de `valueOf` et de `decision.action_values`.

| Agent | Valeur calculée par action | Action jouée |
|-------|----------------------------|--------------|
| Glouton plug-in (P) | `valueOf` aux **moyennes** E[θ_c], E[φ_c] (équivalence de certitude) | argmax P ; égalité → règle d'égalité |
| Glouton prédictif (B) | rapport d'espérances `E[w_c · G_a] / E[w_c]` (somme sur c) | argmax B |
| ε-glouton | B (base) ; avec probabilité ε, action tirée **uniformément parmi les deux actions légales** | argmax B sauf tirage ε |
| Thompson | **un seul tirage joint** (θ̃, φ̃) du posterior par main ; `valueOf` à ce tirage | argmax de ces valeurs |
| VOI (horizon H) | `Q_a = B_a + (H − 1) · KG_a` | argmax Q |

Formules fermées (vérifiées contre Python exact, écart ≤ 1,5e-15, `spike05/e3.test.ts` sur `spike05/py/ref.json`) :
- après mise : `P_suit = B_suit = 2 Σ s_c E[θ_c] / Σ E[θ_c]`, `P_couche = B_couche = −1` ;
- après check : `P_check = B_check = Σ s_c E[1−θ_c] / Σ E[1−θ_c]` ;
- après check, `mise` : `P = Σ (1−θ̄_c)(1 + (2s_c−1) φ̄_c) / Σ(1−θ̄_c)` et `B = Σ [E(1−θ_c) + (2s_c−1)(E φ_c − E θ_c φ_c)] / Σ E(1−θ_c)`, donc `B − P = −Σ (2s_c−1) Cov(θ_c, φ_c) / Σ(1−θ̄_c)`.

**P ≡ B sauf pour `mise` après un check, et seulement si Cov(θ_c, φ_c) ≠ 0.** Dans le posterior, θ_c et φ_c sont indépendants sachant l'état des mains cachées ; ils ne se couplent que par les mains cachées « check, mise, J1 se couche » (chemin 4, `n4[c2]`), dont la vraisemblance Σ_{c≠c2}(1−θ_c)(1−φ_c) lie les deux paramètres de la même carte. Sans main cachée de chemin 4 pour la carte c, B = P exactement (écart mesuré 0 au départ, 1,1e-16 en flottant). [VERIFIED: dérivation + 480 comparaisons numériques, `spike05/e4.test.ts` et `e3.test.ts`]

Mesure du désaccord d'action P contre B (24 graines, étape 1 sous Nash, 144 contextes par ligne ; `spike05/out_e4.txt`) :

| Prior | Mains d'étape 1 | Contextes où l'action diffère | Écart de valeur max |P−B| |
|-------|-----------------|-------------------------------|------------------------|
| spec | 0 / 30 / 100 / 200 | 0 / 1 / 0 / 1 | 0 / 4,1e-2 / 5,4e-2 / 5,3e-2 |
| flat | 0 / 30 / 100 / 200 | 0 / 0 / 0 / 2 | 0 / 0,10 / 0,11 / 0,076 |
| wrong | 0 / 30 / 100 / 200 | 0 / 0 / 0 / 0 | 1e-16 / 1,5e-4 / 6,9e-4 / 1,8e-3 |

Deux cas concrets où l'action diffère (à citer dans `agents.why.*` et à servir de test de la phrase D-14) :
- spec, graine 12, 30 mains d'étape 1, contexte (D, check) : P = {check 0,42620, mise 0,42577} → check ; B = {check 0,42620, mise 0,42690} → mise.
- spec, graine 2, 200 mains d'étape 1, contexte (V, check) : P = {check −1, mise −1,01375} → check ; B = {check −1, mise −0,97645} → mise (le prédictif tient compte de la covariance : il mise plus volontiers en bluff).

**Exemple travaillé au départ (prior `spec`, aucune main), calculé en Fractions Python et en TS** : (D, mise) : suit = couche = −1 exactement (égalité) ; (D, check) : check = 1/2, mise = 5/8 ; (V, check) : check = −1, mise = −3/4 ; (V, mise) : suit = −2, couche = −1. [VERIFIED: `kuhn_bayes.decision.action_values` avec les moyennes 1/4, 1/2, 3/4, exécuté cette session]

**Règle d'égalité (TIE).** Deux valeurs à `TIE_EPS = 1e-12` près sont égales. L'égalité est tranchée par **un tirage uniforme commun à tous les agents** (`drawRng(seed, LANE_TIE, k)`), pas par l'ordre des actions : sinon un biais fixe (toujours `couche`) apparaîtrait et plug-in et prédictif divergeraient par simple hasard de départage. Le panneau dit « égalité, départagée au hasard » (`agents.why.tie`). Le cas est réel : au départ avec le prior `spec`, (D, mise) est une égalité exacte pour P, B et ε ; le VOI la tranche par le bonus.

**ε-glouton.** Base = **prédictive** (`AGENT_BASE_GREEDY = predictive`) : c'est la règle la plus fondée, et fixer la même base au VOI et à Thompson rend les comptes d'exploration comparables (action ≠ argmax B). Le tirage ε consomme deux uniformes fixes de son flux (`uEps`, `uAct`) : `explore = uEps < ε`, action = `legal[⌊uAct · 2⌋]`. Avec deux actions légales la probabilité de quitter l'action de base est ε/2 (mesuré : 7,9-8,1 coups d'écart sur 150 mains pour ε = 0,1, attendu 7,5).

**Thompson.** Un tirage joint par main. Exact : `buildExact(stats, prior).sample(1, rng)` ; Gibbs : un tirage conservé choisi par l'`rng` de l'agent. Puis `valueOf(c2, a1, a, θ̃, φ̃)` pour chaque action légale et argmax. Le panneau peut montrer les valeurs tirées et les θ̃_c des candidates : elles viennent du posterior de l'agent, jamais de la carte cachée. Coût mesuré : +30-50 ms par main par rapport à la base (300 mains d'étape 1), car `sample` doit construire le posterior exact.

**VOI : knowledge gradient en ligne à horizon glissant constant (`VOI_DEF`).**
- **Horizon** : `H` = nombre de mains restantes **y compris la main courante**, constant à chaque main (« horizon glissant »). Dans une partie sans plafond (D-14 de la phase 4) il n'y a pas de fin, donc ni horizon décroissant ni horizon fini épuisé : l'agent joue **comme s'il lui restait H mains**, et l'interface le dit (`agents.horizon.def`).
- `Q_a = B_a + (H − 1) · KG_a` : gain immédiat prédictif plus (H − 1) fois le **gain attendu par main de la politique prédictive-gloutonne après l'observation**.
- `F(D)` = (1/6) Σ_{c2, a1} max_a Σ_{c≠c2} E_D[w_c G_a] : gain attendu **par main** d'un joueur prédictif-glouton sous un posterior D. C'est l'approximation « un pas » de la fonction de valeur optimale V* (le V* exact, une programmation dynamique sur les états du posterior, est intractable ici).
- `KG_a = E_{o | a}[ F(D' ⊕ o) ] − F(D')`, où `D'` est le posterior après l'observation de a1 seule (mélange Σ_c q_c · D ⊕ (c, a1) avec `q_c = E[w_c] / Σ E[w]`, exactement le posterior d'une main cachée sous MAR) et `o` le résultat de l'action : (après mise) `couche` → rien de plus (KG = 0 exactement) ; `suit` → carte c montrée (probabilité q_c, `yes[θ_c]++`) ; (après check) `check` → carte montrée (`no[θ_c]++`) ; `mise` → J1 suit avec la carte c (probabilité E[(1−θ_c)φ_c]/Λ, `no[θ_c]++`, `yes[φ_c]++`) ou se couche, main cachée (`n4[c2]++`). KG ≥ 0 (martingale et convexité de F). H ne fait que mettre le bonus à l'échelle : **KG se calcule une fois par main et sert à tous les horizons**.
- Coût : reconstruction exacte = 2 posteriors (après mise) ou 5 (après check) par main (moyenne mesurée 3,2-3,5). Par **repondération des tirages** du posterior : aucune reconstruction, 0,4-0,7 ms par contexte pour 4000 tirages.

Exemple travaillé de l'effet de l'horizon (prior `spec`, aucune main, mesuré, `spike05/out_e11.txt`) : contexte (D, check) : B = {check 0,5, mise 0,625}, KG = {check 0,00625, mise 0,0046875} ; Q = {check 0,556 / 0,806 / 1,744 ; mise 0,667 / 0,855 / 1,558} pour H = 10 / 50 / 200 : le VOI **mise** (exploite) à H = 10 et 50 et **checke** (explore, apprend plus) à H = 200 ; le basculement se produit à H − 1 = 80. Contexte (D, mise) : B = {couche −1, suit −1} (égalité), KG(suit) = 0,00625 : dès H ≥ 2 le VOI suit. Les contextes (V, mise), (R, mise), (R, check) ont KG = 0 (à 1e-16 près) : la décision est fixée par les valeurs constantes (7 valeurs sur 12 sont constantes).

Comportement mesuré sur 30-40 J1 tirés (moteur léger, 150 mains d'étape 2, gain cumulé moyen ± IC 95 %, regret moyen ; `spike05/out_h_*.txt`, `out_e7_*.txt`) :

| Départ | Agent | Gain | Regret | Coups d'exploration / 150 mains |
|--------|-------|------|--------|--------------------------------|
| spec, 0 main | plug-in | 34,7 ± 7,9 | 2,51 ± 1,51 | 0,1 |
| spec, 0 main | prédictif | 35,1 ± 7,8 | 2,51 ± 1,52 | 0 |
| spec, 0 main | ε = 0,1 | 29,3 ± 7,7 | 8,38 ± 1,69 | 7,9 |
| spec, 0 main | Thompson | 33,5 ± 7,8 | 4,15 ± 1,04 | 11,1 |
| spec, 0 main | VOI H = 10 / 50 / 200 | 35,2 / 35,3 / 35,4 (± 7,8) | 2,48 / 2,35 / 2,59 | 1,3 / 3,4 / 4,5 |
| wrong, 0 main | prédictif | 31,2 ± 7,2 | 6,70 ± 3,20 | 0 |
| wrong, 0 main | VOI H = 10 / 50 / 200 | 31,4 / 31,4 / 31,6 | 6,53 / 6,31 / 6,09 | 0,3 / 0,8 / 1,8 |

Lecture honnête pour l'interface : l'**exploration par ε coûte cher** (regret ×3,3), Thompson explore plus que le VOI, et **le VOI ne bat pas franchement le glouton sur ce jeu** (ses intervalles recouvrent ceux du glouton ; un horizon très long, 10 000, sur-explore : regret 3,6 contre 2,3). Un horizon plus long **augmente bien le nombre de coups d'exploration** (1,3 → 3,4 → 4,5), ce qui répond au besoin de « voir » l'effet de l'horizon (CONTEXT, Specifics) ; l'écart de gain, lui, est dans le bruit. Les textes ne doivent pas promettre que « le VOI gagne ».

### Moteur : une construction par agent et par main, mémoïsée

- Le posterior d'un agent est une fonction de (comptes, prior, graine) : **mémoïser par clé de comptes** (les agents plug-in, prédictif, ε et VOI ont presque toujours les mêmes comptes, donc partagent le calcul ; Thompson aussi tant que les actions coïncident). Les chaînes Gibbs utilisent les voies existantes (`lane0` par défaut 0 à 3 ; l'estimation des valeurs de phase 4 utilise 4 à 7 et la voie 8).
- Aucune nouvelle voie pour le posterior : les agents réutilisent `buildExact` / `gibbsPosterior` avec la graine de la partie, exactement comme la partie de l'apprenant.
- **Chiffres de coût (par main d'un agent, 60 mains d'étape 2 après N mains d'étape 1, graines 1 et 3, 8 cœurs, Node v24, charge ≈ 0,1 au départ ; moyenne par agent ; `spike05/out_e2.txt`)**

| Étape 1 | plug-in / prédictif / ε | Thompson | VOI (reconstruction exacte) | Méthode |
|---------|-------------------------|----------|------------------------------|---------|
| 0 main | 0,1-0,5 ms | 0,2-0,5 ms | 0,4-0,6 ms | exacte |
| 100 mains | 2,1-3,9 ms | 6,3-8,2 ms | 11,7-16,6 ms (p95 33-46) | exacte |
| 300 mains | 26-46 ms | 58-97 ms | 124-177 ms (p95 312-370, max 390) | Gibbs sur 30-77 % des mains, exact sinon |
| 500 mains | 24-33 ms | 41-49 ms | 87-106 ms (p95 139-170) | Gibbs (100 %) |

À 300 mains, cinq agents cumulent ≈ 300-450 ms par main si tout est recalculé, **sans mémoïsation** ; l'apprenant ne doit pas attendre : la file de travail (`agents.lag`) calcule en lots après `decide` et pendant que l'apprenant lit la main suivante. Un posterior exact près du budget coûte jusqu'à 50-60 ms (≈ 100+ ms vers 1e6 états, WR-A02 de la phase 4) : une étape de lot peut dépasser 25 ms (le lot garde « au moins une étape »), comme en phase 4.

### Moteur léger pour la moyenne sur de nombreux J1 (D-13)

Le calcul complet coûte 20-180 ms par agent et par main : 50 J1 × 5 agents × 200 mains × 25 ms ≈ 1250 s, impossible. Moteur léger : `gibbsPosterior(stats, prior, seed_j, { chains: 4, iters: 300, burn: 100 })` (800 tirages) et bonus VOI par repondération de ces tirages. **Précision mesurée contre l'exact** (24 graines, `spike05/out_e5.txt`, `out_e6.txt`) :

| Réglage Gibbs | ms par appel (100 / 200 / 300 mains) | RMSE θ̄ / φ̄ / E[θφ] (300 mains) | Inversions d'action B sur contextes non triviaux |
|---------------|--------------------------------------|----------------------------------|--------------------------------------------------|
| 2×160 burn 60 | 0,84 / 0,90 / 1,14 | 2,1e-3 / 7,5e-3 / 5,9e-3 | 0/72, 1/72, 0/69 |
| 4×200 burn 80 | 1,6 / 2,3 / 2,8 | 1,5e-3 / 4,6e-3 / 3,8e-3 | 0/72, 1/72, 0/69 |
| 4×1200 burn 200 (complet) | 12,7 / 14,1 / 15,2 | 4,9e-4 / 1,5e-3 / 1,2e-3 | 0/72, 1/72, 0/69 |

Bonus VOI par tirages contre reconstruction exacte (60 contextes non constants par ligne) : 4×300 burn 100 → erreur relative médiane 0,21-0,58 et **0 inversion d'action de VOI** pour H = 10/50/200 sauf 1 à 100 mains/H = 200 ; 4×1200 → erreur relative médiane 0,07-0,14 et 0 inversion. Les erreurs de décision restent rares mais **non nulles** : tout nombre de la moyenne est « par tirages » (`SimNumber`), jamais exact. Choix : **4×300 burn 100** pour la moyenne (≈ 3,2-3,4 ms par agent et par main, regret et bonus compris, mesuré en un seul processus ; 5,9-7,0 ms quand quatre processus tournaient en parallèle).

### Regret (LIVE-09, D-07) — définition validée avant l'interface

`r_a(k) = max_{a'} ev_{a'}(c2_k, a1_k) − ev_{a_k}(c2_k, a1_k)` avec `ev` = `valueOf(c2, a1, a, θ*, φ*)` au **vrai J1** (équivalent à `kuhn_bayes.decision.action_values(p1_vrai, c2, a1)` : table de Bayes sur c1 avec θ*, réponse de J1 par φ*). `R_a(k) = Σ_{j ≤ k} r_a(j)`.
- **≥ 0 par construction** (même flottant des deux côtés : `max(...) − ev` est exactement ≥ 0 et vaut 0 ssi l'action jouée est un argmax) ; **R croissant au sens large** ; 0 pour la meilleure réponse jouée ; « pseudo-espéré » car l'espérance conditionnelle à (c2, a1) remplace le gain réalisé : le bruit de la carte de J1 et de la pièce de φ disparaît, les nombres aléatoires communs font que les écarts entre agents ne viennent que des décisions.
- **Validation à l'oracle Python exact** : 40 J1 tirés × 6 contextes × 2 actions = 480 valeurs ; Python reçoit les CPD flottantes par `Fraction(float)` (exact, les flottants sont des rationnels dyadiques) ; **écart max |TS − Python| = 2,2e-16, 0 regret négatif** (`spike05/e10.test.ts`, `spike05/py/truth.py`). Tolérance de golden : 1e-12 par main ; cumul de quelques milliers de mains ≈ 1e-10 (somme flottante) : tolérance 1e-9 sur le cumul.
- **Quand** : calculé **seulement après `live.revealed`** et **depuis l'historique** `(c2, a1, action)` conservé, jamais stocké avant : défense en profondeur de D-06 (aucune valeur dépendant de θ*, φ* n'existe en mémoire avant la révélation). Le regret de l'apprenant se calcule de la même façon à partir de ses actions (`play`) ; l'oracle est la ligne de zéro (son gain réalisé se calcule aussi après la révélation).
- Piège numérique : tout `KG` ou regret flottant de |x| < 1e-12 est ramené à 0 (le KG mesuré a des −8e-17 et 1e-16 là où il vaut 0) ; sinon un signe `−0` ou `−1e-16` s'affiche.

### Fuite d'information cachée (D-06) et masquage `AGENT_MASK_POLICY`

Une fuite exige deux conditions simultanées à la main k : (1) la main de l'apprenant reste **cachée** (il s'est couché devant une mise, chemin 1, ou il a misé après un check et J1 s'est couché, chemin 4) ; (2) l'agent **voit** c1 (il suit une mise ou checke après un check, donc showdown). Pour l'agent a, `d_a` = première main k où les deux se produisent. Conséquences :
- le gain de l'agent à la main `d_a` dévoile la position de c1 par rapport à c2 (±1 ou ±2) ;
- son posterior après `d_a` dépend de c1 (le comptage va dans `yes[θ_c]` ou `no[θ_c]` de la carte c) : **toute valeur, action ou gain de l'agent aux mains k > d_a est fonction de la carte cachée**.
- Une action de l'agent qui se couche alors que l'apprenant s'est couché aussi (même mise, mêmes nombres communs `uA3`) ne fuit rien.
- Les valeurs et l'action de l'agent à la main `d_a` elle-même viennent du posterior d'**avant** cette main : sans fuite ; seul son gain l'est.

**Règle recommandée : `strict`.** Flags : valeurs/action visibles jusqu'à k = `d_a` incluse, gain visible jusqu'à `d_a − 1`, tout masqué ensuite. **Raison** : après `d_a`, les valeurs de l'agent diffèrent numériquement entre les deux mondes (c1 = l'une ou l'autre des deux cartes possibles) ; un test métamorphique avec contrôle positif le montre (voir Validation Architecture). **Aucune règle plus fine n'est prouvable à coût raisonnable** : il faudrait montrer qu'une action ou un gain est identique dans tous les mondes compatibles avec ce que l'apprenant a vu ; les mondes se réduisent à des vecteurs de comptes (polynomial en nombre de mains non vues par groupe), mais chaque action de l'agent après `d_a` rebranche les mondes ; non tenté, donc non proposé.

**Coût mesuré du `strict`** (30 graines, étape 1 de 100 mains, 300 mains d'étape 2, stratégies d'apprenant types ; `spike05/out_e9.txt`) : médiane de `d` et part des mains masquées parmi les 1-50 / 1-100 / 1-300 :

| Apprenant | `d` médiane (p10-p90) | Masquées sur 1-50 | 1-100 | 1-300 |
|-----------|-----------------------|-------------------|-------|-------|
| se couche toujours | 4 (1-21) | 0,84 | 0,92 | 0,97 |
| suit toujours | 15-43 (1-180) | 0,21-0,45 | 0,32-0,60 | 0,50-0,85 |
| Nash-like | 10-13 (1-196) | 0,40-0,63 | 0,45-0,78 | 0,53-0,92 |
| prudent | 10-37 (1-239) | 0,36-0,60 | 0,44-0,77 | 0,53-0,92 |

(plage = selon l'agent ; l'ε-glouton est masqué plus tôt, car il explore et suit plus.) **Le strict masque donc la majorité de la comparaison pendant la partie** ; la comparaison complète apparaît à « Révéler J1 » (qui lève aussi le masquage des agents : à vérifier par le plan, car la carte révélée n'est plus secrète). Cela doit être **dit à l'utilisateur** (voir Open Questions Q1) : il peut préférer une autre règle de produit (par exemple : n'afficher les agents qu'après la révélation, plus simple et plus lisible), mais ce n'est pas à la recherche de le décider.

### Moyenne sur de nombreux J1 (D-08 à D-10)

- **Tirage de chaque J1** : `seed_j = deriveSeed(seed, TAG_MOYENNE ^ j)` puis les fonctions existantes avec cette graine : `drawJ1(seed_j)` (loi de génération `spec`, D-09), étape 1 `stageOneScripts(seed_j, live.position)` sous Nash, étape 2 `stageTwoScripts(seed_j, n2')`. Tous les agents d'un même J1 partagent donc les mêmes donnes (nombres aléatoires communs) ; les J1 sont indépendants. Les flux `mulberry32` de deux J1 peuvent se chevaucher avec une probabilité négligeable pour 30 J1 (≈ 0,2 %, 03-REVIEW IN-01).
- **Nombre** : `AVG_J1_COUNT = 30`. Coût ≈ 17 ms × n2' par J1 pour cinq agents au moteur léger (sans mémoïsation) : 30 J1 × 200 mains ≈ 100 s en arrière-plan ; 30 J1 × 50 mains ≈ 26 s. **Plafond** : `AVG_MAX_HANDS = 200` (la moyenne porte sur les min(n2, 200) premières mains et le dit : `agents.avg.capped`) ; au-delà le coût est linéaire et l'attente dépasse 2 minutes. Les résultats s'**affinent J1 après J1** (agrégat recalculé après chaque J1, résultats partiels étiquetés si l'apprenant arrête).
- **Découpage** : `runBatches(total = AVG_J1_COUNT × n2', step, io, BATCH_BUDGET_MS)` avec `browserBatchIo`, une étape = une main d'un J1 pour les cinq agents (≈ 15-20 ms, tient dans le lot de 25 ms ; `AVG_BATCH = 25 ms`, au moins une étape par lot). L'ordre est « J1 par J1 » (pas « main par main ») pour que chaque J1 complet puisse entrer dans l'agrégat.
- **Largeur des bandes (mesurée)** : sd entre J1 ≈ 20 pour le gain cumulé à 150 mains, 2-9 pour le regret ; avec N = 30-40, demi-largeur de l'IC ≈ ±6-8 (gain) et ±1-3 (regret) : les agents sont **indiscernables en gain moyen** ; le regret sépare ε (8,4-8,5) de la famille gloutonne (2,3-2,5). C'est exactement la leçon de CONTEXT (« un agent peut être meilleur en moyenne sans l'être sur chaque J1 ») ; ne rien promettre de plus.
- **IC de la moyenne (`AVG_CI_METHOD`)** : intervalle de Student sur la moyenne des N valeurs par J1 à la main k, `m ± t_{N−1; 0,975} · s/√N`. Quantiles de t vérifiés par intégration numérique de la densité (CDF = 0,975 à 1e-5) : df 29 → 2,045 ; df 19 → 2,093 ; df 9 → 2,262 ; df 99 → 1,984. Implémentation sans table : t-CDF par `betaCdf` de `core/posterior/special.ts` + bissection, testée contre ces valeurs. Les valeurs par J1 ne sont pas normales (regret asymétrique, plancher à 0) : l'IC est approché ; l'étiquette dit « par tirages » et le plan ne doit pas le présenter comme exact.
- **Bande claire** : centiles 5 et 95 empiriques à interpolation linéaire (type 7) sur les N valeurs par J1 ; avec N = 30 ce sont des interpolations entre les 2e-3e et 28e-29e statistiques d'ordre.
- **Marques** : tout nombre de la moyenne = `SimNumber` (« par tirages ») ; les valeurs d'un agent dans la partie = exactes (≤ 1e6 états), approchées Gibbs sinon, ε et Thompson « par tirage », bonus VOI exact ou « par tirages » selon son niveau.
- **Prior de la moyenne** = prior de l'apprenant (D-09) ; l'effet d'un prior faux est visible (regret `wrong` 6,7 contre 2,5 pour `spec`, mesuré).

### Visites guidées (WEB-09)

API publiques utilisables par une visite, **sans jamais appeler `revealLive`** [VERIFIED: web/src/state/*.svelte.ts, grep des exports cette session] :
- module 1 `scenario.svelte.ts` : `scenario` (l.32), `selectProfile` (l.49), `setAlpha` (l.55), `currentP1` (l.67), `setA1` (l.72), `setA2` (l.80), `setA3` (l.89) ;
- module 2 `estimation.svelte.ts` : `est` (l.62), `setEstSeed` (l.96), `estView` (l.179), `hiddenHands` (l.201), `setHistFilter` (l.248), `setHistPage` (l.258), `setReveal` (l.268), `selectHand` (l.273), `selectedHand` (l.284) ;
- module 3 `live.svelte.ts` : `livePlayer` (l.62), `live` (l.73), `revealLive` (l.154, **interdit aux visites**), `requestPosition` (l.317, déplace le lecteur de l'étape 1), `setLivePrior` (l.370) et `setLiveSeed` (l.381) qui **retournent `false` si verrouillé**, `lockLive` (l.395) ; `liveplay.svelte.ts` : `play` (l.69), `playCounts` (l.110), `gainSeries` (l.144), `decide` (l.371), `nextHand` (l.400), `restartGame` (l.412).
- Règles : une visite du module 3 **vérifie `live.locked` / `play.started` avant tout réglage** et saute ou désactive l'étape (`tour.*.locked`) au lieu d'effacer ; elle ne déplace le lecteur que si `!live.locked` ; elle ne lance jamais `decide`, `nextHand`, `restartGame` ni `revealLive`. « Rétablir mon réglage » : la visite mémorise les valeurs de départ avant la première étape et les remet **uniquement si l'apprenant n'a pas changé le réglage depuis** (comparaison à la valeur posée par la visite).
- **Réponses calculées, jamais écrites** (A-11 du UI-SPEC) : module 1 compare `P(c1b | mise)` à `P(c1b)` avec les fractions exactes de `bayesTable` (`core/kuhn/calculator.ts` l.30) sur `currentP1()` ; module 2 vérifie que la trace de log-vraisemblance EM ne baisse jamais ; module 3 compte les paramètres dont la largeur de l'intervalle à `CREDIBLE_LEVEL` baisse strictement entre la main 0 et la main n. Aucune ne lit la carte cachée ni la vraie CPD de J1 (test statique : ces fichiers n'importent pas `liveTrueJ1`).
- **`localStorage`** : lecture et écriture dans `try/catch`, clé versionnée (`kuhn.tour.<module>.v1`), valeur booléenne seule, jamais d'identifiant ; accès `window.localStorage` lui-même peut lever (mode privé, stockage désactivé) : un échec = « non vue » à chaque venue (D-17). Le SSR des tests n'a pas de `window` : garde `typeof window`.

### Intégration avec `liveplay.svelte.ts`

[VERIFIED: web/src/state/liveplay.svelte.ts:371-398 et 412-431, lus cette session] `decide(a2)` appelle `resolveStageTwo(liveTrueJ1(), scriptAt(play.hand - 1, dealtSeed), a2)` puis pousse `gains.you`/`gains.nash` ; `restartGame()` fait `gains = { you: [], nash: [] }` ; `resetLivePlay({ schedule })` ne prend **que** `schedule` comme option.
- Les agents se branchent **après** `decide` (callback ou `$effect` sur `statsVersion`) : lire `play.hand`, le script de la main, `play.last.shownC1 !== null` (l'apprenant a vu c1). Les agents réutilisent le même `scriptAt`/graine (`dealtSeed`) → même donne.
- `restartGame()` et `resetLivePlay()` **doivent aussi remettre à zéro le store des agents** (jeton `gen` comme dans `liveplay`) ; un changement de graine ou de prior avant la première décision redistribue la donne : les agents repartent du posterior de l'étape 1 (D-01).
- **Surface de fuite existante** : `cumulativeGains().nash` (l.134) et `gainSeries().nash` (l.144) existent encore (WR-B02 les masque côté interface). `agents.svelte.ts` et ses composants **ne doivent jamais lire `.nash`** : test statique.
- **Test métamorphique : il manque une prise de test.** `resetLivePlay` n'accepte pas de scripts. Le plan doit ajouter une option de test (par exemple `resetLivePlay({ scripts })`, ou injection dans `core/agents/` qui prend les scripts en paramètre) : sans quoi on ne peut pas fabriquer deux mondes à c1 différent. Le plus simple est de tester la **couche moteur** (`agentStep` + `mask`) avec des scripts explicites, et de rendre `#agents` en SSR (`render` de `svelte/server`, comme les tests `liveplay-*.test.ts`) avec le store alimenté par ces scripts.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Posterior exact / Gibbs, marginales, tirages | un nouveau sampler ou un nouveau mélange | `buildExact`, `gibbsPosterior`, `marginal()`, `sample()` | Déjà validés (golden 1e-12, R-hat) ; l'exact et le Gibbs gardent leurs marques |
| Valeur d'une action à des CPD données | une seconde formule de valeur | `valueOf`, `actionValuesAt` ; `decision.action_values` en Python | Une seule définition ; `valueOf` = oracle du regret |
| Flux aléatoires | `Math.random`, un nouveau PRNG | `drawRng(seed, lane, index)` (sfc32) et `streamRng` | Reproductibilité ; interdit d'utiliser le hasard global (CLAUDE.md) |
| Découpage des longs calculs | un `setTimeout` maison | `runBatches` + `browserBatchIo` (`state/batches.ts`) | Non-gel, annulation, progression déjà testés |
| Quantile de Student | une table codée à la main | t-CDF par `betaCdf` + bissection, testée à 2,045 (df 29) | Pas de table à justifier |
| Centiles | tri ad hoc par indice | une fonction `quantile` (type 7), testée | Définition unique, citée |
| Réponse « devinez » | un texte écrit en dur | `answerOf(module)` calculé à partir des nombres du moteur | Core Value : jamais un nombre faux |
| Accès `localStorage` | lecture directe | enveloppe `try/catch` + garde `typeof window` | Mode privé, stockage désactivé, SSR |
| Fichiers de visite : mise en évidence | une modale / un calque | classe sur l'élément réel + `aria-describedby` | D-15 interdit modale et calque |

**Key insight :** tout ce que les agents calculent se ramène à des **moments** d'un posterior que le moteur de phase 4 sait déjà donner ; la tentation est de recalculer des intégrales ou des posteriors hypothétiques à la main — la repondération de tirages et les trois moments suffisent.

## Common Pitfalls

### Pitfall 1 : croire que plug-in et prédictif diffèrent souvent
**What goes wrong :** une interface construite autour d'un contraste fréquent (« le prédictif décide autrement ») ; en pratique 0-1 contexte sur 144.
**Why it happens :** B ≡ P sauf pour `mise` après check, via Cov(θ_c, φ_c) (mains cachées de chemin 4 seulement).
**How to avoid :** copie conditionnelle (« même action ») et exemples cités plus haut comme tests ; ne pas inventer de différence ; le test de phrase D-14 utilise les deux cas concrets.
**Warning signs :** une règle P ≠ B sans main cachée de chemin 4 : bug.

### Pitfall 2 : égalité exacte au départ
**What goes wrong :** (D, mise) avec `spec` et aucune main : suit = couche = −1 ; un `>` strict choisit toujours `couche`, plug-in et prédictif s'écartent par hasard de départage, ou l'ordre des actions biaise.
**How to avoid :** `TIE_EPS = 1e-12`, tirage de départage **commun**, phrase `agents.why.tie`, test sur la fixture « aucune main ».
**Warning signs :** deux agents de même valeur qui jouent différemment.

### Pitfall 3 : valeur affichée de l'apprenant (M) confondue avec celle de l'agent (B)
**What goes wrong :** D-18 (phase 4) affiche pour l'apprenant la **moyenne de V sous le posterior** `M = E[V(θ, φ)]` (rapport conditionnel moyenné) ; le prédictif B est un rapport d'espérances. M, P et B sont trois nombres différents. La copie `agents.a.bayes.rule` du UI-SPEC (« valeur moyenne … sur tout le posterior ») ressemble à M, pas à B.
**How to avoid :** nommer B « espérance prédictive » (D-14, D-18 réserve l'espérance prédictive à l'agent) et reformuler la copie ; ne jamais réutiliser `actionValuesAt` comme valeur de l'agent prédictif. Voir Open Questions Q2.
**Warning signs :** le panneau de l'agent prédictif montre les mêmes nombres que la carte de valeurs de l'apprenant.

### Pitfall 4 : fuite par `cumulativeGains().nash` ou par un nombre d'agent après `d_a`
**What goes wrong :** une courbe d'agent ou un total de gains qui dépend de la carte cachée avant la révélation ; ou un `data-source="oracle"` avant `live.revealed`.
**How to avoid :** masque `strict` produit par le moteur (drapeaux), jamais décidé par un composant ; regret calculé seulement après révélation depuis l'historique ; gardes statiques (« aucun `.nash` dans `agents*` », « aucun `data-source="oracle"` avant la révélation »).
**Warning signs :** une série d'agent continue après `d_a` dans le DOM avant « Révéler J1 ».

### Pitfall 5 : reconstruire des posteriors hypothétiques à chaque main
**What goes wrong :** VOI à 124-177 ms par main à 300 mains (jusqu'à 390 ms), 100-226 ms par contexte à 300-400 mains en exact.
**How to avoid :** niveau exact seulement sous `VOI_EXACT_STATES = 60 000` ; au-delà, repondération des tirages (marque « par tirages ») ; mémoïser les posteriors par comptes.
**Warning signs :** `Main suivante` attend ; `agents.lag` ne se vide pas.

### Pitfall 6 : KG négatif ou « −0 »
**What goes wrong :** −8e-17 affiché ou pris pour une préférence.
**How to avoid :** `if (Math.abs(x) < 1e-12) x = 0` et `Math.max(0, kg)` ; test « KG ≥ 0 ».

### Pitfall 7 : le hasard des agents dépend de l'ordre de calcul
**What goes wrong :** rejouer après un changement d'horizon ou l'ajout d'un agent change l'ε ou le tirage de Thompson d'un autre agent.
**How to avoid :** `drawRng(seed, lane, k)` par agent et par main, ordre de tirage fixe (`uEps, uAct` ; départage commun) : voies 16 (départage commun), 17 (ε), 18 (Thompson), 19-23 réservées ; la moyenne dérive `seed_j` par `deriveSeed`. Test de séparation des flux : deux agents ne partagent aucune sortie.

### Pitfall 8 : posterior de l'agent à des comptes mutés
**What goes wrong :** `counts_a` partagés par référence entre agents ; une main d'un agent change celui d'un autre.
**How to avoid :** `addCounts` renvoie un nouveau tableau (déjà le cas) ; tests de symétrie.

### Pitfall 9 : visite qui efface une partie
**What goes wrong :** une étape appelle `setLivePrior`/`setLiveSeed`/`restartGame` ou déplace le lecteur alors que `live.locked`.
**How to avoid :** tester `live.locked` d'abord ; les setters retournent `false` si verrouillé (à propager à la visite) ; test e2e « visite après 3 mains jouées : la partie est intacte ».

### Pitfall 10 : garde de clés i18n
**What goes wrong :** `web/tests/i18n.test.ts` a une liste `MODULE_PREFIXES` (`'live.'` en dernier) et une garde de nombre `expect(LIVE_KEYS.length).toBe(153)` ; des clés `agents.*`/`tour.*` ajoutées sans mise à jour échouent ou, pire, échappent au contrôle de parité/mots interdits. La garde des mots interdits (`FORBIDDEN` : meilleur, recommandé, conseillé, optimal, indifférent, best, recommended, advised, advice…) ne s'applique qu'aux clés `live.` ; une phrase d'agent comme « le meilleur » ou « optimal » (le glouton est « optimal » en jargon) passerait.
**How to avoid :** ajouter `'agents.'` et `'tour.'` à `MODULE_PREFIXES` ; étendre `forbiddenIn` aux deux préfixes, avec une liste blanche explicite pour « oracle / meilleure réponse au vrai J1 » (libellé verrouillé par D-07 : « meilleure réponse au vrai J1 (oracle) », qui contient « meilleur ») ; garde de nombre propre par préfixe ; étendre `live-static.test.ts` (aucun `tabindex` > 0, aucune modale, aucune animation, tables dans une région focalisable, SVG `role="img"`).

### Pitfall 11 : compter l'exploration par agent de façon incomparable
**What goes wrong :** ε compte les tirages ε, VOI compte Q ≠ B, Thompson compte tirage ≠ B : trois définitions.
**How to avoid :** `EXPLORE_DEF` unique : coup d'exploration = action ≠ argmax B (égalité de B : non). Plug-in et prédictif : « — » (règles gloutonnes).

### Pitfall 12 : plug-in du Python qui lit des flottants
**What goes wrong :** comparer à 1e-12 une valeur Python calculée en flottants.
**How to avoid :** fixtures en `Fraction` (moments exacts) puis conversion en flottant seulement à l'écriture JSON, comme les fixtures existantes.

## Code Examples

Les extraits viennent de mon moteur d'essai (`/tmp/claude-1000/s/865106507081/scratchpad/spike05/lib.ts`, `light.ts`), qui importe le vrai moteur de phase 4 sans le modifier ; ils sont validés contre Python (écart ≤ 1,5e-15). Le plan les **réécrit** dans `web/src/core/agents/` (ce ne sont pas des fichiers du dépôt). Source : [VERIFIED: `spike05/e3.test.ts`, 72 contextes].

### Trois moments du posterior (exact ou Gibbs Rao-Blackwell)
```typescript
// E[θ_c], E[φ_c] par marginal() ; E[θ_c φ_c] par les composantes du mélange de θ_c : x = b − (b a priori + non[θ_c])
// est le nombre de « non » de φ_c attribué par les mains cachées ; E[φ | x] = Aφ/(Aφ + Bφ + x) (Aφ, Bφ déjà mis à jour des données révélées).
const thm = post.marginal(`theta_${c}`), phm = post.marginal(`phi_${c}`)
th[i] = mixMean(thm); ph[i] = mixMean(phm)
let acc = 0
for (let k = 0; k < thm.w.length; k++) {
  const x = thm.b[k]! - bTh
  acc += thm.w[k]! * (thm.a[k]! / (thm.a[k]! + thm.b[k]!)) * (aPh / (aPh + bPh + x))
}
thph[i] = acc
```

### Valeurs plug-in et prédictive d'un contexte
```typescript
const plugin = (m, c2, a1) => legalA2(a1).map((a) => valueOf(c2, a1, a, m.thetaBar, m.phiBar))  // équivalence de certitude
function predictive(m, c2, a1) {                      // rapport d'espérances E[w G]/E[w]
  const cs = CARDS.filter((c) => c !== c2)
  const Ew = (c) => (a1 === 'mise' ? m.th[idx(c)] : 1 - m.th[idx(c)])
  const lam = sum(cs.map(Ew))
  if (a1 === 'mise') return { couche: -1, suit: sum(cs.map((c) => 2 * s(c2, c) * Ew(c))) / lam }
  return {
    check: sum(cs.map((c) => s(c2, c) * Ew(c))) / lam,
    mise: sum(cs.map((c) => Ew(c) + (2 * s(c2, c) - 1) * (m.ph[idx(c)] - m.thph[idx(c)]))) / lam, // E[(1−θ)φ] = Eφ − Eθφ
  }
}
```

### Choix de l'action : égalité commune, ε, Thompson, VOI
```typescript
// Ordre de tirage fixe : le départage est un uniforme COMMUN à tous les agents (voie LANE_TIE), l'ε a sa voie.
const pick = (vals, order, uTie) => {
  const top = Math.max(...order.map((a) => vals[a]!))
  const tied = order.filter((a) => top - vals[a]! <= TIE_EPS)
  return tied[Math.min(tied.length - 1, Math.floor(uTie * tied.length))]!
}
const base = pick(B, order, uTie)                                   // référence d'exploration (EXPLORE_DEF)
const explore = (a) => a !== base                                    // égalité de B : pas d'exploration
// ε : { const r = drawRng(seed, LANE_EPS, k); const uEps = r.next(), uAct = r.next(); a = uEps < EPS ? order[Math.floor(uAct * 2)] : base }
// Thompson : un tirage joint ; valueOf à ce tirage ; pick(...)
// VOI : Q[a] = B[a] + (H - 1) * KG[a]  ; pick(Q, order, uTie)
```

### Bonus VOI par repondération des tirages (marque « par tirages »)
```typescript
// poids par tirage : θ_c (après mise) ou 1−θ_c (après check) ; résultat « J1 suit avec c » : (1−θ_c)φ_c ; « J1 se couche » : Σ_c (1−θ_c)(1−φ_c)
const moments = (w) => ({ th, ph, thph, z })  // moyennes pondérées des tirages
const reveal = Σ_c q_c·F(moments(w_c)) − F(mix(...))       // KG(suit) ou KG(check)
const mise   = Σ_c P(call,c)·F(moments(w_call,c)) + P(fold)·F(moments(w_fold)) − F(...)
return clamp0(kg)                                            // |x| < 1e-12 → 0
```

### Regret par main (après la révélation seulement)
```typescript
const v = Object.fromEntries(legalA2(a1).map((a) => [a, valueOf(c2, a1, a, trueJ1.bet, trueJ1.call)]))
const regret = Math.max(...Object.values(v)) - v[played]!          // ≥ 0 exactement, 0 ssi action jouée = argmax
```

### Masque `strict`
```typescript
// d = indice (0-based) de la première main où l'agent voit c1 et pas l'apprenant ; null = aucune fuite
const firstUnseen = (agentShown: boolean[], learnerShown: boolean[]) => agentShown.findIndex((s, k) => s && !learnerShown[k])
// valeurs/action visibles pour k ≤ d ; gain visible pour k < d ; tout le reste masqué
```

### Python de référence (stdlib) : `kuhn_bayes/agents.py`
```python
from fractions import Fraction
from kuhn_bayes.decision import action_values            # plug-in = action_values(P1Strategy(moyennes), c2, a1)
from kuhn_bayes.posterior import exact_posterior         # composantes (paires Bêta, poids) -> moments en Fractions
# moments(components) -> (E[θ_c], E[φ_c], E[θ_c φ_c]) ; predictive(...) ; F(...) ; knowledge_gradient(...)
# (hypothèses de KG : Hand complètes : Hand(c2,"mise","suit",None,c) ; Hand(c2,"check","check",None,c) ;
#  Hand(c2,"check","mise","suit",c) ; Hand(c2,"check","mise","couche",None))
# regret(p1_vrai, c2, a1, action) = max(ev) - ev[action] sur action_values(p1_vrai, c2, a1), p1_vrai = Fraction(float)
```
Fixture `agents` : jeux de 30 mains (≈ 300 composantes) et « aucune main » × trois priors, plus 12 J1 pour le regret ; tolérance 1e-12 par nombre.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Bandit ε-glouton ou UCB sur des moyennes empiriques | Knowledge gradient en ligne : un pas d'anticipation, mise à l'échelle par l'horizon restant (Ryzhov, Powell, Frazier, *Operations Research* 60(1), 2012, 180-195) | 2012 | Définition retenue pour l'agent VOI ; l'article traite des récompenses gaussiennes, ici on l'adapte à des posteriors Bêta discrets : l'adaptation (F, D', résultats d'une action) est de ma façon, validée à Python exact, pas citée de l'article |
| Valeur d'action plug-in (équivalence de certitude) | Espérance prédictive (rapport d'espérances) | classique | Distinguées par D-14 ; presque confondues sur ce jeu |

**Deprecated/outdated :** néant dans la pile (aucune dépendance ajoutée).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | ε = 0,1 est un bon réglage d'affichage (les valeurs 0,05 et 0,2 n'ont pas été mesurées) | Decisions (AGENT_EPS) | Faible : valeur d'affichage ; D-12 laisse le choix |
| A2 | La copie `agents.a.bayes.rule` doit viser l'espérance prédictive B et non la moyenne M de D-18 | Pitfall 3, Q2 | Moyen : un texte faux sur ce que l'agent calcule viole l'exactitude |
| A3 | « Révéler J1 » lève le masquage des agents (la carte n'est plus secrète) | Fuite d'information | Moyen : si l'utilisateur veut garder le masquage, la comparaison reste partielle |
| A4 | 30 J1 et ≈ 100 s en arrière-plan sont acceptables pour l'utilisateur | Moyenne | Moyen : sinon réduire à 20 J1 ou 100 mains |
| A5 | Le surcoût de `--check` du builder `agents` est ≈ +4 s (dérivé de mes 8,0 s pour 4 jeux × 3 priors, KG compris ; `--check` actuel : 18,1 s) | Python | Faible : CI plus lente de quelques secondes |
| A6 | Les t quantiles : df 1-28 seront calculés par la CDF de Student via `betaCdf` (seules df 9, 19, 29, 99 ont été vérifiées) | Moyenne | Faible : le test du plan vérifie la fonction |
| A7 | Le chevauchement de flux `mulberry32` entre 30 J1 est négligeable (≈ 0,2 %, d'après 03-REVIEW IN-01, chiffre non recalculé) | Moyenne | Faible |
| A8 | Un changement d'horizon VOI se rejoue **incrémentalement** (trajectoire identique tant que l'argmax de Q ne change pas) | Decisions (AVG_BATCH, rejeu) | Moyen : un rejeu complet à des milliers de mains peut coûter une minute |
| A9 | L'article de Ryzhov-Powell-Frazier est la bonne référence de la famille « knowledge gradient en ligne » (existence et résumé vérifiés par recherche ; contenu détaillé non lu) | State of the Art | Faible : citation seulement |

## Open Questions (RESOLVED)

1. **Q1 — Le masquage `strict` suffit-il pour le produit ?** — RESOLVED (2026-12-28, choix de l'utilisateur) : amendement D-06 de 05-CONTEXT.md, agents visibles seulement après « Révéler J1 », pas de masquage par main.
   - Ce qu'on sait : strict est le seul masquage prouvable ; il cache 40-85 % des mains 1-50 (selon l'apprenant) après la première main non vue (`d` médiane 4-43).
   - Ce qui manque : la préférence de l'utilisateur entre « curves tronquées pendant la partie » et « agents visibles seulement après Révéler J1 ».
   - Recommandation : garder `strict` (D-06 le demande « le masquage nécessaire ») ; si l'écran paraît trop vide en test utilisateur, le plan change seulement les drapeaux `masked` du moteur (le UI-SPEC l'a prévu).
2. **Q2 — Quelle valeur le panneau de l'agent prédictif affiche-t-il ?** — RESOLVED : B, copie `agents.a.bayes.rule` reformulée (amendement de 05-CONTEXT.md, plan 05-02).
   - Ce qu'on sait : l'agent B = rapport d'espérances ; M (D-18, carte de l'apprenant) = moyenne de V ; P = valeur aux moyennes. Trois nombres différents.
   - Ce qui manque : le UI-SPEC (`agents.a.bayes.rule`, « valeur moyenne … sur tout le posterior ») décrit M.
   - Recommandation : afficher B et reformuler la copie (« espérance prédictive : probabilité d'abord que J1 ait chaque carte sachant son action, puis gain attendu ») ; amendement du UI-SPEC nécessaire (copie seulement).
3. **Q3 — Plafond de 200 mains pour la moyenne** — RESOLVED (2026-12-28, choix de l'utilisateur) : amendement D-09, 30 J1, 200 mains au plus, plafond affiché (plan 05-10). (écart avec D-09 « autant de mains que l'apprenant en a jouées »).
   - Recommandation : plafonner, dire le plafond (`agents.avg.capped`), ce que le UI-SPEC permet « seulement si le budget l'impose » ; le budget l'impose (linéaire, ≈ 17 ms × n2 par J1).
4. **Q4 — La visite du module 3 pendant une partie verrouillée.** — RESOLVED : lecture seule avec `tour.locked`, aucun effacement (plan 05-08).
   - Recommandation : étapes en lecture seule (aucun réglage), message `tour.*.locked` ; jamais d'effacement.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests Vitest | ✓ | v24.22.3 (mesuré) | — |
| `web/node_modules` (Vitest 5.1.2, Playwright 1.65.2, Svelte 5.60.2, TypeScript 6.0.3, Vite 8.4.1) | tests, build | ✓ (installé, aucune installation à faire) | épinglées dans `web/package.json` | — |
| Python 3 (stdlib) | `kuhn_bayes/agents.py`, fixtures, `--check` | ✓ | 3.x (`python3 -m scripts.export_fixtures --check` : « fixtures a jour », 18,1 s) | — |
| Navigateur Playwright (Chromium) | e2e | selon la machine (mémoire utilisateur : libs Chromium en espace utilisateur approuvées pour les e2e locaux) | — | e2e en CI |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

## Validation Architecture

> Demandée explicitement par l'orchestrateur bien que `workflow.nyquist_validation` soit `false` dans `.planning/config.json` ; section fournie à titre indicatif pour le planificateur.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (TS), `unittest` (Python), Playwright 1.65.2 (e2e) |
| Config file | `web/vite.config.ts` ; `web/playwright.config.ts` (existants) |
| Quick run command | `npm --prefix web run test -- agents` ; `python3 -m unittest tests.test_agents -v` |
| Full suite command | `npm --prefix web run check && npm --prefix web run test && python3 -m unittest -v && python3 -m scripts.export_fixtures --check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LIVE-07 | P, B, F, KG (niveau exact) = Python à 1e-12 sur la fixture `agents` | golden | `npm --prefix web run test -- golden.agents` | ❌ Wave 0 |
| LIVE-07 | P ≡ B après mise et pour `check` ; B − P = −Σ(2s−1)Cov/Σ(1−θ̄) | unit | `npm --prefix web run test -- agents-values` | ❌ Wave 0 |
| LIVE-07 | Égalité au départ ((D, mise) : −1 = −1), départage commun, `TIE_EPS` | unit | idem | ❌ Wave 0 |
| LIVE-07 | ε : fréquence d'exploration ≈ ε/2 sur une graine fixe ; flux séparés (changer l'horizon ne change pas l'ε) | unit | `npm --prefix web run test -- agents-streams` | ❌ Wave 0 |
| LIVE-07 | Thompson : un seul tirage joint par main ; reproductible à graine égale | unit | idem | ❌ Wave 0 |
| LIVE-07 | VOI : KG ≥ 0, KG(couche) = 0, bascule à H − 1 = 80 sur (D, check) au départ ; niveau tirages ≈ niveau exact (0 inversion sur 60 contextes) | unit | `npm --prefix web run test -- agents-voi` | ❌ Wave 0 |
| LIVE-07 | Cinq agents, mêmes donnes, aucune attente de « Main suivante » (`agents.lag`) | e2e | `npm --prefix web run e2e -- agents.spec.ts` | ❌ Wave 0 |
| LIVE-08 | Panneau : valeurs par action + phrase ; phrase D-14 sur les deux cas concrets (graine 12 / 30 mains ; graine 2 / 200 mains) ; mots interdits absents | SSR + i18n | `npm --prefix web run test -- agents-panel i18n` | ❌ Wave 0 |
| LIVE-08 / D-06 | **Métamorphique** : deux mondes identiques pour l'apprenant (c1 d'une main non vue échangé, uA1/uA3 ajustés) → le DOM de `#agents` est égal octet pour octet ; **contrôle positif** : sans masque, les valeurs de l'agent après `d` diffèrent | SSR | `npm --prefix web run test -- agents-leak` | ❌ Wave 0 |
| LIVE-09 | Regret ≥ 0, cumul croissant, 0 pour la meilleure réponse jouée ; = oracle Python à 1e-12 (par main), 1e-9 (cumul) ; absent du DOM avant `live.revealed` | unit + golden + SSR | `npm --prefix web run test -- agents-regret golden.agents` | ❌ Wave 0 |
| LIVE-09 | Agrégat : moyenne, IC Student (df 29 → 2,045), centiles type 7 contre `statistics` Python | unit | `npm --prefix web run test -- agents-average` | ❌ Wave 0 |
| LIVE-09 | Moyenne : lots annulables, résultats partiels étiquetés, plafond 200 dit | unit + e2e | idem + `agents.spec.ts` | ❌ Wave 0 |
| WEB-09 | `answerOf` correct, distracteurs faux, n'importe ni la carte cachée ni la vraie CPD | unit + static | `npm --prefix web run test -- tour` | ❌ Wave 0 |
| WEB-09 | `localStorage` indisponible (lève) → visite ouverte à chaque venue ; clé booléenne seule | unit | idem | ❌ Wave 0 |
| WEB-09 | Visite sur partie verrouillée : rien n'est effacé ; clavier, 390 px, mouvement réduit | e2e | `npm --prefix web run e2e -- tour.spec.ts` | ❌ Wave 0 |
| Garde | `agents.`/`tour.` dans `MODULE_PREFIXES` ; garde de nombre par préfixe ; mots interdits étendus (liste blanche « oracle ») ; `live-static` étendu ; aucun `.nash` dans `agents*` | static | `npm --prefix web run test -- i18n live-static` | ✅ à étendre |

### Sampling Rate
- **Per task commit :** `npm --prefix web run test -- <fichier concerné>` (< 30 s).
- **Per wave merge :** suite Vitest complète + `python3 -m unittest -v`.
- **Phase gate :** suite complète + `--check` + `npm --prefix web run check` + e2e, avant `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `kuhn_bayes/agents.py` + `tests/test_agents.py` (moments, P, B, F, KG, regret en Fractions).
- [ ] Builder `agents` dans `scripts/export_fixtures.py` + `web/tests/fixtures/agents.json` (jeu de 30 mains et « aucune main » × 3 priors ; 12 J1 pour le regret).
- [ ] `web/tests/golden.agents.test.ts`, `agents-values|streams|voi|regret|average|leak|panel.test.ts`, `tour.test.ts`.
- [ ] Prise de test pour les scripts (option de `resetLivePlay` ou paramètre de `core/agents`), nécessaire au test métamorphique.
- [ ] Framework : aucune installation.

## Security Domain

`security_enforcement` : true, ASVS niveau 1 (`.planning/config.json`, lu cette session). Application statique sans serveur, sans compte, sans donnée envoyée.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | aucune authentification |
| V3 Session Management | no | aucune session |
| V4 Access Control | no | site public statique |
| V5 Input Validation | yes | réglages bornés par des pastilles (`HorizonPicker`, aucune lecture libre) ; graine par le champ existant (entier validé) ; clés de `localStorage` lues comme booléen seul |
| V6 Cryptography | no | aucun secret ; PRNG non cryptographiques (jeu), documenté |
| V7 Error Handling / V8 Data Protection | partly | pas de donnée personnelle ; `localStorage` ne garde qu'un booléen « visite vue » ; aucune télémétrie |
| V14 Configuration | yes | aucune dépendance ajoutée (`audit-lockfile.mjs` inchangé) |

### Known Threat Patterns for ce site statique

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Injection par du texte de visite ou d'agent | Tampering | textes i18n statiques ; rendu Svelte (échappement par défaut) ; jamais `{@html}` |
| `localStorage` corrompu ou rempli par un tiers | Tampering | lecture dans `try/catch`, validation stricte (`"1"` seul), valeur par défaut « non vue » |
| Fuite de la carte cachée via l'interface | Information disclosure | masque `strict` du moteur, regret après révélation, test métamorphique |
| Calcul long qui gèle le navigateur | Denial of service (local) | `runBatches`, annulation, plafonds (`AVG_MAX_HANDS`, `AVG_J1_COUNT`) |

## Project Constraints (from CLAUDE.md)

- **Exactitude d'abord** : chaque nombre affiché est juste et concorde avec la référence Python ; une approximation porte sa marque ; jamais d'animation fausse ou approximative sans le dire.
- Référence Python **sans dépendance tierce** (stdlib) ; `Fraction` pour l'exact ; `None` pour « aucune donnée » / « observation impossible » (jamais `nan`, jamais une valeur de remplacement) ; `ValueError` pour une entrée invalide ; hasard par `random.Random(seed)` explicite, jamais le module global.
- Web : Svelte 5 + Vite + TypeScript strict ; **aucun nouveau paquet npm** sans `web/scripts/audit-lockfile.mjs` et point de contrôle humain (aucun n'est nécessaire ici).
- Interface **bilingue FR/EN**, parité des clés, garde de nombre de clés ; noms du domaine Python en français (V, D, R ; mise, check, suit, couche).
- J1 **stationnaire** dans les trois modules.
- Conventions Python : docstring de module, `from __future__ import annotations`, types `Optional[...]`, dataclasses gelées, un seul sens de dépendance `estimate → model`, jamais d'état global ; scripts avec `main()` et `argparse`.
- Workflow GSD : toute modification de fichier passe par une commande GSD (`/gsd-execute-phase` pour le travail planifié) ; cette recherche n'a modifié aucun fichier suivi.
- Ne jamais lire de fichier `.env`.

## Sources

### Primary (HIGH confidence)
- Code du dépôt, lu et exécuté cette session : `web/src/core/posterior/{constants,posterior,actionValue,mixture,gibbs,session,stats,special}.ts`, `web/src/core/rng.ts`, `web/src/state/{batches,liveplay.svelte,live.svelte,scenario.svelte,estimation.svelte}.ts`, `web/tests/i18n.test.ts`, `web/package.json`, `kuhn_bayes/decision.py`, `kuhn_bayes/posterior.py`, `scripts/export_fixtures.py`, `.planning/config.json`.
- Mesures et dérivations (scratchpad, aucun fichier suivi touché) : `/tmp/claude-1000/s/865106507081/scratchpad/spike05/` (`lib.ts`, `agents.ts`, `light.ts`, `e1`-`e11.test.ts`, `out_*.txt`, `py/ref.py`, `py/truth.py`).
- Exécutions : `python3 -m scripts.export_fixtures --check` (18,1 s, « fixtures a jour ») ; Python exact (Fractions) sur `kuhn_bayes.decision.action_values`.

### Secondary (MEDIUM confidence)
- [Ryzhov, Powell, Frazier, « The Knowledge Gradient Algorithm for a General Class of Online Learning Problems », *Operations Research* 60(1), 2012](https://pubsonline.informs.org/doi/fpi/10.1287/opre.1110.0999) : existence et résumé vérifiés par recherche web ; texte intégral non lu.

### Tertiary (LOW confidence)
- Aucune.

## Metadata

**Confidence breakdown:**
- Standard stack : HIGH — aucune dépendance ; versions lues dans `web/package.json`.
- Définitions des agents et du regret : HIGH — formules fermées validées contre Python exact (≤ 1,5e-15 ; 480 valeurs de regret).
- Coûts : MEDIUM-HIGH — meilleures valeurs de plusieurs graines, machine 8 cœurs WSL2, Node v24.22.3 ; certaines mesures de moyenne tournaient en parallèle avec d'autres processus (indiqué).
- Réglages (ε, horizons, nombre de J1, plafond) : MEDIUM — choix de conception appuyés sur des mesures limitées (30-40 J1).
- Masquage : HIGH pour la nécessité du `strict` ; MEDIUM pour l'impact d'usage (quatre stratégies d'apprenant simulées, 30 graines).
- Visites : MEDIUM — API de stores lues, comportement e2e non essayé.

**Research date:** 2026-12-26
**Valid until:** 30 jours (pile stable ; les mesures dépendent de la machine)

## Decisions for the planner

Chaque ligne résout un point ouvert du 05-UI-SPEC (« Points ouverts pour la recherche »). `[ASSUMED]` = choix de conception à confirmer.

| Placeholder | Valeur recommandée | Preuve / remarque |
|-------------|--------------------|-------------------|
| `AGENT_EPS` | **0,1** (fixe, affiché « ε = 0,1 ») `[ASSUMED]` pour la valeur ; D-12 donne l'exemple | 7,9-8,1 coups d'exploration / 150 mains (attendu 7,5) ; regret ε 8,4-8,5 contre 2,3-2,5 pour le glouton (`out_h_spec0.txt`, `out_e7_spec0.txt`) |
| `VOI_HORIZONS` | **10, 50, 200**, défaut **50** (valeur médiane, UI-SPEC) | exploration 1,3 / 3,4 / 4,5 coups ; sur (D, check) au départ le VOI bascule de `mise` à `check` entre H = 50 et 200 (seuil H − 1 = 80) ; l'effet sur le gain est dans le bruit : ne rien promettre |
| `VOI_DEF` | **Knowledge gradient en ligne à horizon glissant constant** : `Q_a = B_a + (H−1)·KG_a`, `H` = mains restantes y compris la courante, constant à chaque main ; `V*` approchée par `F` (gain attendu par main du prédictif-glouton) ; KG calculé une fois par main pour tous les horizons ; niveau exact (reconstruction de 2 ou 5 posteriors) sous `VOI_EXACT_STATES = 60 000`, sinon repondération des tirages (marque « par tirages ») | coût exact 3-25 ms par contexte (≤ 60 000 états) mais 100-226 ms à 265 000-710 000 états ; tirages 0,4-0,7 ms ; reformuler `agents.a.voi.rule`, `agents.horizon.def`, `agents.why.voi.*` en gardant place et forme |
| `AGENT_BASE_GREEDY` | **prédictive** (B) | règle fondée ; référence d'exploration commune ; plug-in donne les mêmes actions à 0-1,4 % des contextes près |
| `EXPLORE_DEF` | coup d'exploration = **action jouée ≠ argmax B** ; égalité de B : pas d'exploration ; plug-in et prédictif : « — » (règles gloutonnes) | définition unique pour ε, Thompson, VOI |
| `AGENT_MASK_POLICY` | **`strict`** : `d_a` = première main où l'agent voit c1 et pas l'apprenant ; valeurs/action visibles jusqu'à `d_a` incluse, gain jusqu'à `d_a − 1`, tout masqué ensuite ; levé par « Révéler J1 » `[ASSUMED A3]` | aucune règle plus fine prouvable ; coût mesuré 40-85 % des mains 1-50 masquées ; **à signaler à l'utilisateur (Q1)** ; test métamorphique avec contrôle positif |
| `REGRET_DEF` | `r_a(k) = max_{a'} valueOf(vrai J1; c2, a1, a') − valueOf(vrai J1; c2, a1, action)`, cumul ; ≥ 0, croissant, 0 pour la meilleure réponse ; **calculé seulement après `live.revealed`** depuis l'historique ; base « meilleure réponse au vrai J1 (oracle) » | TS = Python exact : 2,2e-16 sur 480 valeurs, 0 regret négatif ; tolérances 1e-12 par main, 1e-9 sur le cumul |
| `AVG_J1_COUNT` | **30** | demi-IC du gain ≈ ±6-8 ; coût ≈ 17 ms × n2' par J1 |
| `AVG_MAX_HANDS` | **200** (dit : `agents.avg.capped`) ; écart avec D-09 : voir Q3 | 30 J1 × 200 mains ≈ 100 s ; linéaire en n2 |
| `AVG_BATCH` | `runBatches` avec `BATCH_BUDGET_MS = 25`, **une étape = une main d'un J1 pour les cinq agents** (≈ 15-20 ms), ordre J1 par J1, agrégat recalculé après chaque J1 ; moteur léger Gibbs 4×300 burn 100 ; changement d'horizon du VOI : rejeu **incrémental** (même trajectoire tant que l'argmax de Q ne change pas) `[ASSUMED A8]` | `batches.ts` : au moins une étape par lot ; KG indépendant de H |
| `AVG_PERCENTILES` | **5 et 95**, interpolation linéaire (type 7) | verrouillé par D-10 |
| `AVG_CI_METHOD` | **Student** sur la moyenne des N valeurs par J1 : `m ± t_{N−1;0,975}·s/√N` ; t-CDF par `betaCdf` + bissection ; étiqueté « par tirages » | t vérifiés : df 29 → 2,045 ; 19 → 2,093 ; 9 → 2,262 ; 99 → 1,984 |
| `AGENT_STREAMS` | `drawRng(seed, lane, k)` par main : **16** départage commun, **17** ε (`uEps`, `uAct`), **18** Thompson, **19-23** réservées ; moyenne : `seed_j = deriveSeed(seed, TAG_MOYENNE ^ j)` puis fonctions existantes ; voies 0-8 déjà prises (Gibbs 0-3, valeurs 4-7, exact 8) ; `GIBBS_TAG` hors `STREAM_TAGS` | `actionValue.ts:51` `const EXACT_LANE = 8`, `:53` `const GIBBS_LANE0 = 4` ; `rng.ts:46-52` `STREAM_TAGS` |
| `HAND_AXIS_STEPS` | **inchangée** : `[25, 50, 100, 200, 500] as const` puis 1-2-5 ; la moyenne (≤ 200 mains) tient dans les quatre premiers paliers | `constants.ts:64` |
| `CREDIBLE_LEVEL` | **0,95** (existant) | `constants.ts:87` `export const CREDIBLE_LEVEL = 0.95` |
| Égalité | `TIE_EPS = 1e-12`, départage par uniforme commun ; phrase `agents.why.tie` | égalité exacte réelle : (D, mise) avec `spec` et zéro main |
| Prise de test | ajouter une option de scripts à `resetLivePlay` (ou paramètre de `core/agents`) | `resetLivePlay(options: { schedule?: Scheduler } = {})` ne l'a pas |
| i18n | `MODULE_PREFIXES` += `'agents.'`, `'tour.'` (`i18n.test.ts:53`) ; garde de nombre par préfixe (`:311` `expect(LIVE_KEYS.length).toBe(153)` pour `live.`) ; `forbiddenIn` étendu à `agents.`/`tour.` avec liste blanche pour « meilleure réponse au vrai J1 (oracle) » | D-13 de la phase 4 |
| Python | `kuhn_bayes/agents.py` + `tests/test_agents.py` + builder `agents` (≈ +4 s sur `--check`, 18,1 s aujourd'hui) | stdlib seule |

**Contradictions ou tensions avec les décisions verrouillées (à arbitrer, rien n'a été changé en silence) :**
1. **D-14 / UI-SPEC** : plug-in et prédictif sont bien distincts et nommés, mais leurs actions coïncident presque toujours ; ne pas promettre un contraste fréquent. Pas de conflit avec D-14.
2. **UI-SPEC `agents.a.bayes.rule`** décrit M (D-18) et non B ; **amendement de copie nécessaire** (Q2). D-14 et D-18 sont respectées en affichant B.
3. **D-09 contre `AVG_MAX_HANDS`** : D-09 veut « autant de mains que l'apprenant en a jouées » ; le plafond de 200 mains déroge (le UI-SPEC l'autorise « seulement si le budget l'impose », étiqueté) (Q3).
4. **D-06 / `strict`** : conforme, mais masque la majorité de la comparaison avant la révélation (Q1).
5. **D-02 « pas de nombre maximal »** : le coût par main d'un agent est borné (Gibbs ≈ 25-100 ms) ; seul le rejeu complet d'un changement d'horizon à des milliers de mains est un risque (A8).
