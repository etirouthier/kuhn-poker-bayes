# Phase 4: Module 3, posterior en ligne et partie humaine - Research

**Researched:** 2026-12-15
**Domain:** posterior bayésien exact (mélange de produits de Bêta) et approché (Gibbs) des six paramètres de J1 avec cartes cachées, calibration, valeur d'action sous le posterior, indicateur d'apprentissage ; moteur TypeScript pur validé contre une référence Python stdlib ; Svelte 5, aucun nouveau paquet
**Confidence:** HIGH sur tous les chiffres (mesurés cette session par des scripts jetables, Node 24.22.3 et Python 3.11.2, hors du dépôt) ; MEDIUM sur les choix de seuil marqués `[ASSUMED]` (liste dans « Assumptions Log »)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### Loi de génération et priors
- **D-01 :** J1 est tiré d'une **loi de génération Bêta par paramètre**, les 6 paramètres indépendants.
  Chaque Bêta est centrée sur un J1 plausible : miser peu avec le Valet, souvent avec le Roi, suivre avec
  le Roi, de force modérée (a + b ≈ 4). Les J1 tirés ressemblent à des joueurs, avec de la variété. Les
  valeurs exactes de (a, b) par paramètre sont à la discrétion de Claude (voir plus bas). Toute loi Bêta
  garde le posterior exact sous forme de mélange de produits de Bêta.
- **D-02 :** L'apprenant choisit entre **trois priors** (LIVE-02) :
  1. la loi de génération : le prior bien spécifié, la référence, aux intervalles calibrés ;
  2. l'uniforme Bêta(1, 1) sur chaque paramètre : « je ne sais rien », plus large que la loi de génération ;
  3. un prior **trop confiant et décalé** : une Bêta concentrée sur une mauvaise valeur (par exemple
     « J1 ne bluffe jamais »), pour voir combien de mains il faut pour corriger une conviction fausse.
  Pas de prior libre par curseurs.
- **D-03 :** La révélation de J1 affiche **la vraie valeur de chaque paramètre sur son posterior** : sur
  la densité et sur la bande finale. Une phrase par paramètre dit si la vraie valeur est dans l'intervalle
  à 95 % et rappelle qu'en être hors 1 fois sur 20 est normal pour un prior bien spécifié. Un intervalle
  qui exclut 0 ou 1 n'est pas un bogue.

### Étape 1 : observation (sans exploration)
- **D-04 :** À l'étape 1, J2 suit **Nash seulement** (`NASH_P2`), sans curseurs. φ_c se lit sur la carte
  de J1 : il s'apprend dès que J2 mise après un check, ce que Nash fait avec le Valet (1/3) et le Roi (1).
  Les 6 paramètres sont donc apprenables à l'étape 1 ; l'indicateur LIVE-10 sert surtout à l'étape 2
  (D-16). La recherche le vérifie sur le calcul exact.
- **D-05 :** Les mains défilent avec **un lecteur** : lecture, pause, main suivante, vitesse, curseur de
  position, comme le lecteur de la courbe EM du module 2. Des sauts de 10 et 100 mains sont possibles.
- **D-06 :** L'étape 1 dure **au plus 500 mains**.
- **D-07 :** Le posterior est **exact tant que possible** : exact tant que le mélange tient dans le budget
  mesuré par le spike, puis Gibbs. La bascule est annoncée, et la précision de Gibbs est affichée
  (plusieurs chaînes, R-hat ou équivalent, à préciser par la recherche). Une approximation n'est jamais
  présentée comme exacte.

### Affichage du posterior
- **D-08 :** Le posterior se montre en deux étages :
  - en haut, la **densité** de chaque paramètre à la main courante, avec le prior en pointillé ;
  - en dessous, la **moyenne et l'intervalle à 95 %** au fil des mains, sous forme de bande qui se resserre.
- **D-09 :** L'intervalle de crédibilité est **équiqueue à 95 %** (quantiles 2,5 % et 97,5 %), comme les
  intervalles du module 2.
- **D-10 :** Le badge « exact » ou « approché (Gibbs) » est porté par **chaque nombre et chaque graphique**
  du posterior. Un nombre approché n'apparaît jamais sans sa marque. Une ligne explique la bascule.
- **D-11 :** Une main où la carte de J1 reste cachée est **seulement mentionnée** (« carte cachée : la mise
  à jour mélange les cartes possibles »), sans détail de la répartition. Le moteur et l'interface ne lisent
  jamais la carte cachée (MAR) ; un test métamorphique le vérifie.

### Étape 2 : partie humaine
- **D-12 :** L'apprenant joue **contre le même J1**, avec le posterior acquis à l'étape 1, qui continue de
  se mettre à jour. Il exploite ce qu'il a appris.
- **D-13 :** À chaque décision, l'apprenant voit **l'espérance de gain de chaque action et son intervalle à
  95 %** tirés du posterior (LIVE-06), **sans conseil** : aucune action n'est désignée comme la meilleure.
- **D-14 :** La partie humaine est **libre** : l'apprenant joue autant de mains qu'il veut et clique
  « révéler J1 » quand il le souhaite. Il peut continuer après la révélation, sur la même graine.
- **D-15 :** On montre le **gain cumulé de l'apprenant et celui de Nash** sur les mêmes donnes (nombres
  aléatoires communs, comme le match du module 2).
- **D-16 :** L'indicateur LIVE-10 suit la stratégie **effectivement jouée** : à l'étape 2, si l'apprenant
  ne mise jamais après un check avec une carte donnée, le φ correspondant est signalé comme non appris
  avec la stratégie courante.

### Décisions prises après le contrat d'interface (2026-12-15)
- **D-17 :** Lois Bêta validées par l'auteur. Génération : θ_V et φ_V Bêta(1, 3) ; θ_D et φ_D Bêta(2, 2) ;
  θ_R et φ_R Bêta(3, 1). Uniforme : Bêta(1, 1). Prior trop confiant « ne mise et ne suit qu'avec le Roi » :
  Bêta(1, 19) pour θ_V, θ_D, φ_V, φ_D ; Bêta(19, 1) pour θ_R et φ_R.
- **D-18 :** La valeur d'une action affichée à l'étape 2 est la **moyenne de V_a(θ, φ) sous le posterior**,
  avec l'intervalle équiqueue à 95 % de la même loi. Ce n'est pas l'espérance prédictive bayésienne
  (réservée à l'agent de la phase 5).
- **D-19 :** Dès la première décision de l'apprenant à l'étape 2, le prior, la graine et « Nouveau J1 »
  sont verrouillés (`aria-disabled`) et le lecteur de l'étape 1 est figé. « Recommencer la partie » se
  confirme en ligne, sans modale. La partie humaine n'a **pas de nombre maximal de mains** (D-14).

### Claude's Discretion
- Placement dans la page : une ou deux sections après `#match`, avec liens de navigation (dans la logique
  de D-12 de la phase 3).
- Paramètres (a, b) exacts de la loi de génération et du prior trop confiant ; ils doivent rester
  conjugués (Bêta) et documentés dans l'interface.
- Seuil de bascule exact → Gibbs, nombre de chaînes et diagnostic : fixés par le spike obligatoire.
- Interaction graine / flux : un flux pour tirer J1, un pour les donnes de l'étape 1, un pour celles de l'étape 2 (`play`, disjoint par construction), un pour Gibbs, sur le modèle
  `streamRng` de la phase 3.

### Deferred Ideas (OUT OF SCOPE)
- Prior libre réglé par curseurs (moyenne et force par paramètre) : non retenu pour cette phase.
- Curseurs sur la stratégie fixe de J2 à l'étape 1 : non retenu (Nash seulement).
- Détail de la répartition d'une main cachée entre les cartes possibles (comme l'étape E du module 2) :
  non retenu, mention seulement.
- Gibbs affiché à côté de l'exact pour voir l'erreur d'approximation : non retenu.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REF-04 | La référence fournit un posterior exact (mélange de produits de Bêta) sur de petits jeux de données, qui sert d'oracle au posterior en ligne | § Q2 (algorithme), § Référence Python (prototype écrit et croisé avec le moteur JS à 1e-14), § fixture `posterior.json` |
| LIVE-01 | J1 tiré au hasard depuis une loi de génération, caché, CPD révélée | § Q9 (flux `truth`, tirage exact par statistiques d'ordre), § Q6 (phrases de révélation : taux de manque conditionnel au bord) |
| LIVE-02 | Choix du prior (loi de génération, ou mal spécifié) | § Q6 (calibration mesurée pour les trois priors D-17) |
| LIVE-03 | Étape 1 : J2 fixe (Nash), l'apprenant regarde | § Q1 (taille du mélange sous Nash), § Q2 (coût par main), § Q8 (apprenabilité sous Nash) |
| LIVE-04 | Posterior à chaque main, cartes cachées comprises, intervalle, badge exact / approché | § Q2, Q3, Q4, Q5 (exact, Gibbs Rao-Blackwell, R-hat), constantes résolues |
| LIVE-05 | L'apprenant joue J2 main par main | § Q9 (flux `play`, scripts `HandScript`), § Architecture |
| LIVE-06 | Valeur de chaque action avec intervalle de crédibilité tiré du posterior | § Q7 (`EV_METHOD` = tirages, précision mesurée, sept valeurs sur douze sont des constantes) |
| LIVE-10 | Indicateur d'un paramètre non appris avec la stratégie courante | § Q8 (définition calculable sans lire la carte cachée, mesure de la lenteur de φ_R) |
</phase_requirements>

## Summary

La phase n'exige aucune bibliothèque : le posterior de J1 (six paramètres, priors Bêta entiers, cartes cachées aux seules mains terminées par un couché) est un **mélange fini de produits de Bêta** dont la structure tient en deux petites tables. Les mains cachées se rangent en **au plus six types** (J2 s'est couché face à une mise, trois cartes de J2 ; J1 s'est couché après check puis mise de J2, trois cartes de J2). Chaque main d'un type est attribuée à l'une des deux cartes possibles de J1. Les paramètres de la composante ne dépendent que de deux entiers par carte, (m_c, x_c) : le nombre de mains « J2 couché » et le nombre de mains « J1 couché » attribuées à c. Un balayage à deux passes sur ces états, sans stocker aucune composante, donne les marginales de chaque paramètre. `[VERIFIED: spike a_counts.mjs, a_time.mjs, l_table.mjs]`

**Mesures clés.** Sous Nash, J2 ne se couche jamais avec le Roi (`call["R"] = 1`) et ne mise jamais après un check avec la Dame (`bet["D"] = 0`) : il ne reste que 2 types par chemin et l'agrégation par (m, x) ne réduit rien. L'ordre de grandeur de la taille du mélange est 7 000 à 100 mains, 95 000 à 200, 3,3 millions à 500 (médianes, 300 graines tirées de la loi de génération). Le temps de construction vaut 20 à 50 ns par état : à 1 million d'états, 40 ms pour la construction et 11 ms pour six moyennes et douze quantiles. Avec un J2 humain qui se couche toujours et mise toujours, l'agrégation divise la taille par 14 (3e6 → 2e5 à 100 mains) et le budget est atteint vers 80 à 135 mains. Le posterior exact reste donc praticable bien au-delà du seuil de 1e5 évoqué dans la ROADMAP : **`EXACT_BUDGET` = 1 000 000 états agrégés** (bascule aux mains 364 à 397 sous Nash, 3 graines).

**Gibbs : l'estimateur Rao-Blackwell change tout.** Un Gibbs par augmentation de données sur les statistiques suffisantes (6 binomiales, 6 Bêta par balayage) coûte 3,5 à 14 µs par balayage de 500 à 5 000 mains, à condition de tirer les binomiales par scission en Bêta (Knuth) et non par une boucle de Bernoulli (39 µs contre 1,3 µs à n = 2 000). L'intervalle calculé comme **mélange de Bêta conditionnelles** sur les états (m_c, x_c) visités (Rao-Blackwell) réduit l'erreur de quantile de 3 à 5 fois par rapport aux quantiles des tirages : avec 4 chaînes × 1 000 tirages, l'erreur absolue sur un quantile à 2,5 %/97,5 % est de 0,005 (p95) et 0,018 au pire sur 1 000+ comparaisons au calcul exact, y compris près des bords (J1 de Nash : θ_D = 0, φ_R = 1). Le R-hat scindé maximal reste sous 1,02 (4 chaînes, 1 200 balayages dont 200 d'échauffement). `[VERIFIED: spike b_rb.mjs, c_edge.mjs, c_long.mjs, g_rhat.mjs]`

**Trois résultats qui touchent le contrat d'interface.** (1) Avec le prior bien spécifié, la couverture de l'intervalle à 95 % est de 94 à 95,6 % pour les six paramètres à 10, 30 et 100 mains (4 000 simulations), 91 à 97 % à 250 mains (400 simulations) : la phrase `live.reveal.expect.spec` est exacte *en moyenne* ; **conditionnellement à une vraie valeur au bord** (φ_R > 0,98, ce que la loi Bêta(3, 1) produit dans 5,9 % des tirages), l'intervalle la manque 42 à 44 % du temps, à 30, 100 et 250 mains. (2) φ_R est apprenable sous Nash (D-04 est vrai) mais **très lentement** : largeur moyenne de l'intervalle 0,61 à 250 mains et 0,55 à 500 mains (prior : 0,70) ; avec le prior « trop confiant », l'erreur médiane de φ_R reste 0,14 après 500 mains. (3) Sept des douze valeurs d'action du jeu sont des **constantes entières** (par exemple « se coucher face à une mise » vaut toujours −1) : leur intervalle est de largeur nulle et elles ne dépendent pas du posterior.

**Valeur d'action (D-18).** Les valeurs non constantes sont des fonctions rationnelles de deux à quatre paramètres (rapport de θ). Il n'existe pas de forme close pour la moyenne ni pour les quantiles sous un mélange : `EV_METHOD` = **tirages** (20 000 tirages i.i.d. exacts depuis le mélange, ou 4 × 5 000 tirages de Gibbs au-delà du budget). Erreur mesurée à 20 000 tirages : moyenne ≤ 0,007 (p95), quantile ≤ 0,024 (p95, au pire à 0 main), ≤ 0,012 à 100 mains.

**Primary recommendation :** noyau pur `core/posterior/` en quatre modules (statistiques suffisantes, mélange exact à deux tables, Gibbs Rao-Blackwell sur un générateur sfc32, valeur d'action par tirages), validé par une référence Python à force brute en `Fraction` (REF-04) exportée en `posterior.json` ; constantes : `EXACT_BUDGET` = 1 000 000, 4 chaînes × 1 200 balayages dont 200 d'échauffement, R-hat scindé seuil 1,05, `HIST_BINS` = 40, `EV_DRAWS` = 20 000.

## Architectural Responsibility Map

Application 100 % statique (GitHub Pages) : pas de serveur ni de base.

| Capacité | Niveau principal | Niveau secondaire | Justification |
|----------|------------------|-------------------|---------------|
| Statistiques suffisantes, mélange exact, Gibbs, R-hat, valeur d'action, indicateur d'apprentissage, tirage de J1, scripts de donnes | Navigateur (`web/src/core/posterior/`, TS pur) | — | Le cœur est pur (`purity.test.ts` interdit `Math.random`, horloge, DOM) ; l'interface ne calcule rien |
| Lots interruptibles, mémoïsation par position, annulation, graine active | Navigateur (`web/src/state/live.svelte.ts` + `batches.ts`) | — | L'horloge et le minuteur sont interdits dans le cœur ; `runBatches` existe déjà |
| Graine « Nouveau J1 » (`crypto.getRandomValues`) | Navigateur (gestionnaire de clic) | — | Jamais dans `core/` |
| Oracle exact (`Fraction`), fixture `posterior.json`, `--check` en CI | Build / CI (Python stdlib) | Navigateur (tests vitest) | REF-04 ; `export_fixtures.py --check` compare octet pour octet |
| Hébergement | CDN statique (GitHub Pages) | — | Aucun en-tête COOP/COEP : pas de `SharedArrayBuffer`, donc pas de Worker à mémoire partagée |

## Standard Stack

### Core

**Aucun nouveau paquet** (`web/package.json` verrouille neuf devDependencies, `web/scripts/audit-lockfile.mjs` ; CLAUDE.md : « a new package needs … a human approval checkpoint »). Tout ce qu'il faut est natif : `Math`, typed arrays, `BigInt` (déjà utilisé par `Rational`), `Intl.NumberFormat` (déjà dans `format.ts`).

| Outil | Version | Rôle | Source |
|-------|---------|------|--------|
| svelte | 5.60.2 | UI, stores `.svelte.ts` | `[VERIFIED: web/package.json]` |
| vite / vitest / typescript | 8.4.1 / 5.1.2 / 6.0.3 | build, tests du moteur | `[VERIFIED: web/package.json]` |
| Node | 24.22.3 (`engines >=22.12.0`) | outils et tests | `[VERIFIED: node --version]` |
| Python | 3.11.2, stdlib seule | référence, fixtures (D-19) | `[VERIFIED: python3 --version]` |

### À écrire dans le cœur (aucune bibliothèque disponible, chaque pièce a son oracle)

| Pièce | Taille | Oracle de test |
|-------|--------|----------------|
| Table `lf[k] = log k!` (somme cumulée de `Math.log`) et `lBeta(a, b)` entiers | ~6 lignes | exactitude du mélange contre `Fraction` (1e-14, § Q3) |
| Bêta régularisée `betaCdf(x, a, b)` (fraction continue de Lentz) | ~35 lignes | somme binomiale finie (entiers) : 8e-13 ; intégration numérique à grands paramètres (a+b = 5e4) : 3e-10 (limite de l'intégrateur) |
| Quantile d'un mélange (Newton gardé par bissection, mélange élagué à 1 − 1e-13) | ~25 lignes | `Fraction` de Python à 1e-14 |
| `sfc32` (128 bits d'état), `gamma` (Marsaglia-Tsang, forme ≥ 1), `beta`, `binomial` (scission de Knuth) | ~60 lignes | χ² et Kolmogorov-Smirnov (§ Q4) |
| R-hat scindé | ~15 lignes | seuils mesurés (§ Q5) |

### Alternatives Considered

| Au lieu de | Alternative | Compromis |
|------------|-------------|-----------|
| Quantiles des tirages de Gibbs | Mélange de Bêta conditionnelles (Rao-Blackwell) | Retenu : 3 à 5 fois moins d'erreur au même coût ; l'histogramme en escalier reste construit sur les tirages bruts |
| Gibbs pour toute la durée | Exact jusqu'au budget | Retenu (D-07) : l'exact coûte 2× le Gibbs seul sur 500 mains (14 à 20 s contre 7 à 9 s) mais donne l'oracle |
| Boucle de Bernoulli pour les binomiales | Scission en Bêta (Knuth) | Retenu : 30× plus rapide à n = 2 000 ; sans lui le coût par main croît linéairement avec la partie et contredit D-19 |
| `mulberry32` pour Gibbs | `sfc32` | Retenu : 4 chaînes de ~2e5 tirages sur un cycle de 2^32 se recouvrent pour ~0,05 % des graines ; sfc32 (128 bits) : négligeable |
| Troncature du mélange pour étendre l'« exact » | — | Rejeté : ce ne serait plus « exact » au sens du contrat ; le budget de 1e6 suffit |

**Installation :** aucune. **Version verification :** sans objet (aucun paquet).

## Package Legitimacy Audit

Aucun paquet externe n'est installé par cette phase : la table est vide. `gsd_run query package-legitimacy check` n'a pas à être lancé.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (aucun) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Constantes résolues (« Points ouverts pour le spike » de 04-UI-SPEC.md)

| Placeholder | Valeur recommandée | Base de la mesure |
|-------------|--------------------|-------------------|
| `EXACT_BUDGET` | **1 000 000** états agrégés (produit S1 × S4 des deux tables, voir § Q1 ; c'est le `{m}` de `live.method.exact.line`) | construction 40 ms + résumé 11 ms à 1,0e6 états ; saut de +100 mains le pire cas 3,3 à 3,8 s (Node, bureau) ; bascule sous Nash : main 364 à 397 (3 graines) |
| `GIBBS_CHAINS` | **4** | R-hat scindé exige ≥ 2 chaînes ; 8 chaînes de 1 000 donnent la même erreur que 4 de 2 500 à coût égal |
| `GIBBS_ITERS` | **1 200** balayages par chaîne, dont `GIBBS_BURN` = **200** d'échauffement : 1 000 tirages gardés par chaîne, 4 000 au total | erreur de quantile Rao-Blackwell p95 0,004 à 0,005, pire cas 0,018 (§ Q4) ; 17 ms (n = 500) à 90 ms (n = 50 000) |
| `DIAG_NAME` | **R-hat scindé** (Gelman-Rubin classique sur les deux moitiés de chaque chaîne, maximum sur les six paramètres) | § Q5 |
| `DIAG_MAX` | **1,05** `[ASSUMED]` (voir Assumptions Log A1 : 1,01 donnerait 13 % de fausses alertes avec ces réglages) | § Q5 |
| `HIST_BINS` | **40** cases de largeur 1/40 | distance L1 à la densité exacte : 0,087 (40) contre 0,126 (20), 0,108 (25), 0,084 (50), 0,093 (100), pour 4 000 tirages |
| `EV_METHOD` | **tirages** (`sampled` quand le posterior est exact ; `gibbs` quand le posterior est approché ; `exact` seulement pour les constantes entières) | § Q7 |
| `EV_DRAWS` | **20 000** tirages (exact : i.i.d. depuis le mélange ; Gibbs : 4 chaînes × 5 500 dont 500 d'échauffement) | erreur § Q7 ; 25 à 50 ms (exact), 20 à 76 ms (Gibbs) |
| `HAND_AXIS_STEPS` | **25, 50, 100, 200, 500, 1 000, 2 000, 5 000, 10 000, …** (puis ×10 sur le motif 1-2-5) ; fonction pure `handAxisMax(position)` = plus petit pas ≥ max(position, 1) | choix de conception, sans mesure |
| `DENSITY_POINTS` (nouveau) | **101** points sur ]0 ; 1[ (abscisses i/102, i = 1…101) plus les limites 0 et 1 traitées à part (voir Pitfall 6) | densité mélange : 14 ms (1e5 états) à 38 ms (1e6 états) par rendu de six cartes, pour la main courante seulement |
| `LOG_CUT` (nouveau) | **40** : un état de poids relatif < e^−40 ≈ 4e−18 n'est pas sommé ; masse perdue ≤ états × 4e−18 ≤ 4e−12 au budget | accord avec la somme sans coupure : 0 à 3,5e−18 sur la moyenne |
| `QUANTILE_MASS_EPS` (nouveau) | **1e−13** : les composantes marginales de plus faible poids cumulé sont écartées avant le calcul d'un quantile | écart 4e−13 à 2e−12 par rapport à la bissection non élaguée |
| `JUMPS`, `LIVE_OBS_MAX`, `CREDIBLE_LEVEL` | 10 et 100, 500, 0,95 (verrouillés D-05, D-06, D-09) | — |

## Architecture Patterns

### System Architecture Diagram

```
graine (visible, SeedField) ─► deriveSeed(seed, tag) ─┬─ truth  (mulberry32) ─► tirage de J1 : 6 × Bêta par statistique d'ordre
                                                       ├─ deal   (mulberry32) ─► scripts de donnes étape 1 (position i = script i)
                                                       ├─ play   (mulberry32) ─► scripts de donnes étape 2 (DRAWS_PER_DEAL = 5)
                                                       └─ gibbs  (sfc32 ×4)   ─► chaînes (graine = f(graine de flux, indice de chaîne))

étape 1 : script i + J1 vrai + Nash ─► playScript ─► main jouée ─► OBSERVATION (c1 effacé si chemin 1 ou 4) ─┐
étape 2 : script j + J1 vrai + choix de l'apprenant ─► main jouée ─► OBSERVATION ───────────────────────────┤
                                                                                                            ▼
                     comptes par motif (60 cases, additifs) ──► statistiques suffisantes : comptes révélés + n1[c2], n4[c2]
                                                                                                            │
                                 états S1×S4 ≤ EXACT_BUDGET ? ─ oui ─► mélange exact : tables typeTable + passage à 2 balayages
                                         │                                      ─► marginales (m_c,x_c) ─► moyennes, quantiles, densités
                                         └ non ─► Gibbs : 4 chaînes (sfc32), statistiques seules, binomiales de Knuth
                                                        ─► états (m,x) visités ─► mélange Rao-Blackwell ─► moyennes, quantiles
                                                        ─► tirages bruts ─► histogramme 40 cases ; R-hat scindé ─► badge de précision
                                                                                                            │
 étape 2, avant chaque décision : posterior d'avant la main ─► 20 000 tirages (θ,φ) ─► V_a ─► moyenne + quantiles (sampled / gibbs)
                                                               constantes (−2, −1, +1, +2) ─► entiers exacts, aucun tirage
```

### Recommended Project Structure

```
kuhn_bayes/posterior.py          # REF-04 : statistiques suffisantes, posterior exact (Fraction), moyenne, CDF, quantile
tests/test_posterior.py          # propriétés + croisement avec gibbs() (prior uniforme)
scripts/export_fixtures.py       # + build_posterior() → web/tests/fixtures/posterior.json (+ EXPECTED_FILES dans fixtures.schema.test.ts)
web/src/core/posterior/
├── priors.ts        # les trois jeux de (a, b) entiers, D-17 ; source unique
├── special.ts       # lf, lBeta, betaCdf, betaPdf, quantile de mélange (Newton gardé)
├── stats.ts         # PatternCounts → statistiques suffisantes ; comptes d'occasions pour LIVE-10 ; jamais de c1 caché
├── mixture.ts       # typeTable, états, passage à 2 balayages, marginales, échantillonnage i.i.d. exact
├── gibbs.ts         # sfc32, gamma, beta, binomiale (Knuth), chaîne, états Rao-Blackwell, R-hat scindé
├── posterior.ts     # façade : posteriorAt(stats, prior, position) → { method, mean/lo/hi ×6, densité, composantes, diag }
├── actionValue.ts   # V_a (6 situations × 2 actions), constantes, statistiques par tirages
├── learning.ts      # indicateur LIVE-10 (alimenté / pas encore d'occasion / non appris)
└── session.ts       # tirage de J1 (truth), scripts étape 1 et 2, observation (efface c1), Nash sur les mêmes scripts
web/src/state/live.svelte.ts     # états, lots (batches.ts), cache par position, annulation
```

### Pattern 1 : le mélange agrégé en deux tables

**Quoi :** pour un jeu de mains, sur le chemin 1 (J2 couché face à une mise) la vraisemblance d'un candidat c est θ_c ; sur le chemin 4 (J1 couché après check puis mise de J2) elle est (1 − θ_c)(1 − φ_c). Les deux candidats sont les deux cartes différentes de celle de J2, équiprobables a priori (la donne est symétrique). Soit n1[c2] et n4[c2] les nombres de mains cachées de chaque type. Pour une affectation, m_c = nombre de mains du chemin 1 attribuées à c, x_c = nombre de mains du chemin 4 attribuées à c. La composante est le produit de Bêta :

- θ_c ~ Bêta(a_θc + oui_θc + m_c, b_θc + non_θc + x_c)
- φ_c ~ Bêta(a_φc + oui_φc, b_φc + non_φc + x_c)

et son poids est M1(m) · M4(x) · ∏_c B(·)·B(·), où M1(m) = Σ ∏_t C(n_t, k_t) sur les affectations qui donnent m (idem M4). B(a, b) = (a−1)!(b−1)!/(a+b−1)!, calculé en logarithmes par la table `lf`. φ_c ne dépend que de x_c.

**Quand l'utiliser :** tout posterior exact (étape 1 et début de l'étape 2). Le contrat d'interface appelle cela « agrégation par paires (u, v) » avec u_c = m_c, v_c = x_c.

**Exemple (extrait du spike, `lib.mjs` `typeTable` et `buildExact`) :**
```typescript
// n = [n0, n1, n2] mains cachées par carte de J2 ; candidats de la carte c2 : les deux autres cartes.
// 3 variables d'affectation (a, b, c) → 2 entiers libres (m0, m1) : la fibre est parcourue par c seulement.
for (let m0 = 0; m0 <= N; m0++) for (let m1 = 0; m0 + m1 <= N; m1++) {
  // b + c = m0 ; a - c = m1 - n2  →  a = m1 - n2 + c ; b = m0 - c
  const cLo = Math.max(0, m0 - n1, n2 - m1), cHi = Math.min(n2, m0, n0 + n2 - m1)
  if (cLo > cHi) continue                       // état inatteignable
  // lm = log Σ_c C(n0,a) C(n1,b) C(n2,c)  (log-somme-exp)
  // m2 = N - m0 - m1
}
// poids d'un état (i de la table 1, j de la table 4) : trois consultations de tables précalculées
// L_c[m][x] = lBeta(Aθc + m, Bθc + x) + lBeta(Aφc, Bφc + x)
lw = lm1[i] + lm4[j] + L0[m0*W4 + x0] + L1[m1*W4 + x1] + L2[m2*W4 + x2]
```

### Pattern 2 : deux passes sans stockage, marginales par carte

Passe 1 : maximum de `lw` (décalage de stabilité). Passe 2 : pour chaque état avec `lw − max ≥ −LOG_CUT`, `w = exp(lw − max)` s'ajoute à `W_c[m_c][x_c]` pour c = 0, 1, 2. Aucune composante n'est conservée : la mémoire est celle des tables (0,27 Mo à 1,0e6 états, `heapUsed` +1,0 Mo). Les marginales de θ_c sont les paires (m_c, x_c) de poids non nul ; celles de φ_c sont les x_c. Moyenne = Σ w · a/(a+b) ; quantile = Newton gardé sur la CDF du mélange élagué.

### Pattern 3 : échantillonnage i.i.d. exact du mélange (pour la valeur d'action)

N uniformes triés, un balayage unique des états avec somme cumulée, puis un tirage de Bêta par paramètre ; mélange aléatoire de l'ordre (les états sortent triés). 20 000 tirages : 25 à 50 ms de 1e4 à 5e6 états.

### Pattern 4 : Gibbs sur les statistiques, états conservés

Un balayage : pour chaque type caché t et ses deux candidats (u, v) : `k ~ Binomiale(n_t, q)` avec q = θ_u/(θ_u + θ_v) (chemin 1) ou q = (1−θ_u)(1−φ_u) / [(1−θ_u)(1−φ_u) + (1−θ_v)(1−φ_v)] (chemin 4) ; puis θ_c, φ_c ~ Bêta conditionnelles. Les mains d'un même type sont échangeables : une binomiale remplace n tirages. On **conserve (m_c, x_c)** de chaque balayage : c'est la matière du Rao-Blackwell (marginale de θ_c = mélange empirique de Bêta(A + m_c, B + x_c)). Départ de chaque chaîne : tirage uniforme sur [0, 1] (sur-dispersé, requis par R-hat). **Graine de chaîne = f(flux gibbs, indice de chaîne) et non de la main** : mêmes nombres aléatoires d'une main à l'autre, la bande varie plus doucement (rugosité de la borne de φ_R : 0,0018 contre 0,0034 avec une graine par main, exact : 0,0008).

### Pattern 5 : tout est fonction pure de la position

La main i de l'étape 1 est le script i du flux `deal` (préfixe stable : `drawScripts` de `core/match/script.ts` tire toujours 5 nombres par donne, donc « sauts = pas à pas »). Le posterior à la position k est une fonction de (flux, prior, k) : le résultat se met en cache par position, revenir en arrière ne recalcule rien et la méthode (exact/Gibbs) est une fonction de la position. Le nombre d'états est **monotone** (aucune violation sur 12 000 tests d'ajout d'une main cachée), donc le badge ne rebascule qu'une fois.

### Anti-Patterns to Avoid

- **Stocker les composantes** (tableau d'objets de 1e6 éléments) : la table `L` et les marginales suffisent ; le coût est la lecture de 3 tables.
- **Quantiles des tirages bruts de Gibbs pour les nombres affichés** : 3 à 5 fois plus d'erreur que Rao-Blackwell au même coût.
- **`mulberry32` pour les chaînes de Gibbs** : cycle unique de 2^32, voir § Q9.
- **Dériver la graine de Gibbs de la main** : bruit inutile sur la bande.
- **Boucle de Bernoulli pour les binomiales** : coût linéaire en le nombre de mains cachées.
- **Un état Svelte profond pour les résultats par main** (`$state` rend les tableaux réactifs en profondeur) : stocker les résultats dans un `Map` hors réactivité et ne publier que la position (leçon déjà notée en phase 3).

## Don't Hand-Roll

Aucune bibliothèque n'est disponible (aucun paquet autorisé). Ce tableau liste donc ce qui est **réutilisé dans le dépôt** et ce qu'il faut écrire en le validant contre un oracle.

| Problème | Ne pas refaire | Utiliser | Pourquoi |
|----------|----------------|----------|----------|
| Comptes par motif d'une main (60 cases, additifs) | un nouveau format de main | `countPatterns`, `patternEntries`, `EstHand` de `core/learn/patterns.ts` | lève une `RangeError` si une carte est donnée sur un chemin caché (garde MAR gratuite) ; n1[c2], n4[c2] sont des cases du vecteur |
| Scripts de donnes, nombres communs, gain de J2 | un nouveau simulateur | `drawScripts`, `playScript`, `DRAWS_PER_DEAL` = 5 de `core/match/script.ts` ; `cumulative` de `stats.ts` | le gain de Nash sur les mêmes donnes (D-15) est `playScript(vraiJ1, nash, script)` |
| Graine, dérivation de flux | un second mécanisme | `deriveSeed`, `fmix32`, `parseSeed`, `DEFAULT_SEED` de `core/rng.ts` | quatre étiquettes ASCII à ajouter à `STREAM_TAGS` |
| Valeur exacte d'une action à CPD fixée | une troisième implémentation | la logique de `calculator.ts` (phase 1) ; la forme close de V_a (§ Q7) a été croisée avec `action_values` de Python à 7e−16 sur 40 CPD × 6 situations | seule la moyenne/quantile sous le posterior est nouvelle |
| Calcul par lots interruptibles | un `setTimeout` maison | `runBatches`, `browserBatchIo`, `BATCH_BUDGET_MS = 25` de `state/batches.ts` | une étape = une main, annulation entre deux lots |
| Affichage des nombres | un formateur | `Flt`, `FltInterval`, `Frac`, `formatFloat` (+ `formatLevel` à ajouter) | gardes statiques existantes |

**Key insight :** l'exactitude se joue dans trois fonctions numériques (log-factorielle, Bêta régularisée, quantile de mélange). Chacune a été validée contre un oracle indépendant (binomiale finie, `Fraction`, intégration) : les tests du plan doivent rejouer ces mêmes comparaisons, pas des valeurs recopiées du moteur.

## Résultats mesurés

### Q1 : taille du mélange (`[VERIFIED: spike a_counts.mjs, a_policies.mjs]`, 300 graines, J1 tiré de la loi de génération, J2 = `NASH_P2`)

Citation du contrat (`kuhn_bayes/model.py:52-55`) : `call={"V": Fraction(0), "D": Fraction(1, 3), "R": Fraction(1)}`, `bet={"V": Fraction(1, 3), "D": Fraction(0), "R": Fraction(1)}`. Conséquence : J2 Nash ne se couche jamais avec R face à une mise et ne mise jamais avec D après un check, donc n1["R"] = n4["D"] = 0 : **deux types par chemin, aucune agrégation possible** (l'application (a, b) → (m0, m1) est injective).

| Mains | Cachées chemin 1 / chemin 4 (médiane) | États agrégés = produit ∏(n_t+1) : médiane | p90 | max |
|-------|---------------------------------------|---------------------------------------------|-----|-----|
| 50 | 15 / 7 | 720 | 2 160 | 5 390 |
| 100 | 31 / 15 | 7 260 | 22 680 | 58 368 |
| 150 | 47 / 23 | 31 768 | 88 704 | 181 424 |
| 200 | 63 / 31 | 94 500 | 255 780 | 450 984 |
| 300 | 94 / 47 | 445 284 | 1,12e6 | 2,40e6 |
| 500 | 156 / 80 | 3,34e6 | 8,27e6 | 1,74e7 |

Autres J2 (étape 2), états agrégés médians à n = 50 / 100 / 200 / 300 / 500 (`a_policies.mjs`) :

| Politique de J2 | 50 | 100 | 200 | 300 | 500 | Agrégation vs ∏(n_t+1) à 500 |
|-----------------|----|-----|-----|-----|-----|-----|
| Nash | 7,2e2 | 7,3e3 | 8,6e4 | 3,8e5 | 2,8e6 | ×1 |
| Uniforme (1/2 partout) | 1,0e3 | 1,2e4 | 2,0e5 | 1,1e6 | 8,1e6 | ×69 (5,6e8) |
| Serré (suit et mise seulement avec R) | 7,0e2 | 5,1e3 | 3,7e4 | 1,2e5 | 5,6e5 | ×1 |
| Se couche toujours, mise toujours | 1,5e4 | 2,1e5 | 3,5e6 | 1,7e7 | 1,3e8 | ×280 (3,7e10) |
| Ne mise jamais | 70 | 2,5e2 | 9,9e2 | 2,1e3 | 6,0e3 | ×1 |

L'agrégation par (m, x) n'est donc décisive que pour un J2 humain qui produit les six types cachés. Cas de test construit à la main (trois types par chemin) : 1 728 composantes non agrégées, 720 agrégées, mêmes moyennes et quantiles que la force brute Python à 1e−14.

### Q2 : coût du posterior exact (`[VERIFIED: spike l_table.mjs, d_play.mjs]`, Node 24 / V8, meilleur de 3)

Pire cas à six types cachés (J2 se couche toujours et mise toujours) :

| Main | États agrégés | Construction (2 passes) | 6 moyennes + 12 quantiles | 6 densités × 121 points | 20 000 tirages i.i.d. |
|------|---------------|--------------------------|----------------------------|--------------------------|------------------------|
| 45 | 1,1e4 | 0,7 ms | 2,0 ms | 4,9 ms | 27 ms |
| 79 | 1,0e5 | 5,3 ms | 5,8 ms | 13,6 ms | 26 ms |
| 116 | 5,3e5 | 24,7 ms | 11,2 ms | 32 ms | 34 ms |
| 136 | 1,0e6 | 39,6 ms | 11,2 ms | 38 ms | 46 ms |
| 217 | 5,0e6 | 117 ms | 19 ms | 70 ms | 95 ms |
| 303 | 2,0e7 | 485 ms | 37 ms | 97 ms | 312 ms |

Parcours complet de 500 mains une par une sous Nash, graine par graine (calcul de toutes les positions, cache froid), par budget :

| `EXACT_BUDGET` | Main de bascule (3 graines) | Total 500 mains | Pire main exacte | Pire saut de +100 mains |
|----------------|------------------------------|------------------|------------------|--------------------------|
| 1e5 | 188 à 240 | 6,9 à 7,9 s | 24 ms | 2,3 à 2,8 s |
| 2,5e5 | 245 à 296 | 7,3 à 7,6 s | 48 ms | 2,4 à 2,7 s |
| 5e5 | 304 à 360 | 7,5 à 7,8 s | 98 ms | 2,7 à 2,9 s |
| **1e6** | **364 à 397** | **8,5 à 8,9 s** | **96 ms** | **3,3 à 3,8 s** |
| 2e6 | 436 à jamais | 11,9 à 15,2 s | 134 ms | 5,4 à 8,4 s |
| aucune limite | jamais | 14,3 à 19,5 s | 198 ms | 6,9 à 10,8 s |

Choix : 1e6. Le coût d'un saut est de l'ordre de la seconde quel que soit le budget, parce que le résumé (quantiles) et Gibbs dominent. Facteur de ralentissement d'un téléphone : non mesuré `[ASSUMED]` ×3 à ×5 ; si le test de non-gel échoue sur téléphone, abaisser à 2,5e5 (même contrat d'interface, la constante est exportée).

**Définition de `{m}` pour `live.method.exact.line`** : le nombre d'états agrégés S1 × S4 du moment (avant coupure `LOG_CUT`). **Calcul de S1, S4 sans énumération complète** : une table `typeTable` coûte O(N² · n_t) ; pour décider exact/Gibbs avant de payer, calculer d'abord la taille seule (O(N²) en testant `cLo ≤ cHi`) et sortir dès que S1 ou S4 dépasse le budget (travail borné par le budget). Sinon, une partie de plusieurs milliers de mains paierait un O(N³) inutile.

### Q3 : exactitude numérique du moteur exact (`[VERIFIED: spike t1.mjs, t6.mjs, t8.mjs, t9.mjs]`)

| Comparaison | Écart maximal |
|-------------|---------------|
| Moteur JS agrégé contre force brute JS non agrégée (moyennes, n = 40) | 0 sur dix chiffres |
| Moteur JS contre `Fraction` de Python, 28 jeux (12 + 9 + 3 + 4, jusqu'à 1,1e4 composantes, trois priors) : moyennes | 1,4e−15 (à 8e−15 pour le prior « trop confiant ») |
| idem, quantiles à 2,5 % et 97,5 % (bissection flottante de Python, sur les 24 jeux les plus petits) | 1,6e−14 |
| idem, CDF en 1/2 | 1,6e−15 à 9,3e−15 |
| Nombre d'états du JS contre nombre de composantes distinctes de Python | égaux sur les 28 jeux |
| Moteur exact (1,1e7 états) contre Gibbs de référence 8 × 58 000 balayages | moyenne 2,7e−4, quantile 2,4e−4 (niveau de l'erreur Monte Carlo du Gibbs) |
| `gibbs()` de Python (a = b = 1) contre le mélange exact Python (60 mains, 11 000 tirages) | moyenne 0,004 au pire, quantile 0,011 au pire (φ_R, queue basse) |

### Q4 : Gibbs, précision et bords (`[VERIFIED: spike b_acc.mjs, b_rb.mjs, c_edge.mjs, c_long.mjs, c_huge.mjs]`)

Erreur absolue sur un quantile (maximum des deux bornes) contre le calcul exact, 40 jeux par taille, 4 chaînes :

| Réglage (chaînes, balayages, échauffement) | Tirages bruts p95 (n = 10 / 100 / 250) | **Rao-Blackwell p95** | RB, pire cas observé |
|----------------------------------------------|-------------------------------------------|------------------------|-----------------------|
| 4 × 500, 100 | 0,033 / 0,021 / 0,018 | 0,004 / 0,005 / 0,008 | 0,025 |
| **4 × 1 000, 200 (retenu : 1 200 balayages)** | 0,021 / 0,014 / 0,013 | **0,003 / 0,004 / 0,004** | **0,013** |
| 4 × 2 500, 250 | 0,013 / 0,008 / 0,009 | 0,002 / 0,002 / 0,003 | 0,008 |

**Près des bords** (J1 de Nash : θ_D = 0, θ_V = 1/6, φ_V = 0, φ_R = 1 ; J1 aux valeurs extrêmes de la loi Bêta : θ_V = 0,005, φ_R = 0,995 ; bluffeur ; milieu ; trois priors ; n = 30, 100, 300 ; 12 jeux par cas = 432 comparaisons) : erreur Rao-Blackwell maximale 0,018 (cas « milieu », prior uniforme, n = 300, φ_D), **aucune chaîne collée à un bord**, R-hat scindé maximal 1,010. Avec le prior « trop confiant », erreur ≤ 0,003. Aucun défaut de mélange près de φ_R = 1 ou θ_D = 0 : les mains cachées de type « J1 couché après check puis mise » gardent une probabilité positive d'être attribuées à R tant que φ_R < 1 dans la chaîne, et les lois a posteriori restent à support plein.

**Longues parties** (Gibbs contre une référence 8 × 40 000 balayages) : erreur de quantile ≤ 0,005 à 500, 2 000 et 5 000 mains ; ≤ 0,001 à 20 000 et 50 000 mains. Coût de 4 × 1 200 balayages : 17 ms (n = 500), 40 ms (2 000), 67 ms (5 000), 50 à 82 ms (20 000), 89 ms (50 000), plus 1 à 7 ms pour le mélange Rao-Blackwell. **Le coût par main dépend peu de la longueur de la partie** (binomiale de Knuth), conformément à D-19 ; avec une boucle de Bernoulli il serait de 310 µs par balayage à 20 000 mains, contre 10 à 17 µs avec la scission de Knuth (18 à 30 fois plus). Le mélange lent de φ_R apparaît dans l'ESS (415 sur 4 000 à 5 000 mains contre 1 208 à 500), pas dans les quantiles Rao-Blackwell.

**Tirage de Bêta et de binomiale** : `binom` de Knuth (`while (n > 40)` : `x ~ Bêta(1 + n/2, …)` puis récursion) vérifié par χ² (z de −1 à 0,9 pour cinq couples (n, q), 2 000 000 tirages chacun) et Marsaglia-Tsang par Kolmogorov-Smirnov (D ≤ 0,003 < 0,0036 au seuil de 1 %) pour Bêta(1,1), (1,19), (19,1), (3,7), (60,40). Une comparaison à 2,54 σ observée une seule fois à (500, 0,9) est repassée à −0,89 σ avec une autre graine.

### Q5 : R-hat (`[VERIFIED: spike g_rhat.mjs, c_edge.mjs, b_acc.mjs]`)

R-hat de Gelman-Rubin scindé (chaque chaîne coupée en deux moitiés, 8 séquences pour 4 chaînes), maximum sur les six paramètres. Avec les réglages retenus (4 × 1 200, échauffement 200) : médiane 1,0065, p90 1,013, maximum 1,018 (30 répétitions, prior uniforme, n = 300) ; maximum observé sur les comparaisons de Q4 : 1,016, et 1,018 dans le test ci-dessus ; à 5 000 mains, un cas à 1,0108 et un cas à 1,015 (n = 20 000, J2 « se couche toujours »). Part des exécutions au-dessus d'un seuil :

| Réglage | > 1,01 | > 1,05 |
|---------|--------|--------|
| 4 × 40, sans échauffement | 100 % | 83 % |
| 4 × 200, sans échauffement | 97 % | 17 % |
| 4 × 400, sans échauffement | 60 % | 0 % |
| **4 × 1 200, échauffement 200** | **13 %** | **0 %** |
| 4 × 3 000, échauffement 500 | 0 % | 0 % |

`[CITED: avehtari.github.io/rhat_ess/rhat_ess.html]` : à la convergence, R-hat ≤ 1,01 sur des chaînes scindées rank-normalisées. La variante classique implémentée ici n'est pas la variante rank-normalisée, et 1,01 donnerait 13 % de fausses alertes au réglage retenu ; **recommandation `DIAG_MAX` = 1,05** (aucune fausse alerte mesurée, 83 % de détection d'un calcul de 40 balayages). C'est un choix à confirmer (A1). La phrase `live.method.diag` affiche la valeur maximale ; `live.col.diag` affiche la valeur par paramètre.

### Q6 : calibration des intervalles par simulation (`[VERIFIED: spike e_calib.mjs, h_learn.mjs, k_edge.mjs]`)

J1 tiré de la loi de génération, J2 = Nash, calcul exact, intervalle équiqueue à 95 %. Couverture = part des jeux où la vraie valeur est dans l'intervalle. Ordre : θ_V, θ_D, θ_R, φ_V, φ_D, φ_R.

| Prior | n | Couverture (six paramètres) | Test d'uniformité de la PIT (χ², 9 d.d.l., seuil 1 % = 21,7) |
|-------|---|------------------------------|------|
| **Loi de génération** | 10 (1 500 jeux) | 0,943 0,949 0,949 0,941 0,952 0,950 | max 13,8 |
| | 30 (1 500) | 0,954 0,950 0,949 0,949 0,951 0,953 | max 11,1 |
| | 100 (1 000) | 0,953 0,952 0,956 0,947 0,954 0,952 | max 11,3 |
| | 250 (400) | 0,950 0,915 0,950 0,965 0,958 0,932 | max 9,8 (erreur type 0,011) |
| Uniforme | 10 | 0,933 0,974 0,924 0,927 0,987 0,916 | jusqu'à 1 068 (non calibré) |
| | 100 | 0,950 0,957 0,947 0,943 0,969 0,914 | jusqu'à 566 |
| Trop confiant | 10 | **0,467 0,103 0,454 0,452 0,100 0,419** | > 5 000 |
| | 100 | 0,662 0,240 0,597 0,612 0,168 0,402 | > 2 000 |
| | 250 | 0,795 0,378 0,693 0,780 0,265 0,388 | > 400 |

**Le prior bien spécifié est calibré** : `live.reveal.expect.spec` (« en manquer un de temps en temps n'est pas un bogue ») est exact. Le prior « trop confiant » est aussi faux que l'écrit `live.prior.wrong.why` : la couverture de θ_D et φ_D à 250 mains est 0,38 et 0,27.

**Correction d'une conviction fausse** (erreur médiane |moyenne − vraie valeur|, prior « trop confiant », n = 0 / 30 / 100 / 250 / 500) : θ_D 0,48 / 0,36 / 0,22 / 0,13 / 0,08 ; φ_D 0,49 / 0,44 / 0,33 / 0,23 / 0,17 ; **φ_R 0,14 / 0,14 / 0,14 / 0,14 / 0,14 (jamais corrigé)** ; θ_V et φ_V 0,17 et 0,08 à 0 main, 0,02 et 0,03 à 500. Avec la loi de génération : θ_R 0,16 → 0,018, φ_R 0,17 → 0,13.

**Taux de manque conditionnel au bord** (prior bien spécifié, vraie valeur dans la queue de 2 % de sa loi Bêta, 300 jeux par cas) : à n = 30 / 100 / 250 : φ_R > 0,98 → 0,44 / 0,42 / 0,42 ; θ_R > 0,98 → 0,17 / 0,09 / 0,06 ; θ_V < 0,02 → 0,21 / 0,15 / 0,08 ; φ_V < 0,02 → 0,25 / 0,18 / 0,11. Un tirage de J1 au bord, **probable pour φ_R** (5,9 % des tirages de Bêta(3, 1) dépassent 0,98), est donc manqué par l'intervalle presque une fois sur deux, sans bogue : le calibrage est moyen, pas conditionnel. `live.reveal.edge` doit rester vrai et ne pas promettre « 1 fois sur 20 » dans ce cas.

### Q7 : valeur d'une action (D-18) (`[VERIFIED: spike t5.mjs, f_ev.mjs, f_ev2.mjs]`)

Forme close (J2 de carte c2, J1 a joué a1), candidats c de J1 = les deux cartes ≠ c2, gain de J2 face à c : s = +1 si c2 > c sinon −1 (valet < dame < roi) :

- **après mise** : `suit` = Σ_c [θ_c / Σθ] · 2s_c ; `couche` = −1 (constante).
- **après check** : poids (1 − θ_c)/Σ(1 − θ) ; `check` = Σ_c p_c · s_c ; `mise` = Σ_c p_c [φ_c · 2s_c + (1 − φ_c) · 1].

Croisée avec `action_values` de `kuhn_bayes/decision.py` (ordre `suit, couche` après mise ; `check, mise` après check) sur 40 CPD × 6 situations : écart maximal 7,2e−16.

**Constantes** : (V, mise) : `suit` = −2, `couche` = −1 ; (D, mise) : `couche` = −1 ; (R, mise) : `suit` = +2, `couche` = −1 ; (V, check) : `check` = −1 ; (R, check) : `check` = +1. Soit **7 valeurs sur 12** indépendantes du posterior. Les cinq autres dépendent de 2 à 4 paramètres.

**Méthode** : pas de forme close pour la moyenne ni pour les quantiles sous un mélange (rapports de Bêta couplés par les composantes) ; `EV_METHOD` = tirages. Erreur contre une référence de 1 à 2 millions de tirages exacts (cinq valeurs non constantes, 30 répétitions) :

| N tirages | n = 0 : moyenne p95 / quantile p95 | n = 100 : moyenne p95 / quantile p95 | n = 250 : moyenne p95 / quantile p95 |
|-----------|--------------------------------------|----------------------------------------|----------------------------------------|
| 5 000 | 0,013 / 0,039 | 0,007 / 0,022 | 0,006 / 0,018 |
| 10 000 | 0,008 / 0,026 | 0,005 / 0,014 | 0,004 / 0,011 |
| **20 000** | **0,006–0,007 / 0,020–0,024** | **0,004 / 0,010–0,012** | **0,002 / 0,008** |
| 50 000 | 0,005 / 0,017 | 0,003 / 0,007 | — |

Avec des tirages de Gibbs à n = 250 : 4 × 1 000 → quantile p95 0,015 ; 4 × 5 000 → 0,011 (76 ms). Recommandation : **`EV_DRAWS` = 20 000, affichage à 2 décimales** (le troisième chiffre n'est pas fiable), mêmes tirages pour les deux actions d'une décision, graine fixée par (flux, indice de chaîne), donc les valeurs sont déterministes et ne scintillent pas d'une main à l'autre. Moyenne et intervalle viennent **des mêmes tirages**, comme l'exige D-18.

**Méthode renvoyée avec chaque nombre** : posterior exact → `sampled` ; posterior approché → `gibbs` ; constante → `exact` sans aucun tirage (affichable comme `Frac`, voir Open Question 2).

### Q8 : apprenabilité (D-04) et indicateur LIVE-10 (`[VERIFIED: spike h_learn.mjs]`)

Probabilité par main qu'une main illustre φ_c (J1 de carte c a checké, J2 de carte ≠ c a misé après le check, Nash) : (1/6)(1 − θ_c)·∑_{c2≠c} bet2[c2] avec bet2 = (1/3, 0, 1) donc 1 pour V (via R), 4/3 pour D (via V et R), **1/3 pour R (via V seulement)**. Avec la moyenne de la loi de génération (θ_R = 3/4) : φ_R, 0,014 par main, soit ≈ 1,4 pour 100 mains et ≈ 7 pour 500.

Mesure (médiane sur 80 J1 tirés, prior bien spécifié) : « occasions » au sens du contrat (J2 a misé après check avec une carte ≠ c) pour (V, D, R) : 20, 24, 4 à 100 mains ; 51, 62, 10 à 250 ; 103, 125, 22 à 500. **Observations de φ_c avec carte montrée** : 2, 5, 1 à 100 mains ; 5, 12, 2 à 250 ; 8, 24, 5 à 500. Largeur moyenne de l'intervalle de φ_R : 0,654 (100), 0,613 (250), 0,551 (500) contre 0,699 pour le prior seul.

**Conclusion sur D-04** : vrai au sens strict (les six paramètres reçoivent des données sous Nash), mais φ_R n'est pratiquement pas appris en 500 mains. L'état « alimenté » de la table du contrat ne dit pas cela. Il est calculable **sans lire la carte cachée** : comptes révélés φ_c (`oui + non`) et occasions cachées (n4[c2] pour c2 ≠ c) sont des cases du vecteur de motifs. **Recommandation : afficher ces deux effectifs dans la cellule d'apprentissage** (phrase `live.learn.unfed.long` inchangée).

Sans donnée φ (J2 qui ne mise jamais après un check) : N4 = 0 et plus aucune main du chemin 3, donc φ_c garde exactement sa loi a priori ; la moyenne a posteriori de φ_c vaut a/(a+b) à l'arrondi flottant près : test direct de l'indicateur « non appris ».

### Q9 : flux aléatoires (`[VERIFIED: spike j_overlap.mjs, t4.mjs]`)

`STREAM_TAGS` actuel (`web/src/core/rng.ts:41`) : `{ history: 0x68697374, match: 0x6d617463, reps: 0x72657073 }`, construit par `deriveSeed` (bijection de `fmix32`) sur `mulberry32`. Position d'une graine sur le cycle de 2^32 : `seed × inverse(0x6d2b79f5) mod 2^32` ; deux flux se recouvrent quand l'écart de position est inférieur à la longueur consommée. Part des graines avec recouvrement entre `truth` (64 nombres), `deal` (2 500 = 500 × `DRAWS_PER_DEAL`, `script.ts:27`) et `play` :

| Longueur de `play` | Part des graines (200 000 graines) | Attendu |
|--------------------|-------------------------------------|---------|
| 50 000 (10 000 donnes) | 0,003 % | 0,0024 % |
| 500 000 | 0,026 % | 0,023 % |
| 5 000 000 | 0,244 % | 0,233 % |

Tags ASCII : `truth` = 0x74727574 (« trut »), `deal` = 0x6465616c, `play` = 0x706c6179, `gibbs` = 0x67696262 (« gibb »). **Recommandation** : `truth`, `deal`, `play` sur `mulberry32` (recouvrement négligeable, à documenter comme « flux distincts », pas « indépendants », ainsi que le demande IN-01) ; **les chaînes de Gibbs sur `sfc32`** (128 bits d'état, graines `fmix32(graineDeChaîne)`, `fmix32(graine ^ constante)`…, 15 sorties jetées) : une chaîne de 1 200 balayages consomme 1,1e5 (n = 100) à 2,5e5 (n = 5 000) nombres (95 à 212 par balayage, mesuré), 4 chaînes sur mulberry32 se recouvriraient pour ≈ 0,05 % des graines et corrèleraient des chaînes censées être indépendantes (R-hat artificiellement bon).

**Tirage de J1 (`truth`)** : Bêta(a, b) entiers = a-ième plus petite de (a + b − 1) uniformes. Pour la loi de génération (a + b = 4), trois uniformes par paramètre, consommation fixe de 18 nombres, aucun rejet : plus simple et reproductible que Marsaglia-Tsang. La vraie valeur est un flottant (`Flt` sous `live.truth.kind`).

## Référence Python (REF-04) et fixture

**Module `kuhn_bayes/posterior.py`** (stdlib, `Fraction`), prototype écrit et exécuté cette session (`scratchpad/spike04/exact_posterior.py`) :

```python
PRIORS = {  # ordre theta_V, theta_D, theta_R, phi_V, phi_D, phi_R ; noms de decision.PARAMETER_NAMES
    "spec":  ((1, 3), (2, 2), (3, 1), (1, 3), (2, 2), (3, 1)),
    "flat":  ((1, 1),) * 6,
    "wrong": ((1, 19), (1, 19), (19, 1), (1, 19), (1, 19), (19, 1)),
}
def sufficient(hands):   # ne lit c1 que sur les mains révélées (MAR)
def exact_posterior(hands, prior):   # force brute sur ∏(n_t+1) affectations, dict {(six paires (a,b)): poids Fraction}
def mean(comps, p) -> Fraction       # exacte
def beta_cdf_exact(x: Fraction, a, b) -> Fraction   # Σ_{j=a}^{a+b-1} C(a+b-1, j) x^j (1-x)^(a+b-1-j)
def quantile(comps, p, q) -> float   # bissection flottante sur les poids exacts
```

Cet oracle est **indépendant** de l'algorithme TypeScript (force brute et `dict` contre convolution à deux tables). Mesure : 12 enregistrements (4 jeux × 3 priors) en 6,5 s avec des quantiles flottants ; des quantiles en `Fraction` dépassaient 100 s et sont à proscrire. Pour que `--check` reste rapide, **fixer les jeux de la fixture à ≤ 2 000 composantes** et ne mettre en `Fraction` que les moyennes (rationnels exacts, `frac()` de `export_fixtures.py`) et la CDF en 1/2 ; les quantiles se calculent en flottant.

**Contenu proposé de `web/tests/fixtures/posterior.json`** (`schema: 1`, `generator: scripts/export_fixtures.py`, aucun champ interdit par `fixtures.schema.test.ts`) :
- 6 à 8 jeux : trois jeux simulés sous Nash (`simulate`), un jeu à six types construit à la main (`n1 = (3,2,3)`, `n4 = (2,3,2)` : 1 728 → 720 composantes), un jeu sans main cachée (une composante), un jeu où J2 ne mise jamais après un check (φ = prior), un jeu au bord (J1 de Nash).
- pour chaque jeu et chacun des trois priors : `components` (non agrégé / agrégé), moyennes en `Fraction`, CDF en 1/2 en `Fraction`, quantiles 2,5 % et 97,5 % flottants.
- `hands` avec `c1: null` aux mains cachées (même schéma que `datasets.json`).
- valeur d'action : deux CPD fixes par situation (rationnels, croisement avec la fonction de valeur) ; pour la valeur sous le posterior, Python tire N = 400 000 CPD du mélange avec `random.Random(graine)` et enregistre moyenne, quantiles **et son erreur type** : la comparaison TS est **statistique** (|écart| ≤ 4·√(σ²_py + σ²_ts)), « jamais bit à bit entre deux PRNG » (UI-SPEC).
- **Gibbs** : validé en TS contre l'oracle exact de la fixture, avec tolérance statistique ; `gibbs()` de Python reste inchangé (prior commun a = b ; sa concordance avec l'oracle exact est testée côté Python avec le prior uniforme).

Tests Python à ajouter (`tests/test_posterior.py`, `unittest`) : les poids somment à 1 ; l'agrégé égale le non agrégé ; sans main cachée, le posterior est le produit de Bêta attendu ; sans donnée φ, φ_c = prior exactement ; permuter les mains ne change rien ; accord de `gibbs()` (uniforme) avec le mélange exact à ± 0,02 pour une graine fixe ; **test MAR** : `exact_posterior` ne lit que `c1` des mains révélées (on passe des mains dont les `c1` cachés sont absents par construction).

## Common Pitfalls

### Pitfall 1 : trier des nombres avec `Array.prototype.sort()` sans comparateur
**What goes wrong :** tri lexicographique (« 1e-05 » avant « 0,003 ») : un test Kolmogorov-Smirnov a rendu D = 0,99998 pour une Bêta(1, 19) pendant ce spike.
**How to avoid :** `Float64Array.from(x).sort()` (tri numérique) ou comparateur explicite, partout (quantiles empiriques, tirages triés).
**Warning signs :** quantile hors de [0 ; 1] ordonné, médiane absurde sur de petites valeurs.

### Pitfall 2 : l'agrégation ne réduit rien sous Nash
**What goes wrong :** un plan qui compte sur « agrégation par paires (u, v) pour tenir l'étape 1 » se trompe : sous `NASH_P2`, les types cachés sont 2 + 2 et la bijection est directe. Le gain n'existe qu'à l'étape 2 (×2,4 sur le cas à six types, ×14 à 100 mains pour un J2 qui se couche toujours).
**How to avoid :** ne pas inventer de seuil par l'agrégation ; tester les deux régimes ; le budget s'applique au produit S1 × S4 agrégé.

### Pitfall 3 : sept valeurs d'action sont constantes
**What goes wrong :** afficher « ≈ −1,00 » avec une marque « par tirages » et un intervalle de largeur nulle sur une valeur qui ne dépend pas du posterior ; ou, pire, produire un intervalle élargi par l'erreur Monte Carlo.
**How to avoid :** le moteur renvoie les constantes comme entiers exacts (`kind: 'constant'`) sans tirage ; seuls les cinq autres sont `sampled` / `gibbs`. Tester que `lo = hi = mean` exactement pour les constantes.

### Pitfall 4 : `mulberry32` pour les chaînes de Gibbs
**What goes wrong :** recouvrement de flux (≈ 0,05 % des graines) entre chaînes censées être indépendantes ; le R-hat devient artificiellement bon.
**How to avoid :** `sfc32` pour Gibbs, tag `gibbs`, graine de chaîne = `deriveSeed(graineGibbs, indice)`.

### Pitfall 5 : un quantile d'un mélange sans garde
**What goes wrong :** Newton seul sort de [0 ; 1] ou boucle près des queues ; `betaCdf` demande des paramètres entiers ≥ 1 pour `lBeta` (table).
**How to avoid :** Newton avec bracket [lo, hi] et repli sur la bissection (implémenté dans `mixQuantileFast`), départ par l'approximation normale du mélange, borne de 60 itérations, critère |F − p| < 1e−14.

### Pitfall 6 : la densité d'une Bêta aux bords
**What goes wrong :** Bêta(1, b) vaut b en 0 et Bêta(a, 1) vaut a en 1 (densité finie non nulle) ; une fonction de densité qui renvoie 0 hors de ]0 ; 1[ dessine une courbe qui tombe à 0 aux extrémités pour le prior Bêta(1, 3).
**How to avoid :** pour `betaPdf(0)` et `betaPdf(1)`, appliquer les limites (a = 1 → 1/B(1, b) ; b = 1 → 1/B(a, 1) ; sinon 0) ; l'abscisse du graphique inclut 0 et 1.

### Pitfall 7 : l'histogramme de Gibbs n'est pas l'estimateur des nombres
**What goes wrong :** une barre d'intervalle calculée sur les quantiles des tirages bruts ne tombe pas sur l'estimateur Rao-Blackwell affiché dans la table ; deux sources pour le même nombre.
**How to avoid :** une seule source par nombre : moyenne, bornes, largeur viennent du mélange Rao-Blackwell ; l'histogramme est un dessin des tirages bruts, sa légende dit « histogramme » ; la table est l'équivalent accessible des nombres, pas de l'histogramme (le contrat le dit déjà : « points non tabulés »).

### Pitfall 8 : le gain « exact » espéré de l'apprenant trahirait J1
Conforme au contrat (« Aucun gain exact espéré n'est affiché avant la révélation ») : ne jamais calculer l'espérance d'une décision sous la vraie CPD dans l'interface ; seuls `playScript` et les gains entiers sortent du moteur de session.

### Pitfall 9 : garde « somme nulle » dans Gibbs
Si θ_u + θ_v vaut exactement 0 (sous-dépassement de Gamma), `q` est NaN et `binomial` boucle ou renvoie n'importe quoi. Un `NaN` ne doit jamais se transformer en 0 : le moteur lève une erreur typée (`status: 'bug'`) que le store convertit en `live.err.compute`, comme `em()` le fait pour une baisse de log-vraisemblance.

## Code Examples

### Passage à deux balayages (source : spike `lib.mjs`, `buildExact`)
```typescript
// Passe 1 : mx = max des log-poids. Passe 2 : accumuler les marginales ; aucune composante n'est stockée.
for (let i = 0; i < S1; i++) {
  const a0 = m0[i] * W4, a1 = m1[i] * W4, a2 = m2[i] * W4, base = lm1[i] - mx
  for (let j = 0; j < S4; j++) {
    const lw = base + lm4[j] + L0[a0 + x0[j]] + L1[a1 + x1[j]] + L2[a2 + x2[j]]
    if (lw < -LOG_CUT) continue
    const w = Math.exp(lw); Z += w
    W[0][a0 + x0[j]] += w; W[1][a1 + x1[j]] += w; W[2][a2 + x2[j]] += w
  }
}
```

### Binomiale par scission en Bêta (Knuth, TAOCP 3.4.1 exercice 27) ; `[ASSUMED: nom de l'algorithme de mémoire]`, vérifiée par χ² cette session
```typescript
function binomial(n: number, q: number): number {
  let k = 0
  while (n > 40) {
    const a = 1 + (n >> 1), b = 1 + n - a
    const x = beta(a, b)
    if (x >= q) { n = a - 1; q = q / x } else { k += a; n = b - 1; q = (q - x) / (1 - x) }
  }
  for (let i = 0; i < n; i++) if (rng.next() < q) k++
  return k
}
```

### Un balayage de Gibbs et ses états Rao-Blackwell
```typescript
const cand = [[1, 2], [0, 2], [0, 1]] // candidats de J1 quand J2 tient la carte c2
for (let c2 = 0; c2 < 3; c2++) {
  const [u, v] = cand[c2]
  if (n1[c2] > 0) { const k = binomial(n1[c2], th[u] / (th[u] + th[v])); m[u] += k; m[v] += n1[c2] - k }
  if (n4[c2] > 0) {
    const lu = (1 - th[u]) * (1 - ph[u]), lv = (1 - th[v]) * (1 - ph[v])
    const k = binomial(n4[c2], lu / (lu + lv)); x[u] += k; x[v] += n4[c2] - k
  }
}
for (let c = 0; c < 3; c++) { th[c] = beta(thA[c] + m[c], thB[c] + x[c]); ph[c] = beta(phA[c], phB[c] + x[c]) }
// états conservés : (m[c], x[c]) → marginale de θ_c = moyenne des Bêta(thA[c]+m, thB[c]+x) ; φ_c : Bêta(phA[c], phB[c]+x)
```

### R-hat scindé
```typescript
// chaînes : K séquences de longueur 2h (chacune coupée en deux moitiés) ; W = variance intra moyenne ; B = n × variance inter
rhat = Math.sqrt(((n - 1) / n * W + B / n) / W)   // n = longueur d'une moitié ; maximum sur les six paramètres
```

### Tirage exact de Bêta(a, b) entiers (loi de génération) : statistique d'ordre
```typescript
function betaOrder(a: number, b: number, rng: Rng): number {
  const n = a + b - 1                         // a-ième plus petite de n uniformes ; n ≤ 3 pour D-17 (a + b = 4)
  const u = Array.from({ length: n }, () => rng.next()).sort((p, q) => p - q)
  return u[a - 1]!
}
```

## State of the Art

| Ancienne approche | Approche retenue | Impact |
|-------------------|------------------|--------|
| Quantiles empiriques des tirages de Gibbs | Mélange de Bêta conditionnelles (Rao-Blackwell) sur les états (m, x) | 3 à 5 fois moins d'erreur au même coût |
| Binomiale par n tirages de Bernoulli | Scission en Bêta (Knuth), O(log n) | Coût par main indépendant de la longueur de la partie (D-19) |
| Générateur 32 bits pour tout | `sfc32` pour les longues séquences | Pas de recouvrement entre chaînes |
| Estimation de densité par noyau (Gibbs) | Histogramme à cases fixes (40) pour le dessin | Aucun débordement hors de [0 ; 1] ; les nombres viennent du Rao-Blackwell |

**Obsolète pour cette phase :** l'ordre de grandeur « ~1e5 composantes » de la ROADMAP (le coût par état est 20 à 50 ns, le budget pratique est 10× plus grand) ; l'ARCHITECTURE mesurait 1 500 composantes pour 25 mains cachées en « 2 s de Python non optimisé », sans l'agrégation à deux tables ni le TS.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `DIAG_MAX` = 1,05 (R-hat scindé classique, 4 chaînes, 1 200 balayages) est le bon seuil d'affichage ; 1,01 (recommandation de la littérature pour R-hat rank-normalisé) donnerait 13 % de fausses alertes à ce réglage | Constantes résolues, Q5 | Un diagnostic trop laxiste ne signalerait pas un mélange médiocre ; trop strict : message `live.method.diag.high` fréquent sans raison. À confirmer avec l'auteur |
| A2 | Un téléphone est 3 à 5 fois plus lent que le Node de mesure ; `EXACT_BUDGET` = 1e6 reste acceptable (saut de +100 mains : 10 à 19 s avec annulation) | Q2 | Gel perçu : abaisser à 2,5e5 (constante exportée) |
| A3 | Affichage de la valeur d'action à 2 décimales suffit à l'honnêteté (erreur p95 du quantile 0,01 à 0,024 à 20 000 tirages) | Q7 | Si l'auteur veut 3 décimales : 10 fois plus de tirages (coût 0,25 à 1 s par décision) |
| A4 | Binomiale « Knuth » et son indexation (`n > 40`) viennent de la mémoire ; la validité repose sur le test χ² de cette session, pas sur une source | Code Examples | Faible : l'oracle est le test |
| A5 | Les constantes `HAND_AXIS_STEPS` (25, 50, 100, 200, 500, puis 1-2-5) et `DENSITY_POINTS` = 101 sont des choix de conception sans mesure | Constantes résolues | Cosmétique |
| A6 | Les graines choisies dans le spike (300, 8000, 7000…) représentent la loi de génération ; les résultats de calibration ont une erreur type de 0,6 à 1,1 % (400 à 1 500 jeux) | Q6 | Faible |

## Open Questions

1. **Seuil du diagnostic (A1)**
   - What we know : 1,05 sans fausse alerte ; 1,01 en donne 13 %.
   - What's unclear : préférence de l'auteur ; le contrat n'impose pas de valeur.
   - Recommendation : 1,05, confirmé au plan.

2. **Rendu des valeurs d'action constantes (7 sur 12)**
   - What we know : ce sont des entiers exacts (−2, −1, +1, +2) sans lien avec le posterior ; le contrat les rend toutes comme `PosteriorNumber`.
   - What's unclear : afficher « ≈ −1,00 » avec une marque de méthode serait faux (ce n'est pas une estimation) ; `Frac` n'est pas dans le contrat pour ces cellules.
   - Recommendation : le moteur renvoie `kind: 'constant'` ; l'interface rend un `Frac` entier et un intervalle « [−1 ; −1] » sans marque de méthode. À arbitrer au plan (affecte `ActionValueCard`, `ActionIntervals` et la garde statique « aucun nombre du posterior hors `PosteriorNumber` »).

3. **Indicateur LIVE-10 et φ_R**
   - What we know : « alimenté » dès la première occasion ; φ_R reste très large après 500 mains (largeur 0,55).
   - What's unclear : si « alimenté » suffit à l'apprenant.
   - Recommendation : ajouter les effectifs (cartes montrées, occasions cachées) dans la cellule, sans changer les trois états du contrat.

4. **Taux de manque au bord**
   - What we know : 42 à 44 % de manque quand φ_R > 0,98 avec le prior bien spécifié.
   - What's unclear : si `live.reveal.expect.spec` doit nuancer.
   - Recommendation : la phrase est vraie en moyenne ; `live.reveal.edge` suffit ; ne pas ajouter de promesse conditionnelle.

5. **Précision à l'écran des nombres de Gibbs**
   - What we know : erreur p95 de 0,004 à 0,005 sur les quantiles, jusqu'à 0,018 au pire.
   - What's unclear : nombre de décimales (`digits`) pour les nombres approchés.
   - Recommendation : 3 décimales pour l'exact, **2 pour Gibbs et pour `sampled`** ; la marque dit déjà que le chiffre n'est pas exact.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | tests vitest, spike | ✓ | 24.22.3 | — |
| Python 3 (stdlib) | référence, fixtures | ✓ | 3.11.2 | — |
| Playwright / Chromium local | e2e locaux | ✓ (libs en espace utilisateur approuvées, voir mémoire du projet) | — | e2e en CI |
| Réseau, services externes | — | non requis | — | — |

**Missing dependencies with no fallback :** none.

## Security Domain

`security_enforcement` actif (niveau ASVS 1). Site statique client, sans compte, sans réseau d'exécution, sans stockage persistant : surface réduite.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | aucune authentification |
| V3 Session Management | no | pas d'état serveur ; pas d'état dans l'URL (contrat) |
| V4 Access Control | no | — |
| V5 Input Validation | yes | `parseSeed` (entier décimal 0 à 4 294 967 295 sinon `null`) ; le choix du prior est une pastille radio fermée (trois valeurs) ; aucune saisie libre de (a, b) (D-02) |
| V6 Cryptography | no (un seul usage : `crypto.getRandomValues` pour « Nouveau J1 », dans un gestionnaire de clic, jamais dans `core/`) | API native, pas de cryptographie maison |
| V8 Data Protection | yes (confidentialité de la carte cachée) | `ObservedHand` sans champ `c1` pour une main cachée ; DOM sans trace ; test métamorphique |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Fuite de la carte cachée de J1 vers le posterior ou le DOM (casse MAR, triche) | Information disclosure / Tampering | `countPatterns` lève une erreur si une carte est donnée sur un chemin caché ; type d'observation sans `c1` ; test : deux jeux complets qui ne diffèrent que par la carte cachée donnent le même posterior et le même DOM |
| Calcul qui gèle la page (partie de milliers de mains, budget mal choisi) | Denial of service (local) | lots de 25 ms, `Arrêter le calcul`, budget exportable, saut de +100 mains interruptible |
| Valeur `NaN` ou infinie affichée comme nombre | Tampering (intégrité de l'affichage) | `formatFloat` lève sur non fini ; le moteur renvoie `null` ou une erreur typée, jamais une valeur substituée |
| Injection via la graine | Tampering | `parseSeed` strict (aucun arrondi, aucun rognage silencieux) |
| Dépendance malveillante | Supply chain | aucun paquet ajouté ; `audit-lockfile.mjs` inchangé |

## Plan-ready breakdown (suggestion pour le planificateur)

1. **REF-04 d'abord** : `kuhn_bayes/posterior.py`, tests Python, `build_posterior()` dans `export_fixtures.py`, `posterior.json`, mise à jour de `EXPECTED_FILES` dans `web/tests/fixtures.schema.test.ts` (contrat actuel : liste fermée de douze fichiers).
2. **Moteur TS exact** validé contre `posterior.json` (1e-12) et contre la force brute non agrégée en test ; `special.ts` validé contre la somme binomiale finie.
3. **Gibbs** (`sfc32`, binomiale de Knuth, Rao-Blackwell, R-hat) validé contre l'oracle exact de la fixture (z-test) et contre le mélange sur 6 jeux ; test d'absence de recouvrement de flux.
4. **Session** : tirage de J1, scripts étape 1 et 2, observation sans `c1`, Nash sur les mêmes scripts, test métamorphique MAR, test « sauts = pas à pas ».
5. **Valeur d'action** et **indicateur LIVE-10** (statistiques suffisantes seulement).
6. **Store** `live.svelte.ts` (cache par position hors réactivité profonde, lots, annulation), puis composants et i18n selon le contrat.

## Sources

### Primary (HIGH confidence)
- Spike de cette session (scripts jetables hors du dépôt, `scratchpad/spike04/`, Node 24.22.3 et Python 3.11.2) : `lib.mjs`, `a_counts.mjs`, `a_policies.mjs`, `a_time.mjs`, `l_table.mjs`, `d_play.mjs`, `b_acc.mjs`, `b_rb.mjs`, `c_edge.mjs`, `c_long.mjs`, `c_huge.mjs`, `g_rhat.mjs`, `e_calib.mjs`, `h_learn.mjs`, `k_edge.mjs`, `f_ev.mjs`, `f_ev2.mjs`, `i_hist.mjs`, `j_overlap.mjs`, `t1.mjs`…`t10.mjs`, `exact_posterior.py`, `ev_check.py`
- Code du dépôt lu cette session : `kuhn_bayes/model.py`, `estimate.py`, `decision.py`, `match.py` ; `web/src/core/rng.ts`, `core/match/script.ts`, `core/kuhn/sample.ts`, `core/learn/patterns.ts`, `estimate.ts`, `state/batches.ts` ; `scripts/export_fixtures.py` ; `web/tests/fixtures.schema.test.ts`, `purity.test.ts`
- `.planning/phases/04-…/04-CONTEXT.md` et `04-UI-SPEC.md` ; `.planning/research/ARCHITECTURE.md` ; `03-RESEARCH.md` ; `03-REVIEW.md` (IN-01)

### Secondary (MEDIUM confidence)
- [Vehtari et al. R-hat / ESS](https://avehtari.github.io/rhat_ess/rhat_ess.html) : seuil 1,01 pour R-hat rank-normalisé sur chaînes scindées ; [arXiv:1903.08008](https://arxiv.org/abs/1903.08008)

### Tertiary (LOW confidence)
- Mémoire d'entraînement : nom et énoncé de l'algorithme de binomiale de Knuth (`[ASSUMED]`, validé empiriquement), algorithme de Marsaglia-Tsang pour la loi Gamma (validé par Kolmogorov-Smirnov), fraction continue de Lentz pour la Bêta incomplète (validée par sommation binomiale et intégration)

## Metadata

**Confidence breakdown:**
- Standard stack : HIGH, aucun paquet, versions lues dans `package.json` et par les commandes
- Architecture : HIGH, algorithme exact croisé avec un oracle Python indépendant à 1e-14 sur 24 jeux, Gibbs croisé avec le calcul exact sur plus de 1 000 comparaisons
- Pitfalls : HIGH, trois observés pendant le spike (tri lexicographique, agrégation inopérante sous Nash, constantes d'action)

**Research date:** 2026-12-15
**Valid until:** 2027-01-14 (code stable ; tout changement de `NASH_P2`, de `DRAWS_PER_DEAL` ou des lois D-17 invalide les tables de Q1, Q2 et Q6)
