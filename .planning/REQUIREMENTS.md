# Requirements: Kuhn poker bayésien, simulateur interactif

**Defined:** 2026-12-06
**Core Value:** L'apprenant voit le raisonnement probabiliste à l'œuvre sur un jeu concret, de l'inférence à l'apprentissage puis à la décision, avec des calculs exacts et justes.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Référence Python (REF)

- [x] **REF-01**: Les bugs connus de la référence sont corrigés : α hors de [0, 1/3] refusé, Gibbs refuse burn-in ≥ itérations et prior non positif, l'estimateur naïf signale « pas de donnée » au lieu de NaN
- [x] **REF-02**: La référence calcule les gains de chaque feuille, l'espérance de gain de chaque action de J2 et la meilleure réponse de J2, avec les invariants vérifiés (somme nulle, valeur −1/18 pour J1 à l'équilibre quel que soit α)
- [x] **REF-03**: L'EM de la référence calcule la log-vraisemblance observée à chaque itération et s'arrête selon une tolérance
- [x] **REF-04**: La référence fournit un posterior exact (mélange de produits de Bêta) sur de petits jeux de données, qui sert d'oracle au posterior en ligne
- [x] **REF-05**: Un script exporte des fixtures JSON (probabilités exactes, E-step, naïf, EM, EV, meilleure réponse, posterior) ; elles sont versionnées et la CI échoue si elles ne sont plus à jour

### Socle web (WEB)

- [x] **WEB-01**: L'apprenant ouvre le simulateur par un lien GitHub Pages, sans installation, sur ordinateur ou téléphone
- [x] **WEB-02**: L'apprenant bascule entre français et anglais à tout moment sans perdre son état ; chaque texte existe dans les deux langues
- [x] **WEB-03**: Les nombres du moteur web concordent avec les fixtures Python en CI (égalité exacte pour les rationnels, 1e-12 pour les flottants déterministes, test statistique pour les sorties aléatoires)
- [x] **WEB-04**: Le jeu est défini une seule fois (réseau bayésien construit à partir des CPD) ; énumération, simulation et inférence en dérivent
- [x] **WEB-05**: L'apprenant voit et peut fixer la graine ; la même graine rejoue la même session
- [x] **WEB-06**: Chaque calcul animé se contrôle : lecture/pause, pas suivant et précédent, vitesse, remise à zéro
- [x] **WEB-07**: Les valeurs exactes s'affichent en fractions avec bascule décimale ; une observation impossible est signalée explicitement
- [x] **WEB-08**: Le simulateur se navigue au clavier, respecte la préférence « mouvement réduit », et n'utilise jamais la couleur comme seul signal
- [x] **WEB-09**: Chaque module propose une courte visite guidée, avec une question « devinez avant de voir », puis un bac à sable

### Module 1 : inférence et espérance de gain (INF)

- [x] **INF-01**: Point de vue de J2 : l'apprenant choisit la carte de J2, la CPD de J1 (Nash, profils, curseurs) et l'action observée de J1, et voit le posterior sur la carte de J1
- [x] **INF-02**: L'apprenant voit l'espérance de gain exacte de chaque action de J2 ; une égalité est affichée « indifférent »
- [x] **INF-03**: Point de vue extérieur : à partir des coups observés de J1 et J2, l'apprenant voit la probabilité que J2 gagne (la CPD de J2 entre dans le calcul)
- [x] **INF-04**: L'élimination de variables s'affiche comme un flux de probabilités animé sur le graphe, avec chaque facteur consultable au clic
- [x] **INF-05**: L'apprenant choisit l'ordre d'élimination et voit la taille des facteurs intermédiaires changer
- [x] **INF-06**: Le passage de messages sur l'arbre de cliques ({C1, C2, A1, A2} et {C1, A1, A2, A3}, séparateur {C1, A1, A2}) est animé, avec les messages étiquetés comme non normalisés
- [x] **INF-07**: La page montre que l'élimination de variables, l'arbre de cliques et l'énumération donnent exactement le même résultat
- [x] **INF-08**: Un tableau de la loi jointe C1 × C2 se met à jour avec l'évidence
- [x] **INF-09**: Une vue en fréquences naturelles (« sur 1 000 donnes ») montre les mêmes probabilités

### Module 2 : estimation hors ligne et match (EST)

- [x] **EST-01**: L'apprenant choisit un profil de J1 (profils exploitables par défaut ; Nash proposé comme cas « rien à exploiter »), le nombre de donnes et la stratégie de J2 qui a produit l'historique
- [x] **EST-02**: L'apprenant parcourt l'historique des parties, cartes cachées comprises
- [x] **EST-03**: L'apprenant compare naïf, EM et vraie CPD, avec le nombre de mains informatives par paramètre
- [x] **EST-04**: L'apprenant voit la courbe de log-vraisemblance de l'EM par itération et le critère d'arrêt
- [x] **EST-05**: L'étape E est visible : une main cachée se découpe en complétions pondérées
- [x] **EST-06**: L'apprenant répète l'expérience 100 à 500 fois et voit le biais du naïf persister quand la variance baisse
- [x] **EST-07**: L'apprenant voit la meilleure réponse de J2 à la CPD estimée ; en cas d'égalité, elle est affichée « indifférent » et J2 tire au hasard entre les actions égales
- [x] **EST-08**: L'apprenant joue le match sur les mêmes donnes et compare le gain de la stratégie préparée à Nash et à l'oracle (lignes d'espérance exactes et intervalle de confiance)

### Module 3 : apprentissage bayésien en ligne (LIVE)

- [x] **LIVE-01**: J1 est tiré au hasard depuis une loi de génération et reste caché ; sa CPD est révélée en fin de partie
- [x] **LIVE-02**: L'apprenant choisit son prior : la loi de génération, ou un prior mal spécifié pour en voir l'effet
- [x] **LIVE-03**: Première étape, sans exploration : J2 suit une stratégie fixe et l'apprenant regarde le posterior évoluer
- [x] **LIVE-04**: Le posterior sur les 6 paramètres se met à jour à chaque main, cartes cachées comprises (exact, ou approché par Gibbs et étiqueté comme tel), avec intervalle de crédibilité
- [x] **LIVE-05**: L'apprenant joue J2 main par main
- [x] **LIVE-06**: Pour chaque action de J2, l'apprenant voit l'espérance de gain avec un intervalle de crédibilité tiré du posterior
- [x] **LIVE-07**: Des agents jouent avec cinq stratégies : glouton plug-in, glouton bayésien (prédictif), ε-glouton, Thompson, valeur de l'information avec horizon explicite
- [x] **LIVE-08**: Un panneau explique pourquoi chaque agent a choisi son action à la main courante
- [x] **LIVE-09**: L'apprenant compare son gain cumulé et son regret pseudo-espéré à ceux des agents, sur les mêmes donnes et le même J1, et en moyenne sur de nombreux J1 tirés (avec bandes)
- [x] **LIVE-10**: Un indicateur signale un paramètre qui ne peut pas être appris avec la stratégie courante (ex. φ quand J2 ne mise jamais après un check)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Transversal

- **V2-01**: Panneau « Vérification » qui compare dans la page les nombres affichés aux fixtures Python
- **V2-02**: État partageable par lien (graine, évidence, module, paramètres), versionné
- **V2-03**: Mise en page téléphone soignée (en v1 : utilisable, pas optimisée)
- **V2-04**: Bouton « vérifier contre la référence Python » via Pyodide chargé à la demande
- **V2-05**: Export JSON d'une session

### Modules

- **V2-06**: Construction visible de l'arbre de cliques (moralisation, triangulation, cliques)
- **V2-07**: Module 3 : laisser un agent jouer à la place de l'apprenant en cours de partie

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Adversaire non stationnaire ou adaptatif | J1 reste stationnaire pour isoler l'apprentissage des paramètres |
| Propagation de Pearl, loopy BP, autres algorithmes d'inférence | L'arbre de cliques est exact sur ce réseau ; un seul algorithme par concept |
| Éditeur de réseaux arbitraires, import BIF | Le Kuhn suffit au propos ; explose le périmètre |
| Variantes du jeu (Leduc, plus de cartes ou de joueurs) | Le Kuhn suffit au propos pédagogique |
| Solveur CFR | Hors du sujet (apprentissage d'un adversaire, pas résolution du jeu) |
| Gibbs dans le module 2 | Le module 2 est non bayésien ; le bayésien est le module 3 |
| UCB, Gittins, priors hiérarchiques | Agents et modèles supplémentaires sans gain pédagogique clair |
| Diagnostics MCMC complets dans l'interface | Trop technique pour l'écran ; badge exact/approché suffit |
| Backend, comptes, classements, multijoueur, gamification | Site statique, sans serveur |
| Port bit à bit du Mersenne Twister de Python | Les fixtures exportées et les tests statistiques suffisent |
| Contenu de cours complet (textes, exercices notés) | Le simulateur est une brique ; la formation viendra plus tard |
| Données de vraies parties | On travaille sur des données simulées |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| REF-01 | Phase 1 | Complete |
| REF-02 | Phase 1 | Complete |
| REF-03 | Phase 1 | Complete |
| REF-04 | Phase 4 | Complete |
| REF-05 | Phase 1 | Complete |
| WEB-01 | Phase 1 | Complete |
| WEB-02 | Phase 1 | Complete |
| WEB-03 | Phase 1 | Complete |
| WEB-04 | Phase 1 | Complete |
| WEB-05 | Phase 3 | Complete |
| WEB-06 | Phase 2 | Complete |
| WEB-07 | Phase 1 | Complete |
| WEB-08 | Phase 2 | Complete |
| WEB-09 | Phase 5 | Complete |
| INF-01 | Phase 1 | Complete |
| INF-02 | Phase 1 | Complete |
| INF-03 | Phase 2 | Complete |
| INF-04 | Phase 2 | Complete |
| INF-05 | Phase 2 | Complete |
| INF-06 | Phase 2 | Complete |
| INF-07 | Phase 2 | Complete |
| INF-08 | Phase 2 | Complete |
| INF-09 | Phase 2 | Complete |
| EST-01 | Phase 3 | Complete |
| EST-02 | Phase 3 | Complete |
| EST-03 | Phase 3 | Complete |
| EST-04 | Phase 3 | Complete |
| EST-05 | Phase 3 | Complete |
| EST-06 | Phase 3 | Complete |
| EST-07 | Phase 3 | Complete |
| EST-08 | Phase 3 | Complete |
| LIVE-01 | Phase 4 | Complete |
| LIVE-02 | Phase 4 | Complete |
| LIVE-03 | Phase 4 | Complete |
| LIVE-04 | Phase 4 | Complete |
| LIVE-05 | Phase 4 | Complete |
| LIVE-06 | Phase 4 | Complete |
| LIVE-07 | Phase 5 | Complete |
| LIVE-08 | Phase 5 | Complete |
| LIVE-09 | Phase 5 | Complete |
| LIVE-10 | Phase 4 | Complete |

**Coverage:**
- v1 requirements: 41 total
- Mapped to phases: 41
- Unmapped: 0 ✓

Les exigences transversales (WEB-02, WEB-03, WEB-05 à WEB-08) sont rattachées à la phase qui les livre en premier ; les phases suivantes les respectent sur chaque nouvel écran. REF-05 met en place l'export et le contrôle en CI dès la phase 1 ; la fixture du posterior exact s'y ajoute en phase 4, avec REF-04.

---
*Requirements defined: 2026-12-06*
*Last updated: 2026-12-06 after roadmap creation*
