# Phase 3: Module 2, estimation et match - Context

**Gathered:** 2026-12-11
**Status:** Ready for planning

<domain>
## Phase Boundary

L'apprenant estime la CPD d'un J1 exploitable à partir d'un historique simulé. Il compare le naïf, l'EM et la vraie CPD, cartes cachées comprises, et répète l'expérience 100 à 500 fois. Il calcule ensuite la meilleure réponse de J2 à l'estimation et la regarde jouer un match simulé contre Nash et l'oracle, avec des espérances exactes et des intervalles de confiance. Exigences : EST-01 à EST-08 et WEB-05.

Hors périmètre : le posterior bayésien, l'apprentissage en ligne et la partie jouée par un humain (phase 4), Gibbs dans le module 2, et le prior Bêta (MAP) dans l'UI du module 2.

</domain>

<decisions>
## Implementation Decisions

### J1 et J2 de l'historique
- **D-01 :** Le profil de J1 par défaut du module 2 est **trop prudent** (`PRESETS.trop_prudent` : φ_D = 1/6 < 1/3). *Révisé le 2026-12-11 après la recherche.* Le premier choix était « bluffeur », mais la recherche a mesuré que, pour ce profil, le naïf et l'EM mènent à la même meilleure réponse (le naïf ne fait jamais moins bien que l'EM au match, sur 30 tirages à 1 000 donnes). Avec « trop prudent », le naïf fait moins bien 30 fois sur 30 : son φ_D vaut 1 au lieu de 1/6, donc la stratégie préparée sur le naïf ne bluffe plus. Bluffeur, les autres profils, Nash (étiqueté « rien à exploiter ») et le mode libre restent disponibles.
- **D-02 :** La stratégie de J2 qui produit l'historique se règle par curseurs au pas de 1/12, avec Nash (`NASH_P2_CURSORS`) par défaut, comme dans le point de vue extérieur de la phase 2. Un réglage extrême laisse un φ sans donnée ; le compte de mains informatives par paramètre l'affiche alors à 0.
- **D-03 :** Le module 2 a **son propre état** : vrai J1, J2 de l'historique, nombre de donnes, graine. Il ne partage pas le store du calculateur et du module 1 (`scenario.svelte.ts`), qui reste sur Nash par défaut.

### Estimation (naïf et EM)
- **D-04 :** L'EM est un **maximum de vraisemblance seul** (a = b = 0), sans prior Bêta dans l'UI : le module 2 n'est pas bayésien. Le prior arrive au module 3.
- **D-05 :** Le départ de l'EM est fixé à 1/2 pour tous les paramètres. L'EM s'arrête quand le gain de log-vraisemblance est inférieur à 1e-9, ou au plus tard après 200 itérations, comme dans `em()` de la référence Python. La courbe de log-vraisemblance marque l'itération d'arrêt, ou « non convergé ».
- **D-06 :** Un paramètre sans aucune main informative s'affiche « aucune donnée » pour le naïf comme pour l'EM, jamais comme un nombre (règle D-15 : `None`, pas de substitution). La meilleure réponse utilise alors la valeur de départ de l'EM (1/2), étiquetée « valeur de départ, non estimée ». Les décisions de J2 qui en dépendent sont signalées.
- **D-07 :** Deux stratégies préparées vont au match : la meilleure réponse à l'estimation EM et la meilleure réponse à l'estimation naïve. Le match compare quatre lignes : préparé EM, préparé naïf, Nash et oracle (meilleure réponse à la vraie CPD). On voit ainsi ce que rapporte une bonne estimation.
- **D-08 :** Les égalités de la meilleure réponse s'affichent « indifférent » ; J2 tire alors au hasard entre les actions égales (EST-07). C'est le même composant de décision que le calculateur (`bestResponse`).

### Match
- **D-09 :** Le match se joue sur des **donnes neuves**, tirées de la graine. Ce sont les mêmes pour toutes les stratégies de J2 : mêmes cartes, mêmes tirages de J1 (nombres aléatoires communs). L'écart entre stratégies vient alors de leurs seules décisions. On ne rejoue pas l'historique d'estimation.
- **D-10 :** Le match est une **simulation automatique, parcourable** : courbe du gain cumulé par stratégie ; on peut ouvrir une donne pour voir ce que chaque stratégie a fait. L'apprenant ne joue pas lui-même (partie humaine : phase 4).
- **D-11 :** La taille du match se règle de 100 à 10 000 donnes, 1 000 par défaut. Chaque stratégie a :
  - sa ligne d'**espérance exacte** (fraction, valeur de la stratégie de J2 contre la vraie CPD de J1) ;
  - sa moyenne observée avec un IC à 95 % ;
  - un IC à 95 % de l'**écart à Nash**, apparié sur les mêmes donnes.

### Placement, graine et répétitions
- **D-12 :** Le module 2 occupe **deux sections** de la page unique, après `#inference`, chacune avec un lien dans la navigation : `#estimation` (historique, naïf/EM, étape E, répétitions) et `#match` (meilleure réponse et match). Le match dépend de l'état de l'estimation, partagé par un store propre au module 2. — **Reversibility:** costly — les deux ancres font partie des liens publics partagés ; les fusionner plus tard casserait des liens et demanderait de réorganiser le store.
- **D-13 :** La graine est un champ visible et modifiable dans le module, avec un bouton « nouveau tirage » (WEB-05). La même graine rejoue le même historique, le même match et les mêmes répétitions. Des flux aléatoires séparés (historique, match, répétitions) font que changer la taille du match ou le nombre de répétitions ne modifie pas l'historique. Pas d'état dans l'URL pour cette phase.
- **D-14 :** Les répétitions (100 à 500) s'affichent en **nuage de points par taille d'historique**. Pour un paramètre choisi (θ_V par défaut), on montre les estimations naïves et EM de chaque répétition à trois tailles (par exemple 100, 1 000 et 10 000 donnes). Une ligne marque la vraie valeur, avec moyenne et écart-type par nuage. Le nuage du naïf se resserre autour d'une valeur fausse, celui de l'EM autour de la vraie.

### Décisions prises après la recherche (2026-12-11)
- **D-15 :** Les répétitions affichent le nombre de répétitions où l'EM a atteint 200 itérations avant le critère d'arrêt (par exemple « 118 répétitions sur 200 ont atteint 200 itérations avant le critère d'arrêt »), sans alarme, avec une phrase qui explique que la convergence lente vient des cartes cachées. Cela ne remplace pas « non convergé » sur la courbe de l'EM d'un seul historique.
- **D-16 :** Une situation de J2 peut être impossible sous l'estimation (vraisemblance nulle de toutes les cartes de J1), alors que le vrai J1 peut l'atteindre. Exemple : le naïf estime θ̂_V = θ̂_D = 0, et J2 avec R fait face à une mise. Dans ce cas, la stratégie préparée joue l'**action de Nash** pour cette situation. La table de meilleure réponse l'indique par une marque distincte de « † » : « situation impossible sous l'estimation, J2 joue Nash ». Les espérances restent exactes.
- **D-17 (choix Claude, recommandations de la recherche) :**
  - La colonne « Nash » de la table de meilleure réponse montre les probabilités de Nash, sans marge, car Nash est une stratégie mixte et non une meilleure réponse.
  - Le moteur calcule un drapeau `degenerate` quand l'écart-type estimé est nul (SE = 0). L'UI l'affiche par un texte dédié, jamais par un intervalle `[x ; x]` présenté comme certain.
  - Le nuage naïf de φ est dégénéré par construction (une carte n'est révélée que si J1 suit, donc φ̂ naïf vaut 1 ou « aucune donnée ») ; une note le dit.

### Claude's Discretion
- Les trois tailles d'historique exactes des répétitions, et le nombre de répétitions par défaut dans [100, 500]. Le coût doit être mesuré avant de décider d'un Web Worker (signal de recherche de la feuille de route).
- La forme de l'IC (normal sur la moyenne des gains par donne, ou autre méthode correcte), à condition qu'elle soit nommée dans l'UI.
- La présentation de l'étape E (EST-05) : une main cachée découpée en complétions pondérées, avec des poids qui somment à 1 ; ce sont des floats, présentés comme tels.
- La mise en page à 390 px des deux sections et du nuage de points.
- Le rendu de l'historique parcourable (EST-02) : pagination ou défilement, filtre « cartes cachées ».

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Périmètre et exigences
- `.planning/ROADMAP.md` § Phase 3 : objectif, critères de succès, signal de recherche (profil par défaut, identifiabilité de φ, coût des répliques et Web Worker).
- `.planning/REQUIREMENTS.md` : EST-01 à EST-08 et WEB-05.
- `.planning/PROJECT.md` : valeur centrale (exactitude), décisions « Module 2 en deux étapes » et « J1 exploitable par défaut ».

### Recherche du projet
- `.planning/research/SUMMARY.md` : pièges 7 à 10 (dérive Python/JS, régret bruité et nombres aléatoires communs, identifiabilité de φ, équivalence de certitude) et table stakes (graine visible, flux séparés).
- `.planning/research/PITFALLS.md` (s'il existe) : détail des pièges cités ci-dessus.

### Phases précédentes
- `.planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-CONTEXT.md` : profils de J1, curseurs, meilleure réponse et « indifférent », règle D-15 (None, jamais NaN).
- `.planning/phases/02-module-1-inf-rence-visualis-e/02-CONTEXT.md` : curseurs de J2, lecteur pas à pas, mouvement réduit, fixtures.
- `.planning/phases/02-module-1-inf-rence-visualis-e/02-UI-SPEC.md` : contrat visuel en vigueur (tokens, tailles de police, cibles de 44 px, couleur jamais seule).

### Référence Python (l'oracle)
- `kuhn_bayes/estimate.py` : `naive`, `em` (trace, tol, log-vraisemblance observée), `posterior_c1`, `observed_loglik`, `Counts`.
- `kuhn_bayes/model.py` : `simulate`, `simulate_hand`, `outcomes`, `PROFILES`.
- `kuhn_bayes/decision.py` : `action_values`, `best_response`, `game_value`, `best_response_value`, `exploitation`.
- `scripts/export_fixtures.py` : mécanique des fixtures et invariants vérifiés avant écriture.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `web/src/core/rng.ts` : `Rng` injecté, `mulberry32(seed)`. Les flux séparés se construisent à partir de la graine.
- `web/src/core/kuhn/sample.ts` : `sampleHand`, `deal`, `observeA1`, `respondA3`, `resolve`. Tirage ancestral à partir des CPD, avec tables aplaties en nombres.
- `web/src/core/kuhn/estep.ts` : `posteriorC1` en floats (même code réseau via `FloatField`), `ObservedHand`, `assertLegalHand`. C'est la base de l'étape E et de l'EM web.
- `web/src/core/kuhn/calculator.ts` : `actionValues`, `bestResponse` (égalités, `tie`, `margin`). `payoff.ts` : `payoffs`, `gameValue` (valeur exacte d'une paire de stratégies).
- `web/src/core/kuhn/presets.ts` : `PRESETS`, `NASH_P2_CURSORS`, `toP1Cpd`, `toP2Cpd`, `assertGridValue`.
- `web/src/state/player.svelte.ts` et `PlayerControls.svelte` : lecteur pas à pas (lecture, pause, vitesse, mouvement réduit), réutilisables pour la courbe EM ou le parcours de l'historique.
- `web/src/ui/Frac.svelte`, `Freq.svelte`, `format.ts`, `ImpossibleBlock.svelte` : affichage des nombres exacts, des approximations ≈ et des cas impossibles.
- `web/src/ui/OutsideView.svelte` : curseurs de J2 au pas de 1/12 (patron pour le J2 de l'historique).

### Established Patterns
- Le moteur est pur : pas de global du navigateur, ni `Date.now`, ni hasard global (`purity.test.ts`).
- Les quantités exactes sont des `Rational` comparés aux fixtures Python sous forme de chaînes. Les quantités stochastiques (EM sur un historique tiré, répétitions) se comparent statistiquement ou sur des historiques fixés dans les fixtures, jamais bit à bit entre deux PRNG.
- « Aucune donnée » et « observation impossible » valent `null`/`None`, jamais NaN ni une valeur substituée.
- Dictionnaires FR/EN typés, U+00A0 devant « : ; ? ! » en français (test i18n).
- E2E Playwright en CI seulement ; cibles de 44 px et 390 px vérifiées par `mobile.spec.ts`.

### Integration Points
- `App.svelte` : la navigation par ancres reçoit `#estimation` et `#match` après `#inference`.
- Nouveau store propre au module 2 (D-03, D-12), partagé par les deux sections.
- `scripts/export_fixtures.py` : nouvelles fixtures. Par exemple l'EM et le naïf sur des historiques fixés (mains listées dans la fixture, pour ne pas dépendre du PRNG), la meilleure réponse à une CPD estimée, et la valeur exacte de chaque stratégie de match.

</code_context>

<specifics>
## Specific Ideas

- Le biais du naïf vient de θ_V : quand J1 bluffe avec le Valet et que J2 se couche, la carte n'est jamais révélée. Le profil bluffeur rend ce biais visible.
- L'écart à Nash apparié sur les mêmes donnes donne un intervalle bien plus étroit que deux IC séparés. L'UI peut le montrer.
- À Nash (J1), toutes les lignes du match ont la même espérance : c'est le cas étiqueté « rien à exploiter ».

</specifics>

<deferred>
## Deferred Ideas

- Graine dans l'URL (#estimation?seed=…) pour partager une session exacte. Non retenu pour cette phase ; à reprendre avec un état d'URL général.
- Point de départ de l'EM réglable (convergence depuis plusieurs départs).
- Prior Bêta (MAP) dans le module 2 : il relève du module 3.
- L'apprenant qui joue J2 à la main dans le match : partie humaine de la phase 4.

</deferred>

---

*Phase: 03-module-2-estimation-et-match*
*Context gathered: 2026-12-11*
