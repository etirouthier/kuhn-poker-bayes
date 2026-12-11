# Phase 3 : Module 2, estimation et match - Research

**Researched:** 2026-12-11
**Domain:** estimation hors ligne (naïf, EM à cartes cachées) sur des historiques simulés, meilleure réponse exacte à une CPD estimée, match à nombres aléatoires communs, intervalles de confiance, répétitions ; moteur TypeScript pur validé contre la référence Python, Svelte 5, aucun nouveau paquet
**Confidence:** HIGH sur les chiffres (tous mesurés cette session avec le vrai moteur sous vitest, fichier temporaire supprimé ensuite) ; MEDIUM sur les choix de conception marqués `[ASSUMED]`

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**J1 et J2 de l'historique**
- **D-01 :** Le profil de J1 par défaut du module 2 est **bluffeur** (`PRESETS.bluffeur` : θ_V = 1/2). Nash reste proposé, étiqueté « rien à exploiter ». Les autres profils et le mode libre restent disponibles.
- **D-02 :** La stratégie de J2 qui produit l'historique se règle par curseurs au pas de 1/12, avec Nash (`NASH_P2_CURSORS`) par défaut, comme dans le point de vue extérieur de la phase 2. Un réglage extrême laisse un φ sans donnée ; le compte de mains informatives par paramètre l'affiche alors à 0.
- **D-03 :** Le module 2 a **son propre état** : vrai J1, J2 de l'historique, nombre de donnes, graine. Il ne partage pas le store du calculateur et du module 1 (`scenario.svelte.ts`), qui reste sur Nash par défaut.

**Estimation (naïf et EM)**
- **D-04 :** L'EM est un **maximum de vraisemblance seul** (a = b = 0), sans prior Bêta dans l'UI : le module 2 n'est pas bayésien. Le prior arrive au module 3.
- **D-05 :** Le départ de l'EM est fixé à 1/2 pour tous les paramètres. L'EM s'arrête quand le gain de log-vraisemblance est inférieur à 1e-9, ou au plus tard après 200 itérations, comme dans `em()` de la référence Python. La courbe de log-vraisemblance marque l'itération d'arrêt, ou « non convergé ».
- **D-06 :** Un paramètre sans aucune main informative s'affiche « aucune donnée » pour le naïf comme pour l'EM, jamais comme un nombre (règle D-15 : `None`, pas de substitution). La meilleure réponse utilise alors la valeur de départ de l'EM (1/2), étiquetée « valeur de départ, non estimée ». Les décisions de J2 qui en dépendent sont signalées.
- **D-07 :** Deux stratégies préparées vont au match : la meilleure réponse à l'estimation EM et la meilleure réponse à l'estimation naïve. Le match compare quatre lignes : préparé EM, préparé naïf, Nash et oracle (meilleure réponse à la vraie CPD). On voit ainsi ce que rapporte une bonne estimation.
- **D-08 :** Les égalités de la meilleure réponse s'affichent « indifférent » ; J2 tire alors au hasard entre les actions égales (EST-07). C'est le même composant de décision que le calculateur (`bestResponse`).

**Match**
- **D-09 :** Le match se joue sur des **donnes neuves**, tirées de la graine. Ce sont les mêmes pour toutes les stratégies de J2 : mêmes cartes, mêmes tirages de J1 (nombres aléatoires communs). L'écart entre stratégies vient alors de leurs seules décisions. On ne rejoue pas l'historique d'estimation.
- **D-10 :** Le match est une **simulation automatique, parcourable** : courbe du gain cumulé par stratégie ; on peut ouvrir une donne pour voir ce que chaque stratégie a fait. L'apprenant ne joue pas lui-même (partie humaine : phase 4).
- **D-11 :** La taille du match se règle de 100 à 10 000 donnes, 1 000 par défaut. Chaque stratégie a :
  - sa ligne d'**espérance exacte** (fraction, valeur de la stratégie de J2 contre la vraie CPD de J1) ;
  - sa moyenne observée avec un IC à 95 % ;
  - un IC à 95 % de l'**écart à Nash**, apparié sur les mêmes donnes.

**Placement, graine et répétitions**
- **D-12 :** Le module 2 occupe **deux sections** de la page unique, après `#inference`, chacune avec un lien dans la navigation : `#estimation` (historique, naïf/EM, étape E, répétitions) et `#match` (meilleure réponse et match). Le match dépend de l'état de l'estimation, partagé par un store propre au module 2. — **Reversibility:** costly — les deux ancres font partie des liens publics partagés ; les fusionner plus tard casserait des liens et demanderait de réorganiser le store.
- **D-13 :** La graine est un champ visible et modifiable dans le module, avec un bouton « nouveau tirage » (WEB-05). La même graine rejoue le même historique, le même match et les mêmes répétitions. Des flux aléatoires séparés (historique, match, répétitions) font que changer la taille du match ou le nombre de répétitions ne modifie pas l'historique. Pas d'état dans l'URL pour cette phase.
- **D-14 :** Les répétitions (100 à 500) s'affichent en **nuage de points par taille d'historique**. Pour un paramètre choisi (θ_V par défaut), on montre les estimations naïves et EM de chaque répétition à trois tailles (par exemple 100, 1 000 et 10 000 donnes). Une ligne marque la vraie valeur, avec moyenne et écart-type par nuage. Le nuage du naïf se resserre autour d'une valeur fausse, celui de l'EM autour de la vraie.

### Claude's Discretion

- Les trois tailles d'historique exactes des répétitions, et le nombre de répétitions par défaut dans [100, 500]. Le coût doit être mesuré avant de décider d'un Web Worker (signal de recherche de la feuille de route).
- La forme de l'IC (normal sur la moyenne des gains par donne, ou autre méthode correcte), à condition qu'elle soit nommée dans l'UI.
- La présentation de l'étape E (EST-05) : une main cachée découpée en complétions pondérées, avec des poids qui somment à 1 ; ce sont des floats, présentés comme tels.
- La mise en page à 390 px des deux sections et du nuage de points.
- Le rendu de l'historique parcourable (EST-02) : pagination ou défilement, filtre « cartes cachées ».

### Deferred Ideas (OUT OF SCOPE)

- Graine dans l'URL (#estimation?seed=…) pour partager une session exacte. Non retenu pour cette phase ; à reprendre avec un état d'URL général.
- Point de départ de l'EM réglable (convergence depuis plusieurs départs).
- Prior Bêta (MAP) dans le module 2 : il relève du module 3.
- L'apprenant qui joue J2 à la main dans le match : partie humaine de la phase 4.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| EST-01 | Profil de J1, nombre de donnes, stratégie de J2 de l'historique | § Q6 identifiabilité (ce que chaque réglage de J2 laisse sans donnée), § Q7 extraction de `ProfilePicker`, § Q5 flux séparés |
| EST-02 | Parcourir l'historique, cartes cachées comprises | § Architecture (historique = `Hand[]` + vérité cachée à part), § Pitfall `$state` profond |
| EST-03 | Naïf, EM, vraie CPD, mains informatives | § Q1 (fixtures et tolérances), § Q6 (définition des deux comptes), § Code : EM par motifs |
| EST-04 | Courbe de log-vraisemblance, critère d'arrêt | § Q1 (itération d'arrêt exacte, garde « arête de couteau »), § Pitfall « non convergé » fréquent |
| EST-05 | Étape E : main cachée en complétions pondérées | § Q1 (forme fermée testée contre `posteriorC1` et `estep.json`), § Architecture |
| EST-06 | Répéter 100 à 500 fois | § Q3 (coût mesuré, découpage en lots, pas de Worker), § Q5 (flux séquentiel) |
| EST-07 | Meilleure réponse à la CPD estimée, « indifférent » | § Q2 (dyadique exact, valeur de départ, règle des coins, repli), § Q2 Python à ajouter |
| EST-08 | Match sur les mêmes donnes, espérances exactes, IC | § Q2 (valeur exacte de chaque stratégie), § Q4 (IC et couverture), § Q5 (nombres aléatoires communs) |
| WEB-05 | Graine visible et rejouable | § Q5 (dérivation de trois graines), § Security (validation du champ) |
</phase_requirements>

## Summary

La phase n'exige aucune recherche d'algorithme : tout se ramène à du comptage sur **au plus 24 motifs d'observation** (3 cartes de J2 × 5 chemins × carte de J1 révélée ou cachée). Un historique, quelle que soit sa taille, se résume à 24 effectifs. L'EM sur ces effectifs coûte ~0,1 ms par exécution complète (200 itérations), contre 0,22 ms *par main et par appel* pour `posteriorC1` (réseau flottant de la phase 1) : l'EM de la référence Python, porté tel quel par main avec `posteriorC1`, prendrait ~440 s à 10 000 mains. Le port par motifs, écrit cette session, reproduit les fixtures Python existantes à **3,3e-16** sur les paramètres et **2e-13** sur la log-vraisemblance, et retrouve exactement les itérations d'arrêt de Python (45, 150, 46) `[VERIFIED: vitest, prototype jeté]`.

Le coût des répétitions est dominé par la simulation des mains (93 %), pas par l'EM : 500 répétitions × (100 + 1 000 + 10 000) mains = 2,6 à 2,8 s sous Node/V8 avec `sampleHand` inchangé (2,4 M mains/s). C'est sous le budget de 5 s de l'UI-SPEC sur ordinateur : **pas de Web Worker**, calcul sur le fil principal découpé en lots de ~25 ms, avec un contrat d'interface identique si un levier (taille max à 3 000, ~3× plus rapide) devient nécessaire sur téléphone. La meilleure réponse à une estimation flottante est **saine et pratique** : un double est un rationnel dyadique exact ; six situations coûtent 2,4 ms en `Rational` BigInt, avec des marges de 150 bits de dénominateur. Un test des égalités sur flottants proches n'a donc jamais lieu : la décision est une fonction exacte du double reçu.

Trois constats changent le plan par rapport à l'UI-SPEC et sont à porter à l'attention de l'utilisateur (voir Open Questions) : (1) avec le profil par défaut **bluffeur**, les stratégies préparées par le naïf et par l'EM **coïncident avec l'oracle** dans presque tous les tirages dès 1 000 donnes (0 cas sur 30 où le naïf fait moins bien que l'EM) : le match montre « préparé » ≫ Nash (+1/9 exact) mais **ne sépare pas le naïf de l'EM** ; ils se séparent avec « trop prudent » (naïf < EM dans 30 cas sur 30) et partiellement avec « collant » ; (2) l'EM atteint le plafond de 200 itérations (« non convergé ») dans **60 % des répétitions à 10 000 donnes** (tol 1e-9), cas normal à présenter sans alarme ; (3) le φ du naïf ne prend que les valeurs 1 ou « aucune donnée » (une carte n'est révélée que si J1 suit), donc son nuage de répétitions est dégénéré par construction.

**Primary recommendation :** noyau pur par motifs (`core/learn/`) dont l'E-step est une forme fermée testée contre `posteriorC1` et `estep.json` ; meilleure réponse via `Rational` dyadique et `actionValues`/`bestResponse` existants ; match par « scripts de donne » à consommation fixe de 5 tirages ; trois flux `mulberry32` dérivés de la graine ; répétitions en lots sur le fil principal ; la référence Python gagne trois ajouts (comptes informatifs et poids EM, stratégie préparée, scripts de match et IC) **avant** les fixtures et le code web.

## Architectural Responsibility Map

Application 100 % statique : il n'y a pas de serveur ni de base. Les « niveaux » utiles sont ceux du build et du navigateur.

| Capacité | Niveau principal | Niveau secondaire | Justification |
|----------|------------------|-------------------|---------------|
| Simulation de l'historique, naïf, EM, étape E, meilleure réponse, match, IC, répétitions | Navigateur (`web/src/core/`, TS pur) | — | Le moteur est pur (`purity.test.ts`) ; l'interface ne calcule rien |
| Découpage en lots, annulation, mémoïsation, graine active | Navigateur (`web/src/state/`) | — | Horloge et `setTimeout` interdits dans le cœur ; l'état vit côté `state/` |
| Graine « nouveau tirage » (`crypto.getRandomValues`) | Navigateur (gestionnaire de clic de l'UI) | — | Jamais dans `core/` (pureté) |
| Fixtures de référence (comptes, EM, meilleure réponse, scripts de match) | Build / CI (Python stdlib) | Navigateur (tests vitest) | Référence = oracle ; `export_fixtures.py --check` fait échouer une fixture périmée |
| Hébergement | CDN / statique (GitHub Pages) | — | Aucun en-tête COOP/COEP : pas de `SharedArrayBuffer` (PITFALLS 16) |

## Standard Stack

### Core

Aucun nouveau paquet. L'ensemble de neuf devDependencies est verrouillé (`web/package.json` ; `web/scripts/audit-lockfile.mjs`).

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| svelte | 5.60.2 | UI, stores `.svelte.ts` | déjà utilisé `[VERIFIED: web/package.json]` |
| vite | 8.4.1 | build, workers natifs (non utilisés) | idem |
| vitest | 5.1.2 | tests du moteur et des composants (SSR via `svelte/server`) | idem |
| typescript | 6.0.3 | moteur strict | idem |
| Python | 3.11.2, stdlib seule | référence, fixtures | D-19 `[VERIFIED: python3 --version]` |
| Node | 24.22.3 | outils, vitest | `engines >=22.12.0` `[VERIFIED: node --version]` |

### Supporting (natifs du navigateur et du moteur, sans paquet)

| Besoin | Outil |
|--------|-------|
| Double → rationnel exact | `DataView` + `BigInt` (nouveau petit utilitaire, voir Code) |
| Aléa | `mulberry32` existant (`web/src/core/rng.ts`) + dérivation par `fmix32` (nouveau, 6 lignes) |
| Graine « nouveau tirage » | `crypto.getRandomValues` dans le gestionnaire de clic |
| Format des nombres | `Intl.NumberFormat` déjà encapsulé par `format.ts` ; `formatFloat`/`formatSci` à ajouter |
| Barre de progression | `<progress>` natif |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Lots sur le fil principal | Web Worker (Vite : `new Worker(new URL('./w.ts', import.meta.url), { type: 'module' })`, `[CITED: vite.dev/guide/features#web-workers]`) | Inutile à 2,7 s ; ajoute un point d'entrée, un environnement de test non Node, l'e2e CI seulement ; garder en réserve si un téléphone dépasse la tolérance |
| `sampleHand` pour les répétitions | Échantillonneur maigre (compteurs directs, ~3-4× plus rapide) | Deuxième définition du jeu = dérive ; n'envisager que si la mesure sur téléphone l'impose |
| Normale (1,96) | t de Student (1,984 à N = 100) | +1,2 % de largeur, ne corrige pas l'asymétrie discrète ; la normale est ce que l'UI-SPEC nomme |

**Installation :** aucune. `[VERIFIED: aucun import hors des neuf paquets approuvés ; D-19 et CLAUDE.md interdisent un nouveau paquet sans `audit-lockfile.mjs` et point de contrôle humain]`

## Package Legitimacy Audit

Aucun paquet externe n'est installé par cette phase : le seam `package-legitimacy` n'a pas été exécuté (rien à vérifier).

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (aucun) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 curseurs J1 / J2 / n / graine (UI) ──► store estimation.svelte.ts (état propre, D-03)
                                              │ clé de situation = graine|J1|J2|n
                                              ▼
 deriveSeed(graine,'history') ─► mulberry32 ─► sampleHand × n ──► Hand[] (c1 null si cachée)  + vérité cachée à part
                                              │
                                              ▼
                                  PatternCounts (≤ 24 motifs)  ◄── naive / informative counts
                                              │
                    ┌─────────────────────────┼─────────────────────────┐
                    ▼                         ▼                         ▼
              naive(θ,φ | null)     EM par motifs (≤200 it, tol 1e-9)   E-step d'une main (forme fermée)
                    │                trace[k] = {θ,φ,loglik}                 │ poids, vraisemblances
                    │                         │                              ▼
                    │                         ▼                       EStepPanel (itération du lecteur)
                    ▼                   EmCurve + PlayerControls('em')
        no-data → 1/2 (départ, †)               │
                    └──────────┬────────────────┘
                               ▼
               floatToRational (dyadique exact) ► kuhnNetwork(RationalField) ► actionValues ► bestResponse
                               │  6 situations ; égalité exacte ⇒ p = 1/2 ; impossible ⇒ repli Nash (à confirmer)
                               ▼
                P2Cpd<Rational> préparée (valeurs 0, 1/2, 1) ──► gameValue vs vraie CPD de J1 = espérance exacte
                               │
 deriveSeed(graine,'match') ─► scripts de donne (5 tirages fixes / donne) ─► 4 stratégies jouent le même script
                               ▼                                                    │
                  gains entiers −2..2 par donne ──► moyenne, IC normal, écart apparié à Nash ──► MatchTable, GainCurve, DealBrowser
 deriveSeed(graine,'reps') ─► flux séquentiel ─► 500 × (100,1000,10000) en lots de ~25 ms ──► RepetitionPlot (null = sans donnée)
```

### Recommended Project Structure

```
web/src/core/
├── rng.ts                  # + fmix32, deriveSeed, STREAM_TAGS, DEFAULT_SEED, SEED_MAX
├── num/rational.ts         # + Rational.fromFloat (dyadique exact) ou num/dyadic.ts
├── learn/                  # NOUVEAU (patron de SUMMARY.md « learn/ »)
│   ├── patterns.ts         # indexation des 24 motifs, PatternCounts, countsOf(hands)
│   ├── estimate.ts         # naive, informative counts, em (trace, arrêt), eStepDetail
│   └── history.ts          # simulateHistory(net, rng, n) -> { hands, truth } (réutilise sampleHand/resolve)
├── match/                  # NOUVEAU
│   ├── prepared.ts         # preparedStrategy(estimate, fallback) : P2Cpd<Rational> + méta par situation
│   ├── script.ts           # drawScripts(net, rng, n), playScript(...)
│   └── stats.ts            # normalCi, pairedCi, cumulative
├── learn/repetitions.ts    # une répétition = pure fonction (rng) ; la boucle en lots est dans state/
web/src/state/estimation.svelte.ts, match.svelte.ts   # (UI-SPEC) + runner en lots injectable
scripts: kuhn_bayes/{estimate.py, decision.py} (+ match.py) ; scripts/export_fixtures.py (+3 builders)
```

### Pattern 1 : l'historique est un tableau de 24 effectifs

**What:** indexer `(c2, chemin, c1|caché)`. Chemins : `0 mise-suit`, `1 mise-couche`, `2 check-check`, `3 check-mise-suit`, `4 check-mise-couche` ; la carte de J1 n'est cachée que pour les chemins 1 et 4. Naïf, EM et log-vraisemblance se calculent sur les effectifs ; seul le navigateur de l'historique garde les mains.
**When to use:** toute estimation, y compris l'EM de l'écran principal (même code que les répétitions).
**Mesuré :** EM complet sur effectifs ≈ 0,1 ms ; naïf + EM sur 1 500 historiques ≈ 0,2 s au total.

### Pattern 2 : une stratégie préparée est une `P2Cpd<Rational>` à valeurs {0, 1/2, 1}

`call[c2]` = P(suit | mise), `bet[c2]` = P(mise | check) (`P2Cpd`, `web/src/core/kuhn/network.ts:24`). Une égalité exacte devient 1/2 ; le « tirage au hasard entre actions égales » n'est alors qu'un tirage `u < p` comme les autres. La valeur exacte contre la vraie CPD est `gameValue(RationalField, kuhnNetwork(RationalField, vraiP1, préparée))` (`payoff.ts:47`).

### Pattern 3 : un script de donne à consommation fixe

Chaque donne consomme **exactement 5 uniformes** dans le flux du match : `deal(net, rng)` (2 tirages, C1 puis C2|C1, indépendants des stratégies), `uA1`, `uTie`, `uA3`. Les quatre stratégies jouent le même script ; `uA3` n'est lue que si J1 doit répondre, mais elle est **toujours tirée**. Préfixe-stable : le match de 100 donnes est le début de celui de 1 000.

### Anti-Patterns to Avoid

- **EM via `posteriorC1`** (réseau complet par appel) : 0,22 ms l'appel `[VERIFIED: mesure]`. Utiliser la forme fermée ; garder `posteriorC1` comme **oracle de test**.
- **Un seul flux pour tout** : changer la taille du match modifierait l'historique (D-13).
- **`respondA3` conditionnel dans le flux du match** : désaligne les donnes suivantes dès que deux J2 divergent (casse les nombres aléatoires communs).
- **`$state` profond sur 10 000 mains** : le proxy profond de Svelte ralentit et copie ; utiliser des tableaux immuables ordinaires (ou `$state.raw`, présent dans `svelte@5.60.2` `[VERIFIED: node_modules/svelte/types/index.d.ts:3684]`).
- **Compter sur `$derived` hors réaction** : testé, un `$derived` lu hors effet **se recalcule à chaque lecture** (3 lectures = 3 calculs sous vitest `[VERIFIED: test temporaire]`). Pour les gros résultats (historique, EM, match), mémoïser par clé de situation dans le store (patron `veSituationKey()` de `inference.svelte.ts`), pas par `$derived` seul.
- **Un flottant dans un `Frac`, une fraction pour un flottant** : règle de l'UI-SPEC (`Flt` / `Frac`).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Distribution a posteriori d'une main cachée | une 2ᵉ formule non testée | forme fermée **testée** contre `posteriorC1` et `estep.json` | une seule définition du jeu (WEB-04) |
| Égalité de la meilleure réponse | comparaison de flottants avec tolérance | `Rational` dyadique + `bestResponse` existant | D-13 de la phase 1 : « exact only » |
| Valeur d'une stratégie de J2 | simulation seule | `gameValue` exact (+ Python `game_value`) | la ligne d'espérance exacte est un objectif de l'exigence EST-08 |
| Tirage d'une main | un échantillonneur parallèle | `sampleHand`, `deal`, `resolve` | testé à 100 000 mains contre l'énumération (`sample.test.ts`) |
| Lecteur de la courbe EM | un nouveau lecteur | `createPlayer(() => K + 1)` + `PlayerControls` préfixe `em` | phase 2 |
| Formatage des nombres | `toFixed` dans les composants | `format.ts` (+ `formatFloat`, `formatSci`) via `Flt` | WEB-07 |
| Tri des quantiles, etc. | — | non utilisé ici : moyenne, écart-type et normale suffisent | PITFALLS 20 |
| Graphiques | une bibliothèque | SVG fait main (UI-SPEC) | ensemble de paquets verrouillé |

**Key insight:** tout ce qui est ici « un peu de statistique » est trois lignes, mais le piège est l'**exactitude de la frontière** (flottant → rationnel, null → départ, tie → 1/2) ; elle se teste par fixtures, pas par relecture.

## Q1 : EM et naïf web contre la référence Python

### Ce que la phase 1 exporte déjà (lu cette session)

- `datasets.json` : trois historiques **listés main par main** (`{"c1": h.c1, "c2": h.c2, "a1": h.a1, "a2": h.a2, "a3": h.a3}`, `scripts/export_fixtures.py:601`), de 200, 200 et 50 donnes, tous avec J2 = Nash. `c1` est `null` quand la carte est cachée.
- `estimators.json` : pour chacun, `naive` (null = pas de donnée), `em_ml` et `em_map`, EM à **nombre d'itérations fixe** (`EM_ITERATIONS = 50`, `tol=0`), trace complète `{"k", "loglik", "log_posterior", "theta", "phi"}`.
- `estep.json` : posterior de C1 pour les six mains cachées sous quatre jeux de paramètres, dont « bord » (observation impossible → `null`). Comparé à **1e-12 absolu** (`web/tests/golden.estep.test.ts:54` : `toBeLessThanOrEqual(1e-12)`).
- **Trou à combler :** aucun test TS ne lit `datasets.json` ni `estimators.json` `[VERIFIED: grep de web/tests : seul fixtures.schema.test.ts les mentionne]`. L'EM web n'existe pas encore : le premier travail de la phase est un `golden.estimators.test.ts`.

### Plan de fixtures recommandé

Étendre la **référence d'abord** (PITFALLS 7), puis exporter. Nouveaux fichiers (à ajouter à `BUILDERS` et à `EXPECTED_FILES` de `fixtures.schema.test.ts:8`) ; ne **jamais** nommer une clé `timestamp`, `date`, `commit` ni `python` (`FORBIDDEN_KEYS`, même fichier ligne 6), et toute chaîne en forme de fraction doit être réduite (`Fraction` l'assure).

| Fichier | Contenu | Python à ajouter |
|---------|---------|------------------|
| `em_stop.json` | pour chaque historique de `datasets.json` + 1 historique « J2 ne mise jamais après un check » : `em(hands, iterations=200, tol=1e-9)` → `stop_k`, `converged`, paramètres finaux, trace ; un cas à plafond atteint (`iterations=20`, `tol=1e-9` → `converged=false`) ; comptes informatifs du naïf ; poids EM au point final | `informative_counts(hands)` ; `expected_counts(hands, theta, phi) -> Counts` (extraction **sans changement de comportement** de la boucle E de `em`, ligne 217-220) |
| `best_response.json` | une liste d'estimations (naïf et EM des historiques ci-dessus, cas aux bords, cas à situation impossible) : pour chacune, par situation, `actions`, `tie`, `margin` (chaîne dyadique exacte), `impossible`, `depends_on_start`, la stratégie préparée (6 valeurs), et sa valeur exacte contre plusieurs vraies CPD | `decision.prepared_strategy(...)` (voir Q2) |
| `match.json` | ~200 scripts de donne **listés** (`c1`, `c2`, `uA1`, `uTie`, `uA3` en flottants), gain de chacune des quatre stratégies par donne, moyennes, écarts-types, IC normaux, écarts appariés | `kuhn_bayes/match.py` : `play_script`, `normal_ci` |

### Pourquoi les deux PRNG ne posent pas de problème

Aucune fixture ne dépend du générateur : l'EM se compare sur des **mains listées**, le match sur des **uniformes listés**. Les quantités réellement stochastiques (historique tiré, répétitions) se testent **statistiquement** (fréquences contre l'énumération exacte, 4 σ, comme `sample.test.ts:11-48`), jamais bit à bit.

### Tolérances recommandées (mesurées avec le prototype)

| Grandeur | Comparaison | Mesuré |
|----------|-------------|--------|
| naïf θ, φ (nombre ou `null`) | **égalité exacte** (`toBe`) | ratio de deux entiers représentables : identique |
| comptes informatifs | égalité exacte (entiers) | — |
| paramètres EM, par itération | ≤ **1e-12** absolu | écart max **3,3e-16** (trois jeux, 50 itérations) |
| log-vraisemblance, par itération | ≤ **1e-10** absolu (n ≤ 200) | écart max **2,0e-13** |
| itération d'arrêt `stop_k`, `converged` | **égalité exacte** | 45, 150, 46 identiques à Python |
| poids de l'étape E, vraisemblances | ≤ 1e-12 | (E-step : mêmes opérations) |
| poids totaux EM | ≤ 1e-12 | — |
| décisions, marges, valeurs de stratégie | **chaînes exactes** | exact par construction |
| gains par donne | entiers exacts | — |
| moyenne, écart-type, IC | ≤ 1e-12 | — |

**Garde « arête de couteau » (obligatoire dans l'exporteur)** : l'itération d'arrêt n'est exacte entre deux implémentations que si le gain n'est pas collé à `tol`. Avant d'écrire, `export_fixtures.py` doit refuser une fixture où `|gain_stop − tol| < 1e-3·tol` ou `gain_(stop−1) < tol·(1 + 1e-3)`. Marges mesurées : 1,085e-9 puis 9,81e-10 pour le cas à 150 itérations (écart de 2 % de `tol`, bruit 1e-12) : passe. C'est le même principe que les invariants déjà vérifiés avant écriture dans `export_fixtures.py`.

### Vérification de l'agrégation par motifs

Garder dans les **tests** un EM par main (port ligne à ligne de `em`/`observed_loglik`, lent, jamais dans `src/`) et le comparer à l'EM par motifs sur des historiques aléatoires, à nombre d'itérations fixe (`tol = 0`), tolérance 1e-12. Ne pas comparer l'itération d'arrêt à n = 10 000 : le bruit de somme de la log-vraisemblance (~1e-11) n'est plus négligeable devant `tol` (le test se fait sur les fixtures gardées).

### Lien avec « une seule définition du jeu »

La forme fermée reprend `p1_likelihood` (`kuhn_bayes/estimate.py:28-36`, dont le facteur `P(C1)·P(C2|C1)·CPD de J2` se simplifie). Test d'ancrage : sur la grille des quatre jeux de `estep.json` × six mains cachées × 3 cartes, `|forme fermée − posteriorC1| ≤ 1e-15`. L'E-step ne dépend pas de la CPD de J2 (annulation exacte tant que J2 ne voit pas C1) : à tester avec `OTHER_P2` comme `golden.estep.test.ts:16-19`.

## Q2 : meilleure réponse exacte à partir d'estimations flottantes

**Verdict : sain et pratique.** Un double fini est un rationnel dyadique exact (`m·2^e`) ; Python le donne par `Fraction(x)`. `Rational.of` accepte déjà des `bigint` (`rational.ts:35`). Vérifié : `0,1 → 3602879701896397/36028797018963968` en TS **et** en Python ; `toNumber()` retombe sur le double d'origine pour 0,5 ; 0,1 ; 5,15e-18 ; 1 ; 0 ; 0,99999999992… `[VERIFIED: vitest + python3]`.

- **Coût :** six situations (3 cartes de J2 × mise/check) avec `kuhnNetwork(RationalField, …)` + `actionValues` + `bestResponse` : **2,4 ms** avec des marges aux dénominateurs allant jusqu'à 156 bits `[VERIFIED: mesure]`. Faisable à chaque changement de réglage, pour trois stratégies (naïf, EM, oracle).
- **Égalités :** pour des flottants quelconques, **aucune égalité exacte n'apparaît** ; « indifférent » ne se produit que pour des valeurs structurelles. Mesuré : l'estimation « tout à 1/2 » n'en donne pas. Les égalités viennent de l'**oracle** (vraie CPD sur la grille 1/12) : par exemple, pour le profil par défaut `bluffeur`, `V/check` est une égalité exacte entre `check` et `mise` `[VERIFIED: calculator.json, cas bluffeur V check, tie=true]` ; quinze situations de l'ensemble des fixtures sont des égalités. Une stratégie préparée a donc en pratique des 0 et des 1, l'oracle a un 1/2 dans le cas par défaut.
- **Marge :** `bestResponse` renvoie `margin = max − min` (`calculator.ts:111`), nulle en cas d'égalité, identique à Python (`best − autre`). Le seuil « sous la précision d'affichage » (`mt.br.near`) doit se décider **exactement** (`margin.cmp(Rational.of(1, 1000)) < 0` et `margin` non nulle), pas via `toNumber()`.
- **Paramètre sans donnée (D-06) :** remplacer `null` par `Rational.of(1, 2)` avant la conversion (valeur de départ de l'EM, exacte par définition).

### « La décision dépend-elle de la valeur de départ ? » : règle des coins

Pour une situation donnée, `sign(EV(a) − EV(b))` est une forme **multi-affine** dans les paramètres qui y entrent (θ_c du ou des candidats ; φ_c si `a1 = check`), tant que le dénominateur de la table de Bayes reste > 0. Une forme multi-affine est une combinaison convexe de ses valeurs aux sommets de la boîte [0,1]^U : si la décision (actions + égalité) est la même aux 2^|U| coins, elle est la même partout dans la boîte. **Règle :** U = paramètres sans donnée qui entrent dans la situation ; évaluer la décision aux coins {0,1}^U (les autres paramètres inchangés) ; « dépend de la valeur de départ » ⇔ les décisions diffèrent (une situation impossible à un coin compte comme différente : sur-marquage prudent, jamais sous-marquage). Vérifié par balayage de grille fine : **0 désaccord** sur 9 situations φ (3 dépendantes) et 12 situations θ (3 dépendantes) `[VERIFIED: vitest]`. Au plus 2^4 = 16 évaluations par situation.

### Situation impossible *sous l'estimation*

Un θ̂ naïf peut valoir exactement 0 (par exemple θ_V = θ_D = 0 sans mise révélée) : `mise` avec `c2 = R` devient impossible pour l'estimation, et `actionValues` renvoie `{ ok: false, impossible: true }` (`calculator.ts:75`). La vraie J1 peut pourtant atteindre cette situation au match : J2 doit jouer. **Repli recommandé : l'action de la CPD de Nash de J2 pour cette case**, signalée explicitement (jamais un repli silencieux, règle D-05/D-15). `[ASSUMED : décision de présentation à confirmer, voir A1 et Open Question 3]`. L'EM ne produit jamais ce cas dans les mesures (0 erreur sur 3 000 exécutions), le naïf oui, surtout à 100 donnes.

### Ce qu'il faut ajouter à la référence Python

```python
# kuhn_bayes/decision.py : à ajouter (Fraction(x) d'un float est exact ; aucun changement des fonctions existantes)
def prepared_strategy(estimate: P1Strategy, no_data: frozenset[str] = frozenset(), fallback: P2Strategy = NASH_P2):
    """Meilleure réponse de J2 à une CPD estimée : P2Strategy à valeurs 0, 1/2, 1 + méta par situation
    (actions, tie, margin exacte, impossible, depends_on_start par la règle des coins)."""
```

L'estimation entre sous forme `P1Strategy(bet={c: Fraction(x)}, call={…})` ; `action_values`, `best_response`, `game_value` (`kuhn_bayes/decision.py:89, 106, 115`) font le reste. L'oracle est `prepared_strategy(vrai P1)` ; invariant d'exporteur : `game_value(vrai, oracle) == best_response_value(vrai)` (`decision.py:122`, valeurs déjà dans `calculator.json` : bluffeur 1/6, Nash 1/18, exploitation 1/9) ; Nash contre J1 inexploitable : les trois valeurs sont égales (« rien à exploiter »).

### Espérance exacte de chaque ligne du match

Les quatre lignes sont des `Rational` (stratégie de J2, vraie CPD de J1), cohérentes avec `calculator.json` (`nash_j2`, `best_response_j2`). Exemples mesurés pour le défaut : Nash **1/18**, oracle **1/6**, écart EM − Nash = **1/9** quand l'EM décide comme l'oracle. L'oracle à égalité (50/50 sur `V/check`) a la même valeur que n'importe quelle règle de départage, car les deux actions ont la même espérance vraie.

## Q3 : coût des répétitions (mesuré)

Mesures sous Node 24 / V8 dans ce conteneur, avec le **vrai** `sampleHand`, le profil bluffeur et Nash, J2 Nash, 500 répétitions × (100, 1 000, 10 000) mains, naïf + EM (200 itérations, tol 1e-9) sur effectifs `[VERIFIED: vitest, fichier temporaire supprimé]` :

| Profil | Total | Simulation | Naïf + EM |
|--------|-------|------------|-----------|
| bluffeur | 2 685 ms (2 811 ms à la 2ᵉ passe) | 2 514 ms | 161 ms |
| Nash 1/6 | 2 839 ms (2 642 ms) | 2 668 ms | 160 ms |

Débit de `sampleHand` : 1,06 M (n = 100), 1,98 M (1 000), **2,41 M mains/s** (10 000) ; un historique de 10 000 mains = 4,2 ms. `posteriorC1` : 0,222 ms par appel.

| Taille | Itérations EM (moyenne / max) | Convergés (tol 1e-9) |
|--------|-------------------------------|----------------------|
| 100 | 58 / 200 | 474 / 500 |
| 1 000 | 102 / 200 | 408 / 500 |
| 10 000 | 173 / 200 | **199 / 500** |

**Recommandation :**
- **Fil principal en lots, pas de Web Worker.** Une répétition ≈ 5,4 ms ; un lot **budgété à ~25 ms** (≈ 4-5 répétitions ; sous le seuil de 50 ms de tâche longue `[ASSUMED]`) rend la main entre lots. Le cœur expose la répétition (fonction pure du flux) ; le **lot, l'horloge et le yield vivent dans `state/`** (`performance.now` et `setTimeout` hors de `core/`, `purity.test.ts`).
- **Yield** : `setTimeout(0)` est ramené à ≥ 4 ms après 5 imbrications `[CITED: developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout]`, d'où le budget de 25 ms (≈ 110 yields, +0,4 s) plutôt que 12 ms. Onglet masqué : Chrome vérifie les minuteries une fois par seconde (puis une fois par minute après 5 min d'invisibilité) `[CITED: même page]` ; un calcul lancé puis masqué se ralentit fortement, sans perte de résultat.
- **Contrat testable** : l'exécuteur de lots reçoit `{ now, yieldToUi, isCancelled, onProgress }` injectés (patron `Timers` de `player.svelte.ts:15-18`). Test de non-gel en unité : un faux `yieldToUi` qui compte les appels et lève l'annulation au 3ᵉ ; le résultat final ne dépend pas de la taille des lots (flux séquentiel, voir Q5).
- **Levier si un téléphone dépasse ~5 s** (téléphone 3-5× plus lent `[ASSUMED]`) : plus grande taille 3 000 au lieu de 10 000 (≈ 3 600 mains par répétition, ≈ 0,9 s) ; le contrat d'interface reste identique, comme le prévoit l'UI-SPEC (b/c).
- **Recalcul synchrone** à 10 000 donnes (UI-SPEC « mesurer le coût ») : historique 4,2 ms + EM 0,1 ms + 3 meilleures réponses ~7 ms + match (voir ci-dessous) → **bien sous 100 ms** : aucune validation « à `change` » nécessaire côté moteur (le coût DOM d'une page de 25 lignes est à vérifier à la main ; le test e2e n'est exécutable qu'en CI).
- **Tests unitaires de répétitions** : vitest coupe à 5 s par défaut (`{ timeout: 60_000 }` comme `sample.test.ts:131`) ; tester avec 20 répétitions, pas 500.

## Q4 : intervalles de confiance

### Formules (gains entiers dans −2..2 `[VERIFIED: payoffs, feuilles de calcul de payoff.ts]`)

Moyenne `x̄ = (1/N) Σ X_i` ; variance `s² = Σ (X_i − x̄)² / (N − 1)` (Bessel) ; `SE = s/√N` ; IC 95 % = `x̄ ± 1,96·SE`. Écart apparié à Nash : `D_i = X_i^(s) − X_i^(Nash)` **par donne** (mêmes scripts), puis la même formule sur `D`. Aucune fonction de répartition n'est nécessaire : `Z_95 = 1.96` est une constante nommée du moteur.

### Couverture mesurée (simulation, bluffeur, M = 2 000 matchs, normale)

| N | Moyenne préparée | Moyenne Nash | Écart apparié (écart marqué) | Écart apparié (écart rare) |
|---|------------------|--------------|------------------------------|-----------------------------|
| 100 | 0,945 | 0,951 | 0,933 | **0,916** (M = 4 000 ; 1 cas à SE = 0) |
| 300 | — | — | — | 0,941 |
| 1 000 | 0,947 | 0,947 | 0,951 | 0,950 |

(σ de mesure ≈ 0,005 à M = 2 000.) **Constat :** la couverture nominale est atteinte dès N = 1 000 ; à N = 100 les écarts appariés **rares** (la plupart des `D_i` valent 0) sont sous-couverts (0,916-0,933) : distribution asymétrique et discrète, et un échantillon sans aucune différence donne `SE = 0`, donc un IC `[0 ; 0]` faussement certain. Le « 100 donnes » est l'extrémité basse de D-11 : à signaler dans l'UI (`mt.ci.note` nomme déjà la méthode ; ajouter un drapeau `degenerate` calculé et un texte si `SE = 0`, nouvelle clé de catalogue à valider). La t de Student ne corrige pas cela (cause = asymétrie, pas degrés de liberté).

### Comment le tester

Test statistique **déterministe** (graine fixe) : M = 2 000 matchs de N = 100 puis 1 000 contre l'**espérance exacte** (`Rational`), fraction de couverture ∈ [0,90 ; 1,00] à N = 100 et ∈ [0,93 ; 0,97] à N = 1 000 (≈ ±4 σ), pour la moyenne et pour l'écart apparié. Test d'exactitude séparé : sur les gains listés d'une fixture, mêmes `x̄`, `s`, bornes que Python (`normal_ci`) à 1e-12. Cas limites explicites : N = 2, tous les `X_i` égaux (SE = 0), N < 2 (pas d'IC : `null`, jamais NaN).

## Q5 : nombres aléatoires communs et flux séparés

### Dérivation de trois flux depuis la graine (D-13)

```ts
// web/src/core/rng.ts : ajout pur (aucun jeton interdit par purity.test.ts)
const fmix32 = (h: number): number => {            // finaliseur de murmur3 : bijection de 2^32
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
export const STREAM_TAGS = { history: 0x68697374, match: 0x6d617463, reps: 0x72657073 } as const
export const deriveSeed = (seed: number, tag: number): number => fmix32((fmix32(seed >>> 0) ^ tag) >>> 0)
// usage : mulberry32(deriveSeed(seed, STREAM_TAGS.history))
```

`fmix32` est bijectif : pour une graine fixe, trois étiquettes donnent trois graines distinctes ; pour une étiquette fixe, deux graines distinctes restent distinctes. Ne **pas** utiliser `seed + i` (PITFALLS 8). `DEFAULT_SEED` et `SEED_MAX = 4294967295` sont des constantes du moteur (UI-SPEC).

### Flux séquentiels, pas une graine par répétition

Chaque flux `mulberry32` est lu **séquentiellement** (aucune graine dérivée par donne ou par répétition). Raison : l'état de `mulberry32` avance de la constante impaire `0x6D2B79F5` à chaque pas, donc deux flux de graines aléatoires se recouvrent avec une probabilité ≈ 2L/2³² (L = longueur). Avec 500 graines par répétition (L ≈ 47 000 tirages), on attend ~3 paires partiellement superposées (dépendance entre répétitions) ; avec un flux séquentiel unique pour les répétitions (~23 M tirages), le risque devient ≈ 0,5 % **par graine** que l'historique affiché tombe dans la plage du flux des répétitions, sans conséquence statistique (`[ASSUMED : calcul analytique, non simulé]`). Le flux séquentiel garde les propriétés voulues : « 200 → 500 répétitions conserve les 200 premières » (préfixe), même résultat quel que soit le découpage en lots (l'ordre est fixe).

### Match : scripts de donne

```ts
// web/src/core/match/script.ts : esquisse validée par simulation (couverture ci-dessus) 
type Script = { c1: Card; c2: Card; uA1: number; uTie: number; uA3: number }
function drawScripts(net: KuhnNetwork<Rational>, rng: Rng, n: number): Script[] {
  const out: Script[] = []
  for (let i = 0; i < n; i++) {
    const { c1, c2 } = deal(net, rng)                     // 2 tirages (sample.ts:72-77)
    out.push({ c1, c2, uA1: rng.next(), uTie: rng.next(), uA3: rng.next() })  // 5 tirages, toujours
  }
  return out
}
// Une stratégie de J2 est une P2Cpd<number> (0, 1/2, 1) ; "premier coup" = suit / mise, comme simulate_hand de Python
// (model.py:185 : action = node.first if rng.random() < slot else other).
function play(p1: P1Cpd<number>, p2: P2Cpd<number>, s: Script): { a1; a2; a3; j2: number } { /* u < p ⇒ premier coup */ }
```

- **Mêmes cartes** : `deal` ne lit que les tables de C1 et C2|C1, indépendantes des stratégies ; réutiliser `deal(net, rng)` garde l'unique définition du jeu.
- **Même J1** : `uA1` ne dépend que de θ_{c1} ; `uA3` n'est utilisée que si J1 doit répondre, mais elle est toujours tirée ; deux J2 qui divergent ne désalignent donc jamais les donnes suivantes.
- **Même départage** : `uTie` est partagée ; pour p = 1/2, tous les J2 à égalité prennent le même premier coup ; l'écart entre deux J2 vient de leurs seules décisions (couplage monotone).
- **« Nouveau tirage »** vient de l'UI (`crypto.getRandomValues` dans le gestionnaire de clic) ; le moteur ne tire jamais de graine.
- **Tests** : (a) pour chaque donne, `a1` identique pour les quatre J2 ; (b) préfixe-stable (match de 100 = début du match de 1 000) ; (c) fréquences de chaque stratégie contre `gameValue` exact à 4 σ sur 200 000 donnes ; (d) un script listé dans `match.json` rejoue les mêmes gains qu'en Python (comparaisons `u < p` identiques : `p` vient de `Rational.toNumber()` / `float(Fraction)`, divisions correctement arrondies pour des entiers < 2^53).

### Python

`kuhn_bayes/match.py` définit le même `HandScript` et `play_script` ; son propre tirage de scripts (par `random.Random`) n'est utilisé que pour générer les scripts **listés** de la fixture. Pas de comparaison de flux entre langages.

## Q6 : identifiabilité et « main informative »

### Deux définitions, deux types

| | Naïf | EM |
|-|------|----|
| **θ_c** | effectif **entier** de mains **révélées** avec C1 = c | **poids total** (flottant) = Σ des poids de c sur *toutes* les mains, E-step au point final |
| **φ_c** | mains révélées avec C1 = c et J1 face à une mise (c'est toujours un `suit`) | Σ des poids de c sur les mains « check puis mise de J2 » (révélées ou non) |
| **Sans donnée** | effectif = 0 ⇒ `null` | poids total exactement 0 ⇒ `null` (Python `_ratio` garde la valeur précédente : le web expose `null`, la référence ajoute un champ pour le dire) |

Définir une fonction de Python `expected_counts` (= `Counts` de la dernière E-step) et exporter ces totaux : l'UI-SPEC affiche « Mains informatives (naïf) » (entier) et « Poids total (EM) » (`Flt`).

### Attendu par donne (exact, Fractions ; ×1 000 donnes ≈ effectif attendu)

| J2 de l'historique | J1 | θ naïf V/D/R | θ EM | φ naïf V/D/R | φ EM V/D/R |
|--------------------|----|--------------|------|--------------|------------|
| Nash | bluffeur | 194 / 222 / 194 | 333 chacun | **0** / 111 / 28 | 83 / 222 / 28 |
| Nash | Nash 1/6 | 176 / 222 / 194 | 333 | 0 / 111 / 28 | 139 / 222 / 28 |
| ne mise jamais après check | bluffeur | 278 / 333 / 194 | 333 | **0 / 0 / 0** | **0 / 0 / 0** |
| mise seulement avec R | bluffeur | 194 / 250 / 194 | 333 | 0 / 83 / **0** | 83 / 167 / **0** |
| mise seulement avec V | bluffeur | 278 / 250 / 194 | 333 | 0 / 83 / 83 | **0** / 167 / 83 |
| se couche toujours | bluffeur | 83 / 222 / 167 | 333 | 0 / 111 / 28 | 83 / 222 / 28 |

### Règles (dérivées, vérifiées par l'énumération ci-dessus)

1. **θ n'est jamais « sans donnée » pour l'EM** (≈ n/3 chacun) : a1 est toujours observé, quelle que soit J2. Le naïf n'en manque que si aucune main révélée avec c n'existe (par exemple J1 mise toujours avec c et J2 se couche toujours).
2. **φ_c sans donnée pour l'EM** ⇔ `bet[c2] = 0` pour *les deux* c2 ≠ c (J2 ne mise jamais après un check face à une carte autre que c ; l'indice est au curseur `bet` de J2), **ou** J1 ne checke jamais avec c (θ_c = 1).
3. **Le naïf a en plus une cause structurelle** : φ naïf ∈ {1, null} (une main n'est révélée que si J1 suit). Avec **tous les présets** (φ_V = 0), φ_V naïf est `null` quel que soit l'historique, et φ_D, φ_R naïfs valent exactement 1 : le nuage de répétitions du naïf pour φ est **dégénéré** (écart-type 0, `Répétitions avec donnée` éventuellement inférieur au nombre de répétitions) ; l'IC du biais vaut `SE = 0`. Prévoir ce rendu (voir Open Question 4).
4. **Zéros d'échantillonnage** : φ_R attendu ≈ 2,8 mains à n = 100 (Nash J2) ; P(0) ≈ 6 % : « aucune donnée » peut apparaître par hasard. L'avertissement `est.nodata.warn` doit se fonder sur les **effectifs réalisés**, pas sur la structure.
5. Pitfall 9 : avec J2 qui ne bluffe jamais, φ reste au départ (prior en phase 4). Dans ce module : `null`, jamais 1/2 affiché comme estimation.

## Q7 : composants et stores réutilisables, extractions

| Existant | État | À faire |
|----------|------|---------|
| `ProfilePicker.svelte` | **couplé à `scenario`** (profil, curseurs, `display`) **et** porte le curseur α (Nash seulement) et la ligne « carte cachée » du calculateur (`hiddenProbability`) | Extraire des composants à props : `ProfileGrid` (pastilles + phrase) et `CursorGrid` (six curseurs). Props : état, callbacks, **`name` du groupe radio** (deux groupes `name="profile"` sur une page fusionnent en un seul groupe DOM : flèches et `checked` se contaminent), générateurs de `data-testid` (phase 1 : `profile-{name}`, `cursor-{kind}-{card}` ; module : `est-profile-…`, `est-j1-bet-…`, donc **fonctions**, pas un simple préfixe), et fonction de libellé (`cursor.bet` contre `est.j1.bet`). Le wrapper de phase 1 reste identique (tests e2e existants) |
| `OutsideView.svelte` | patron des six curseurs de J2, lié à `scenario.p2` | Copier le patron avec props ; `data-testid` `est-p2-…` |
| `PlayerControls.svelte` | prop `prefix: 've' \| 'ct'` | élargir à `'em'`, rien d'autre ; `EVENT_MESSAGE` et `ctl.*` suffisent |
| `player.svelte.ts` | `createPlayer(total)`, `syncSituation(key)` | une instance `createPlayer(() => trace.length)` ; la clé de situation = graine, J1, J2, n |
| `Frac.svelte` | **lit `scenario.display`** (bascule du bandeau) | `Flt` ne doit **pas** l'importer : un flottant ne suit pas la bascule |
| `format.ts` | `formatCount`, `formatDecimal`, `formatFraction` | ajouter `formatFloat(x, digits, lang)` (U+2212, « ≈ ») et `formatSci(x, lang)` ; **`t()` ne reçoit que des chaînes** (`Record<string, string>`) : formater avant |
| `scenario.svelte.ts` | store de la phase 1/2 | **ne pas l'importer** ; copier `copyCursors` (privé) ou l'exporter depuis `presets.ts` |
| `inference.svelte.ts` | patron `...SituationKey()` + joueur au niveau du module | même patron pour la clé de situation de l'estimation |
| Tests de store | `store.test.ts` : `render` de `svelte/server`, remise à zéro explicite du store | idem pour `estimation.svelte.ts` ; réinitialiser dans `afterEach` |

Sélecteurs e2e : les préfixes `est-`, `em-`, `mt-` ne croisent pas les sélecteurs globaux existants (liste de l'UI-SPEC).

## Common Pitfalls

### Pitfall 1 : EM « non convergé » fréquent, pas anormal
**What goes wrong :** à 10 000 donnes, 60 % des répétitions s'arrêtent au plafond de 200 itérations (tol 1e-9 sur la log-vraisemblance) ; le message « non convergé » apparaît souvent et fait croire à un bogue.
**Why :** convergence sous-linéaire quand un paramètre tend vers 0 (θ_D → 1e-18 dans la fixture).
**How to avoid :** D-05 est verrouillé ; présenter « non convergé » comme un résultat (UI-SPEC l'a prévu), inclure ces répétitions dans le nuage (leur estimation à 200 itérations est déjà proche de la limite), et exposer le nombre de répétitions non convergées au planificateur de l'UI (nouvelle clé éventuelle).
**Warning signs :** test e2e qui attend « convergé » à 10 000 donnes.

### Pitfall 2 : désalignement des nombres aléatoires communs
**What goes wrong :** `respondA3` ne tire que si J1 doit répondre ; un J2 qui mise après un check décale tous les tirages suivants de son match.
**How to avoid :** 5 tirages fixes par donne (Q5) ; test « a1 de J1 identique pour les quatre J2 ».

### Pitfall 3 : flottant comparé à une tolérance pour décider
**What goes wrong :** une « quasi-égalité » à 1e-12 près marque « indifférent » à tort, ou l'inverse.
**How to avoid :** la décision n'utilise que des `Rational` dyadiques exacts (Q2) ; seule l'**étiquette** `mt.br.near` regarde l'ordre de grandeur, et exactement.

### Pitfall 4 : estimation `null` fondue en 1/2 sans le dire
**How to avoid :** l'engin renvoie `value: number | null`, et `usedStart: boolean` par paramètre ; la stratégie préparée expose `dependsOnStart` par situation (règle des coins). Aucun NaN : une `Float64Array` interne à sentinelle ne doit jamais sortir de l'API.

### Pitfall 5 : histoire, hasard et vérité cachée
**What goes wrong :** la vraie carte d'une main cachée (affichée par l'interrupteur « vraie carte ») est lue par l'estimateur.
**How to avoid :** l'historique est `{ hands: Hand[]; truth: (Card)[] }` ; les estimateurs ne reçoivent que `hands` (carte cachée = `null`) : un test métamorphique (changer `truth` ne change aucun résultat) garde le MAR (PITFALLS 12).

### Pitfall 6 : trois usages du mot « même graine »
**What goes wrong :** « nouveau tirage » appelé dans le cœur (`Math.random`/`crypto`) casse `purity.test.ts` ; une graine hors [0, 2³²−1] est tronquée en silence par `>>> 0`.
**How to avoid :** validation `^\d{1,10}$` puis `≤ SEED_MAX` dans l'UI ; hors plage, garder la graine active (UI-SPEC).

### Pitfall 7 : proxy profond Svelte et relectures
Voir Anti-Patterns : tableaux immuables, mémoïsation par clé de situation dans le store, `$derived` seulement pour de petits calculs.

### Pitfall 8 : fixtures contraintes
`FORBIDDEN_KEYS` (`date`, `commit`, `python`, `timestamp`), liste de fichiers figée, chaînes de fraction réduites. Les marges de la fixture de meilleure réponse sont de grandes fractions dyadiques (jusqu'à ~156 bits de dénominateur) : valides pour `Rational.parse`, sans accroc.

## Code Examples

### EM et naïf sur effectifs (prototype exécuté, comparé aux fixtures Python)

```ts
// Source : prototype de cette session (web/tests/zz_phase3_bench.test.ts, supprimé), identique à kuhn_bayes/estimate.py
// chemins : 0 mise-suit, 1 mise-couche, 2 check-check, 3 check-mise-suit, 4 check-mise-couche ; c1 = 3 : cachée
const pat = (c2: number, path: number, c1: number) => (c2 * 5 + path) * 4 + c1
function lik(path: number, th: number, ph: number): number {        // p1_likelihood, même ordre de produit
  const p = path <= 1 ? th : 1 - th
  return path === 3 ? p * ph : path === 4 ? p * (1 - ph) : p
}
// E-step : pour chaque motif caché (c2, path) d'effectif h : w_c = lik(path, θ_c, φ_c) pour c ≠ c2, z = Σ w ;
//   z === 0 ⇒ erreur « impossible » (jamais un repli) ; q_c = w_c / z ; bet[c][path<=1?0:1] += h·q_c ; call[c]… si path ≥ 3
// M-step : θ_c = yes/(yes+no) si total > 0 sinon valeur précédente (Python) ; exposer null si le poids total vaut 0
// Arrêt (estimate.py:227-233) : gain = ll_k − ll_{k−1} ; gain < −1e-9 ⇒ bogue (est.em.bug) ; 0 <= gain < tol ⇒ converged
```

### Double → rationnel exact (vérifié contre Python `Fraction`)

```ts
export function floatToRational(x: number): Rational {            // x fini
  if (!Number.isFinite(x)) throw new RangeError('floatToRational: valeur non finie')
  if (x === 0) return Rational.ZERO
  const dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, x)
  const hi = dv.getUint32(0), lo = dv.getUint32(4)
  const sign = hi >>> 31 ? -1n : 1n, exp = (hi >>> 20) & 0x7ff
  let mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), e: number
  if (exp === 0) e = -1074                                        // dénormalisé
  else { mant |= 1n << 52n; e = exp - 1075 }
  return e >= 0 ? Rational.of(sign * (mant << BigInt(e))) : Rational.of(sign * mant, 1n << BigInt(-e))
}
```

### Lot annulable (contrat identique avec ou sans Worker)

```ts
// web/src/state/ : horloge et yield injectés (le cœur n'a ni performance.now ni setTimeout)
export async function runBatches(total: number, step: (i: number) => void,
  io: { now(): number; yieldToUi(): Promise<void>; isCancelled(): boolean; onProgress(done: number): void },
  budgetMs = 25): Promise<number> {
  let i = 0
  while (i < total && !io.isCancelled()) {
    const t0 = io.now()
    do { step(i++) } while (i < total && io.now() - t0 < budgetMs)
    io.onProgress(i)
    await io.yieldToUi()
  }
  return i                                                          // nombre réellement calculé (interrompu : k < total)
}
```

### IC normal

```ts
const Z_95 = 1.96
export function normalCi(xs: readonly number[]): { mean: number; se: number; lo: number; hi: number; degenerate: boolean } | null {
  const n = xs.length; if (n < 2) return null                        // null, jamais NaN
  const mean = xs.reduce((s, x) => s + x, 0) / n
  const se = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1) / n)
  return { mean, se, lo: mean - Z_95 * se, hi: mean + Z_95 * se, degenerate: se === 0 }
}
```

## State of the Art

| Ancien | Actuel | Impact |
|--------|--------|--------|
| EM par main via le réseau | EM sur 24 effectifs | O(1) en n ; un historique de 10 000 mains tient en 24 nombres |
| Égalité de meilleure réponse « à ε près » | dyadique exact | aucune quasi-égalité ambiguë |
| Une graine par répétition (`seed + i`) | flux séquentiels dérivés par `fmix32` | pas de recouvrement de flux, préfixe stable |

**Deprecated/outdated :** `Math.random` pour les graines (interdit dans `core/`) ; Pyodide (écarté en phase 1, PITFALLS 7).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Pour une situation **impossible sous l'estimation** (tous les candidats de probabilité estimée nulle), J2 joue l'action de Nash et la case est signalée | Q2 | Choix de présentation ; la vraie J1 peut atteindre la case ; à valider par l'utilisateur (libellé, symbole distinct de « † ») |
| A2 | Budget de lot de 25 ms (sous 50 ms de tâche longue) et 3-5× plus lent sur téléphone | Q3 | Réglage de constante ; le levier « taille max 3 000 » existe |
| A3 | Recouvrement de flux `mulberry32` : probabilité ≈ 2L/2³² (calcul analytique, non simulé) ; ≈ 0,5 % par graine sans conséquence statistique | Q5 | Mineur ; remplacer par un générateur à état large seulement si l'utilisateur y tient |
| A4 | Seuils de test de couverture (≥ 0,90 à N = 100, [0,93 ; 0,97] à N = 1 000) | Q4 | Test fragile si trop serré ; calibré sur M = 2 000 (σ ≈ 0,005) |
| A5 | Un `<progress>` + `setTimeout(0)`/budget suffit à garder l'interface réactive à l'e2e CI | Q3 | À confirmer en CI (Chromium ne démarre pas dans ce conteneur, d'après l'UI-SPEC) |
| A6 | Le garde « arête de couteau » à 1e-3·tol suffit à rendre l'itération d'arrêt exacte entre Python et TS | Q1 | À re-vérifier à la génération ; sinon changer de graine du jeu (patron de l'exporteur, ligne 614) |

## Open Questions (RESOLVED)

> **Résolues le 2026-12-11** (voir CONTEXT D-01 révisé, D-15, D-16, D-17) : (1) le défaut passe à « trop prudent » ; (2) Nash : probabilités sans marge ; (3) repli : action de Nash, marque distincte ; (4) drapeau `degenerate` et texte dédié ; (5) nombre de répétitions non convergées affiché sans alarme ; (6) laissé au planificateur.

1. **Le match ne sépare pas le naïf de l'EM au profil par défaut (D-01 verrouillé).**
   - Mesuré, 30 tirages, J2 Nash : bluffeur, n = 1 000 → naïf < oracle 0/30, EM < oracle 0/30, naïf < EM 0/30 ; n = 100 → EM < oracle 4/30. « Trop prudent » : naïf < EM **30/30** à tout n ; « collant » : 8/30 (n = 100) à 2/30 (n = 10 000) ; « passif » : EM < Nash 8/30 à n = 100. Nash 1/6 : EM < Nash 6/30 à n = 100 (la préparation peut **faire moins bien** que Nash ; `mt.focal.neg` sert).
   - Ce qui est clair : le défaut montre « préparé ≫ Nash » (+1/9) et le biais du naïf dans `#estimation`, pas l'écart naïf/EM dans `#match`. Recommandation : garder D-01, ne rien changer au moteur, et signaler à l'utilisateur que la preuve visuelle « EM > naïf au match » passe par « trop prudent » (éventuelle phrase d'invitation, nouvelle clé de catalogue : décision de l'utilisateur).
2. **Colonne « Nash » de `BestResponseTable` : que montre la cellule et quelle marge ?** Nash est une stratégie mixte (par exemple suit D avec 1/3), pas une meilleure réponse ; l'UI-SPEC prévoit un `Frac` de marge pour Nash. Recommandation : afficher les probabilités de Nash (`out.p2.*`) et, comme marge, celle de la meilleure réponse à la **vraie** CPD pour cette situation (`Frac`). À confirmer avec le concepteur.
3. **Repli en cas de situation impossible sous l'estimation** (A1). Recommandation : action de Nash, marquage dédié distinct de « † ».
4. **IC dégénéré (`SE = 0`) et nuage naïf de φ** : rendu d'un IC `[x ; x]` ou texte dédié ? Recommandation : calculer `degenerate` dans le moteur ; ajouter une clé `mt.ci.degenerate` / `est.rep.degenerate`.
5. **Compte de répétitions non convergées** : utile à afficher (40 % à 10 000 donnes) ; nouvelle clé éventuelle `est.rep.notconverged`.
6. **Historique de la fixture avec J2 non Nash** : ajouter un champ `p2` aux entrées de `datasets.json` (défaut Nash) ou un nouveau fichier ; la première option change un fichier existant (régénération, test de schéma inchangé).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | vitest, build | ✓ | 24.22.3 | — |
| Python (stdlib) | référence, fixtures | ✓ | 3.11.2 | — |
| vitest | tests du moteur et des composants | ✓ (`node_modules` présent) | 5.1.2 | — |
| Chromium (Playwright) | e2e, mesures de téléphone | ✗ dans ce conteneur (UI-SPEC) ; ✓ en CI | — | e2e en CI seulement ; mesures de coût faites sous V8/Node |

**Missing dependencies with no fallback :** aucune.
**Missing dependencies with fallback :** Chromium (e2e et mesures de rendu : CI ou contrôle humain).

## Validation Architecture

> Nyquist désactivé (`workflow.nyquist_validation: false`) ; section réduite aux contrôles utiles au plan.

| Exigence | Test | Commande |
|----------|------|----------|
| EST-03, EST-04 | `golden.estimators.test.ts` : naïf exact, EM 1e-12, `stop_k` exact, `converged` ; EM par motifs = EM par main (aléatoire, `tol = 0`) | `npx vitest run tests/golden.estimators.test.ts` (dans `web/`) |
| EST-05 | forme fermée = `posteriorC1` (quatre jeux × six mains × 3 cartes) ; indépendance de J2 ; somme des poids = 1 à 1e-15 | idem `golden.estep.test.ts` étendu |
| EST-07 | `golden.bestresponse.test.ts` : décisions et marges (chaînes) ; règle des coins contre balayage de grille ; `floatToRational` contre `Fraction` | idem |
| EST-08 | `golden.match.test.ts` : scripts listés → gains identiques ; statistiques 1e-12 ; fréquences vs `gameValue` à 4 σ (200 000 donnes, `{ timeout: 60_000 }`) ; couverture des IC | idem |
| EST-06 | lot : résultat indépendant du découpage ; annulation ; préfixe (200 ⊂ 500) ; 20 répétitions en test | idem |
| WEB-05 | mêmes graine ⇒ mêmes historiques / match / répétitions ; trois flux indépendants (changer n du match ne change pas l'historique) | idem |
| Pureté | `purity.test.ts` couvre les nouveaux fichiers de `core/` (aucun jeton interdit) | `npx vitest run tests/purity.test.ts` |
| Référence | `python -m unittest` ; `python -m scripts.export_fixtures --check` | racine du dépôt |
| E2E | `estimation.spec.ts`, `match.spec.ts`, `mobile.spec.ts` | CI seulement |

Wave 0 : étendre `kuhn_bayes/{estimate,decision}.py` + `match.py` et leurs tests unitaires, ajouter les trois builders et régénérer ; **avant** tout code web.

## Security Domain

`security_enforcement: true`, ASVS niveau 1. Application statique sans compte, sans réseau, sans stockage.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | **yes** | champ de graine : `^\d{1,10}$` puis `≤ SEED_MAX` ; curseurs : `assertGridValue` (déjà) ; la valeur invalide conserve la précédente |
| V6 Cryptography | partiel | `crypto.getRandomValues` pour « nouveau tirage » uniquement ; aucune cryptographie maison, aucun usage de sécurité de `mulberry32` |
| V10/V12 Fichiers & ressources | oui (faible) | chaînes i18n rendues par interpolation Svelte (échappée), jamais `{@html}` ; aucun appel réseau ajouté |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Entrée de graine malformée (`1e3`, `-1`, `0x…`, 2³³) | Tampering | regex stricte + borne ; graine active conservée |
| Calcul coûteux déclenché en boucle | DoS (local) | constantes bornées (500 répétitions, 10 000 donnes), un seul calcul actif, annulation ; aucune entrée libre de taille |
| Fixture falsifiée ou périmée | Tampering | `export_fixtures.py --check` en CI, déploiement après tests |
| Texte de catalogue contenant du balisage | Tampering | pas de `{@html}` ; `t()` renvoie du texte |

## Sources

### Primary (HIGH confidence)
- Fichiers du dépôt lus cette session : `kuhn_bayes/estimate.py`, `kuhn_bayes/decision.py`, `kuhn_bayes/model.py`, `scripts/export_fixtures.py`, `web/src/core/**` (`estep.ts`, `sample.ts`, `calculator.ts`, `payoff.ts`, `presets.ts`, `network.ts`, `rng.ts`, `num/*`), `web/src/state/{player,scenario,inference}.svelte.ts`, `web/src/ui/{ProfilePicker,OutsideView,PlayerControls,Frac,format}`, `web/tests/{golden.estep,sample,purity,fixtures.schema}.test.ts`, `web/package.json`, `.planning/{PROJECT,REQUIREMENTS,ROADMAP,STATE}.md`, `.planning/research/{SUMMARY,PITFALLS}.md`, `03-CONTEXT.md`, `03-UI-SPEC.md`.
- Exécutions de cette session : prototype par motifs contre `estimators.json` ; débit de `sampleHand` ; 500 répétitions ; `posteriorC1` ; meilleure réponse dyadique ; règle des coins ; couverture des IC ; comparaison des stratégies préparées sur 5 profils × 3 tailles × 30 graines ; test de `$derived` hors réaction ; `Fraction(0.1)` Python.

### Secondary (MEDIUM confidence)
- [vite.dev/guide/features#web-workers](https://vite.dev/guide/features#web-workers) : syntaxe `new Worker(new URL(…, import.meta.url), { type: 'module' })`.
- [MDN : Window.setTimeout](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout) : bride de 4 ms des minuteries imbriquées, limitation des onglets en arrière-plan.

### Tertiary (LOW confidence)
- Aucun appel de recherche web de qualité LOW n'a été utilisé ; les points `[ASSUMED]` sont listés dans l'Assumptions Log.

## Project Constraints (from CLAUDE.md)

- **Exactitude d'abord** : chaque nombre affiché est juste et concorde avec la référence Python ; une animation approximative sans le dire est pire que pas d'animation.
- **Python de référence : stdlib seule** (D-19) ; pas de dépendance tierce dans `kuhn_bayes/`, `scripts/`, `tests/`. `Optional[X]` dans les signatures ; `ValueError` pour une entrée invalide ; `None` (jamais NaN) pour « pas de donnée » et « observation impossible » ; un `random.Random(seed)` explicite, jamais le `random` global ; ne pas coder en dur les cartes ni les actions (`CARDS`, littéraux `"mise"`, `"check"`, `"suit"`, `"couche"`) ; pas d'état global mutable ; couches `model` ← `estimate` ← scripts ; ne pas accumuler les comptes entre balayages Gibbs ; les noms de domaine restent en français (V, D, R ; mise, check, suit, couche).
- **Web** : aucun nouveau paquet npm sans `web/scripts/audit-lockfile.mjs` et point de contrôle humain ; `npm --prefix web run check` (svelte-check + tsc) doit passer ; moteur TS strict, pur (`purity.test.ts`) ; J1 stationnaire dans les trois modules ; interface bilingue FR/EN avec parité de clés et de paramètres ; U+00A0 devant « : ; ? ! » en français.
- **Flux de travail** : toute modification passe par une commande GSD (`/gsd-execute-phase` pour ce travail planifié) ; ne pas commiter à la place de l'orchestrateur ; commits dans le repo `projects/kuhn-poker-bayes`.

## Metadata

**Confidence breakdown:**
- Standard stack : HIGH — aucun ajout, ensemble verrouillé relu.
- Architecture (motifs, dyadique, flux, CRN) : HIGH — prototype exécuté contre les fixtures et le vrai moteur.
- Coûts : HIGH sous V8/Node ; MEDIUM pour les téléphones (extrapolation non mesurée).
- IC : HIGH pour la normale (couverture simulée) ; MEDIUM pour les seuils de test.
- Pitfalls : HIGH (reproduits) sauf A3.

**Research date:** 2026-12-11
**Valid until:** 2027-01-10 (moteur stable ; relire si `sample.ts`, `calculator.ts` ou `estimate.py` changent)
