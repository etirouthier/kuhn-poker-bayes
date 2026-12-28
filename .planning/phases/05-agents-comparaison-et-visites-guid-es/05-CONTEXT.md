# Phase 5: Agents, comparaison et visites guidées - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Cinq agents d'apprentissage (glouton plug-in, glouton bayésien prédictif, ε-glouton, Thompson avec tirage
joint par main, valeur de l'information avec horizon explicite) jouent J2 sur les mêmes donnes et contre le
même J1 que l'apprenant du module 3. Un panneau explique le choix de chaque agent à la main courante.
L'apprenant compare son gain cumulé et son regret pseudo-espéré à ceux des agents, sur sa partie puis en
moyenne sur de nombreux J1 tirés, avec bandes (LIVE-07, LIVE-08, LIVE-09). Chacun des trois modules s'ouvre
sur une courte visite guidée avec une question « devinez avant de voir », puis laisse place au bac à sable
(WEB-09). La v1 est alors complète.

Hors périmètre : nouveaux modèles de J1 (J1 reste stationnaire), nouveaux agents au-delà des cinq, J1
adaptatif, sauvegarde de partie.

</domain>

<decisions>
## Implementation Decisions

### Où jouent les agents
- **D-01 :** Chaque agent **part du posterior acquis à l'étape 1** du module 3, avec le prior choisi par
  l'apprenant, comme l'apprenant (D-12 de la phase 4). Même information au départ, mêmes donnes ensuite.
- **D-02 :** Les agents jouent **en parallèle des mains de l'apprenant** : à chaque main que l'apprenant
  joue à l'étape 2, les cinq agents jouent la même donne (nombres aléatoires communs, flux `play`). Ils ont
  toujours autant de mains que l'apprenant ; pas de nombre maximal (D-14, D-19 de la phase 4). « Recommencer
  la partie » remet aussi les agents à zéro.
- **D-03 :** Chaque agent a **son propre posterior** : ses actions décident de ce qu'il observe (une carte
  reste cachée s'il se couche), donc ses mises à jour diffèrent de celles de l'apprenant. Le moteur et
  l'interface ne lisent jamais la carte cachée (MAR, D-11 de la phase 4) ; les règles de méthode (exact puis
  Gibbs, marque sur chaque nombre, D-07 et D-10 de la phase 4) s'appliquent à chaque agent.
- **D-04 :** Les agents vivent dans une **section `#agents` après `#jouer-j2`**, avec son lien de
  navigation. `#jouer-j2` n'est pas alourdie.
- **D-05 :** Le panneau « pourquoi cette action » (LIVE-08) montre, pour chaque agent à la main courante,
  **les valeurs qu'il a calculées pour chaque action selon sa règle** (plug-in, prédictive, tirage de
  Thompson, valeur avec bonus d'information) **puis une phrase** (« il suit parce que… », « il explore :
  tirage ε »). Les nombres portent leur marque de méthode. Le panneau ne conseille pas l'apprenant (D-13 de
  la phase 4) : il décrit les agents.
- **D-06 :** Information cachée : rien dans `#agents` ne doit permettre de déduire la carte cachée de J1
  avant la révélation, par analogie avec l'amendement de D-15 (phase 4). En particulier, le **regret**
  (qui dépend du vrai J1) et tout gain d'oracle ne s'affichent qu'**après « Révéler J1 »**. Les gains réalisés
  des agents, eux, ne dépendent que de leurs actions et de ce qui a été montré : la recherche vérifie qu'ils ne
  fuient rien (par exemple un agent qui suit révèle la carte de J1 au showdown, ce que l'apprenant n'a peut-être
  pas vu) et propose le masquage nécessaire.

### Regret et moyenne sur de nombreux J1
- **D-07 :** Le regret est mesuré **contre la meilleure réponse au vrai J1** : à chaque main, espérance de
  gain de la meilleure action contre le vrai J1 (sachant la carte de J2 et l'action de J1) moins celle de
  l'action jouée. C'est le **regret pseudo-espéré** à nombres aléatoires communs ; il est nul au mieux et ne
  décroît jamais. Base de comparaison étiquetée « meilleure réponse au vrai J1 (oracle) ».
- **D-08 :** La moyenne sur de nombreux J1 porte sur **les cinq agents seulement**. La partie de l'apprenant
  apparaît comme **une seule courbe** située dans la dispersion des agents : on ne rejoue pas une règle qu'on
  ne connaît pas.
- **D-09 :** Les J1 de la moyenne suivent **le même déroulé que la partie de l'apprenant** : chaque J1 est
  tiré de la **loi de génération** (la vérité, D-17 de la phase 4) ; une étape 1 observée sous Nash, de la même
  longueur que celle de l'apprenant ; puis autant de mains d'étape 2 que l'apprenant en a jouées. Les agents
  utilisent **le prior choisi par l'apprenant** (avec la loi de génération, prior et vérité coïncident ; avec
  un autre prior, on voit son effet).
- **D-10 :** Les bandes de la moyenne montrent **les deux, distinguées** : une bande claire pour la
  dispersion entre J1 (centiles 5 et 95) et une bande foncée pour l'incertitude sur la moyenne (intervalle à
  95 %). La légende dit lequel est lequel.

### Agent valeur de l'information (VOI)
- **D-11 :** L'horizon de l'agent VOI est **réglable parmi quelques valeurs** (par exemple 10, 50, 200 mains
  restantes), toujours affiché à côté de l'agent. Pas d'agent VOI sans horizon explicite. La définition
  exacte (knowledge gradient myope à horizon fini ou autre), V* et le coût des mises à jour hypothétiques
  sont fixés par le spike obligatoire de la recherche.
- **D-12 :** L'ε de l'agent ε-glouton est **fixe et affiché** (valeur à la discrétion de Claude, par exemple
  0,1). Le tirage d'exploration a son propre flux aléatoire et il est signalé dans le panneau d'explication.
- **D-13 :** Si un calcul d'agent (valeur prédictive, VOI) est trop coûteux en exact, on l'estime **par
  tirages du posterior, avec la marque** « par tirages » ou « approché (Gibbs) », comme D-20 de la phase 4.
  Aucune approximation n'est présentée comme exacte.
- **D-14 :** Glouton plug-in (valeur à la moyenne du posterior, « équivalence de certitude ») et glouton
  bayésien (espérance prédictive) restent **distincts** et nommés comme tels ; la différence entre eux est
  expliquée dans le panneau quand elle change l'action.

### Visites guidées (WEB-09)
- **D-15 :** Chaque module s'ouvre sur un **encart repliable en tête de module**, de 3 à 5 étapes avec
  Précédent et Suivant. Chaque étape met en évidence un élément de la vraie page, **sans modale ni calque**.
  Accessible au clavier, tient à 390 px, mouvement réduit respecté ; le bac à sable reste en dessous.
- **D-16 :** La question « devinez avant de voir » est à **choix multiple** (3 ou 4 réponses). L'apprenant
  répond, puis la page montre le vrai calcul ; la bonne réponse est justifiée par les nombres exacts affichés.
- **D-17 :** La visite est **ouverte la première fois puis repliée** : le navigateur retient qu'elle a été vue
  (`localStorage`, rien n'est envoyé), avec un bouton « Revoir la visite ». Si `localStorage` est
  indisponible, la visite s'ouvre simplement à chaque venue.
- **D-18 :** Une visite **prépare l'état de la page** (une donne, une graine, un réglage) pour que l'étape soit
  visible, **puis rend la main** : à la fin ou en quittant, l'apprenant garde la page telle quelle pour jouer.
  La visite ne verrouille rien et n'efface pas une partie en cours sans le dire (en particulier l'étape 2 du
  module 3, verrouillée par D-19 de la phase 4).

### Amendements après la recherche (2026-12-28, décisions d'Étienne)
- **D-06 amendé : agents visibles après la révélation.** Avant « Révéler J1 », `#agents` ne montre que les
  règles des cinq agents, leurs réglages (ε, horizon VOI) et la moyenne sur de nombreux J1, qui ne dépend pas
  du J1 de l'apprenant. Les actions, valeurs, explications (LIVE-08), gains et regrets des agents sur la partie
  de l'apprenant, ainsi que sa propre courbe de regret, apparaissent tous **à la révélation**. Les agents
  calculent quand même main par main en arrière-plan (D-02). Raison : la règle stricte main par main masquait
  40 à 85 % de la section sur les 50 premières mains (05-RESEARCH), et aucune règle plus fine n'est prouvable.
  Cet amendement remplace l'hypothèse A-02 de 05-UI-SPEC (masquage à partir de la main `d`) : plus de
  `MaskedValue` main par main, mais un état unique « avant révélation » pour toute la comparaison sur la partie.
- **D-09 amendé : 30 J1 et au plus 200 mains d'étape 2** dans la moyenne, avec un Gibbs léger, calcul en tâche
  de fond interruptible (environ 100 s), résultats partiels étiquetés. Le plafond est dit à l'écran quand
  l'apprenant a joué plus de 200 mains. Tous les nombres de la moyenne portent la marque « par tirages ».
- **Honnêteté du texte (constats de 05-RESEARCH) :** le glouton plug-in et le glouton bayésien choisissent
  presque toujours la même action (ils ne diffèrent que pour miser après un check) ; le texte ne promet pas
  un contraste fréquent, il le signale quand il arrive (D-14). L'agent VOI explore davantage quand l'horizon
  s'allonge mais ne bat pas nettement les gloutons sur ce jeu : le texte ne promet pas que la VOI gagne. La clé
  `agents.a.bayes.rule` de 05-UI-SPEC doit décrire l'espérance prédictive B, pas la moyenne M de D-18.

### Claude's Discretion
- Valeur de ε (D-12) et valeurs exactes de l'horizon VOI (D-11), fixées par la recherche.
- Nombre de J1 dans la moyenne (D-09) et découpage du calcul en lots interruptibles, selon le budget mesuré.
- Disposition de `#agents` (tableau des cinq agents, courbes de gain et de regret, panneau d'explication),
  mise en page à 390 px.
- Texte des visites et choix des trois devinettes (une par module), dans le respect de l'exactitude.
- Flux aléatoires des agents (tirage de Thompson, tirage ε, tirages de valeur) sur le modèle `streamRng`.
- Fixture Python et tests de concordance pour les agents déterministes (plug-in, prédictif) et pour le
  regret.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Portée et exigences
- `.planning/ROADMAP.md` § Phase 5 — objectif, critères de réussite, **Research flag** (spike de définition
  VOI obligatoire ; définition du regret validée avant l'interface ; plug-in et bayésien distincts)
- `.planning/REQUIREMENTS.md` — LIVE-07, LIVE-08, LIVE-09, WEB-09
- `.planning/PROJECT.md` — Core Value (exactitude), module 3 et dilemme exploration/exploitation

### Recherche existante
- `.planning/research/FEATURES.md` — références pédagogiques (visites, bandits)
- `.planning/research/ARCHITECTURE.md` — `session/world`, flux `truth`/`deal`/`play`
- `.planning/research/STACK.md` — graphiques prévus

### Décisions des phases précédentes
- `.planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-CONTEXT.md` — D-01 à D-23, dont
  l'amendement de D-15 (Nash masqué avant la révélation), D-17 (lois Bêta), D-18 (valeur d'action = moyenne
  de V sous le posterior ; l'espérance prédictive est pour l'agent bayésien), D-19 (verrouillage), D-20
  (marques), D-23 (Gibbs)
- `.planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-UI-SPEC.md` — styles des sections
  du module 3, marques de méthode, accessibilité
- `.planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-REVIEW.md` et `04-REVIEW-FIX.md` —
  fuite par la courbe de Nash (WR-B02) et sa correction ; `cumulativeGains().nash` reste dans le store
- `.planning/phases/03-module-2-estimation-et-match/03-CONTEXT.md` — graine et flux (D-13), match à nombres
  aléatoires communs (D-09)

### Code de référence
- `kuhn_bayes/decision.py` — `action_values()`, `best_response()`, `best_response_value()` (base de l'oracle
  du regret)
- `kuhn_bayes/posterior.py` — `exact_posterior`, `sample_cpd`, `posterior_action_value`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `web/src/core/posterior/` : `posterior.ts` (`posteriorAt`), `mixture.ts`, `gibbs.ts`, `draws.ts`,
  `actionValue.ts` (`valueOf`, `actionValuesAt`, `isConstantAction`), `session.ts` (`drawJ1`, scripts,
  `toObserved`, `observe`), `learning.ts`, `reveal.ts`, `priors.ts`, `stats.ts`.
- `web/src/state/liveplay.svelte.ts` : partie de l'étape 2 (scripts, gains, situation keys, révélation) ; les
  agents s'y branchent main par main.
- `web/src/ui/` : `LiveGainCurve.svelte` (gain cumulé, curseur, masquage avant révélation), `ActionIntervals`,
  `ActionValueCard`, `MethodBadge`, `PosteriorNumber`, `PosteriorInterval`, `TruthNumber`, `PlayerControls`.
- `web/src/core/rng.ts` (`streamRng`, sfc32 `drawRng`, `STREAM_TAGS`) : flux séparés.
- `web/src/state/batches.ts` : calculs longs par lots interruptibles (moyenne sur de nombreux J1).
- `kuhn_bayes/decision.py` : meilleure réponse et valeurs d'action exactes pour l'oracle du regret.

### Established Patterns
- Exactitude : fixtures Python vérifiées par `--check` en CI ; golden tests à 1e-12 ; tout nombre approché
  porte sa marque.
- « Aucune donnée » et « impossible » sont `null` ; erreurs `PosteriorError`.
- i18n FR/EN avec parité des clés et garde du nombre de clés `live.*` (`web/tests/i18n.test.ts`).
- Accessibilité : `aria-disabled`, focus géré, une seule annonce `role="status"`, cibles de 44 px, rien ne
  déborde à 390 px, garde statique `live-static.test.ts`.
- e2e : sélecteurs limités à une section (les clés de texte sont partagées), pas de lib DOM dans les specs.

### Integration Points
- Nouvelle section `#agents` après `#jouer-j2`, lien dans la navigation de `App.svelte`.
- Nouveau store `agents.svelte.ts` alimenté par chaque main jouée dans `liveplay.svelte.ts`.
- Encarts de visite en tête de `Inference.svelte`/`Calculator.svelte` (module 1), `Estimation.svelte`/
  `Match.svelte` (module 2) et `Live.svelte` (module 3).
- Nouvelles fonctions Python (agents déterministes, regret) + fixture + test de concordance TS.

</code_context>

<specifics>
## Specific Ideas

- On doit voir qu'un horizon VOI long pousse à explorer et qu'un horizon court pousse à exploiter.
- Les bandes doivent montrer qu'un agent peut être meilleur en moyenne sans l'être sur chaque J1.
- Avec le prior trop confiant, la moyenne montre l'effet d'un prior faux sur les agents.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-agents-comparaison-et-visites-guidées*
*Context gathered: 2026-12-26*
