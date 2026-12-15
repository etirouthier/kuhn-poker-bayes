---
phase: "04"
slug: "module-3-posterior-en-ligne-et-partie-humaine"
status: approved
reviewed_at: "2026-12-15"
shadcn_initialized: false
preset: none
created: "2026-12-15"
---

# Phase 04 — UI Design Contract

> Contrat visuel et d'interaction de la phase 4 : le module 3, en deux sections de la page unique, `#apprentissage` (J1 tiré au hasard et caché, choix du prior, étape 1 : observer le posterior des six paramètres main après main sous une stratégie fixe de J2) et `#jouer-j2` (étape 2 : l'apprenant joue J2 contre le même J1, voit la valeur de chaque action avec son intervalle de crédibilité, et compare son gain cumulé à celui de Nash). Généré par gsd-ui-researcher, à vérifier par gsd-ui-checker.
>
> **Ce contrat étend 03-UI-SPEC.md (approuvé le 2026-12-11), lui-même extension de 02-UI-SPEC.md et de 01-UI-SPEC.md, et ne les redéfinit pas.** Tout ce qui n'est pas dit ici est hérité tel quel : jetons de `web/src/styles/tokens.css` (relus le 2026-12-15, inchangés depuis le commit 7f6c0bb de la phase 3), échelle d'espacement, quatre tailles et deux graisses, palette, `Frac`, `Flt`, `FltInterval`, bandeau fixe, cibles de 44 px, anneau de focus, conteneurs de tables défilants, `PlayerControls`, mouvement réduit, règle « couleur jamais seule », grammaire des graphiques.
>
> Convention de lecture : **[contexte]** = décision verrouillée de 04-CONTEXT.md (D-01 à D-19) ; **[phase 1]**, **[phase 2]**, **[phase 3]** = règle héritée ; **[choix Claude]** = valeur choisie ici dans la latitude laissée (aucune question posée à l'utilisateur : tout ce qui n'était pas verrouillé reçoit un défaut cohérent avec la phase 3) ; **[spike]** = valeur numérique que le spike obligatoire du posterior (ROADMAP, Research flag de la phase 4) mesure et que le plan inscrit comme constante exportée du moteur ; **[plan]** = point que le plan du moteur ou de l'interface doit respecter ou mesurer. Les **placeholders nommés** (`EXACT_BUDGET`, `GIBBS_CHAINS`…) sont listés dans « Points ouverts pour le spike » : le contrat dit **comment** chaque valeur est montrée, pas **combien** elle vaut.
>
> Principe directeur (valeur centrale du projet) : un nombre, une courbe ou une phrase faux ou approximatifs sans le dire seraient pires que rien. La phase 4 ajoute **deux risques nouveaux** à ceux de la phase 3 (copie qui dit autre chose que les nombres à côté, voir 03-REVIEW.md WR-01 à WR-05) : (1) pour la première fois, un même nombre a **deux propriétés indépendantes** : son **type** (fraction exacte, flottant, effectif : règle de la phase 3) et la **méthode** qui a produit le posterior (calcul exact, ou approché par Gibbs) ; la page ne doit jamais les confondre (voir « Deux axes : type et méthode ») ; (2) l'apprenant voit des **intervalles de crédibilité** et un **J1 caché** qu'on lui révèle : chaque phrase sur « la vraie valeur est dans l'intervalle » doit dépendre du prior réellement choisi (un intervalle qui manque la vraie valeur est normal une fois sur vingt avec le prior bien spécifié, et bien plus souvent avec les deux autres). Donc : (a) tout nombre du posterior passe par un unique composant `PosteriorNumber` (ou `PosteriorInterval`) qui porte `data-method` et sa marque ; (b) un nombre approché n'apparaît jamais sans sa marque ; (c) une valeur absente est `null`, jamais un nombre ; (d) chaque graphique illustre une table HTML ; (e) la couleur n'est jamais le seul signal ; (f) tout se fait au clavier ; (g) le mouvement réduit est respecté ; (h) 390 px reste utilisable ; (i) **aucune action n'est mise en avant** (D-13) ; (j) la carte cachée de J1 n'est jamais lue, jamais affichée, jamais présente dans le DOM.

---

## Couverture des exigences

| Exigence | Où le contrat la satisfait |
|----------|----------------------------|
| REF-04 posterior exact de la référence | Pas d'écran propre : le moteur TS du posterior exact est validé contre la fixture `posterior.json` (voir « Alignement avec le code existant »). L'interface expose son résultat avec le badge « exact » et le nombre de composantes du mélange (`MethodPanel`) |
| LIVE-01 J1 tiré et caché, CPD révélée | `#live-reglages` (loi de génération documentée, graine) ; `RevealPanel` et `RevealReport` (D-03, D-14) |
| LIVE-02 choix du prior | `PriorPicker` : trois pastilles (loi de génération, uniforme, trop confiant et décalé) et table des lois a priori (D-02) |
| LIVE-03 étape 1 sans exploration | `#live-observation` : J2 = Nash seulement, lecteur main par main, au plus 500 mains (D-04 à D-06) |
| LIVE-04 posterior à chaque main, cartes cachées comprises, intervalle, badge exact / approché | `PosteriorBoard` : six `ParamCard` (densité + bande), `PosteriorTable`, `MethodPanel`, `MethodBadge` sur chaque nombre et chaque graphique (D-07 à D-11) |
| LIVE-05 l'apprenant joue J2 | `#live-main` : `LiveHand` (main jouable contre le J1 caché) |
| LIVE-06 valeur de chaque action avec intervalle de crédibilité | `ActionValueCard` ×2 et `ActionIntervals`, **sans conseil** (D-13) ; `#live-gain` : gain cumulé de l'apprenant et de Nash sur les mêmes donnes (D-15) |
| LIVE-10 paramètre non appris avec la stratégie courante | Colonne « Apprentissage » de `PosteriorTable`, calculée sur la stratégie **effectivement jouée** (D-16) |
| WEB-02 / WEB-05 / WEB-06 / WEB-07 / WEB-08 (hérités) | Bilingue sans perte d'état ; graine visible et rejouable (graine propre au module) ; lecteur de la phase 2 pour l'étape 1 ; fractions, flottants et méthode marqués ; clavier, mouvement réduit, couleur non seule : sections dédiées |

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none **[phase 1]** (pile Svelte 5 + Vite + TypeScript ; shadcn/ui est réservé à React, donc la porte d'initialisation shadcn ne s'applique pas ; **aucun paquet npm ajouté en phase 4** : les graphiques sont du SVG fait main) |
| Preset | not applicable |
| Component library | none : composants Svelte 5 maison, CSS à portée de composant, jetons en propriétés CSS personnalisées **[phase 1]** |
| Icon library | none : SVG en ligne fait main (viewBox 24, trait 2 px `currentColor`, extrémités arrondies, `aria-hidden="true"`). Nouvelles icônes de la phase : cible (méthode « exact »), points dispersés (méthode « approché (Gibbs) »), dés (méthode « par tirages », conditionnelle), œil (révéler), cadenas (contrôle verrouillé), flèche de saut (+10, +100), croix et coche (« dans l'intervalle : non / oui »), tiret cerclé (déjà livré en phase 3, réutilisé), œil barré (carte cachée, déjà livré) |
| Font | pile système, `font-variant-numeric: tabular-nums` **[phase 1]** |
| Jetons | `web/src/styles/tokens.css`. **Aucune nouvelle couleur, aucun nouveau jeton, aucune nouvelle durée.** `--chart-marker: 8px` (phase 3) est réutilisé. `--destructive` (jusqu'ici inutilisé) reçoit **un seul usage** : le bouton de confirmation de « Recommencer la partie » (voir « Color ») |
| Thème | clair uniquement **[phase 1]** |
| Component inventory | `Tool: none` : aucun système de composants installé, donc rien à énumérer côté bibliothèque. Les composants maison **existants** sont énumérés avec leur provenance dans « Composants réutilisés (existants) » ; les composants **à écrire** sont dans « Nouveaux composants ». Liste non exhaustive, jamais une liste fermée |

---

## Spacing Scale

Échelle héritée, multiples de 4 uniquement : xs 4 · sm 8 · md 16 · lg 24 · xl 32 · 2xl 48 · 3xl 64.

Usage propre à la phase 4 :

| Token | Usage dans le module |
|-------|----------------------|
| xs 4px | écart icône-libellé, marque de méthode et nombre, indices `<sub>` |
| sm 8px | padding des cellules de tables, écart entre pastilles et entre boutons de saut, écart entre un graphique et sa légende |
| md 16px | padding des blocs, des cartes de paramètre et des cadres de graphique, marge latérale de page sur téléphone, écart entre champs de réglage |
| lg 24px | écart entre blocs d'une sous-section ; **écart minimal entre le bouton « Révéler J1 » et les contrôles de lecture** (un clic accidentel révèle J1 : voir `RevealPanel`) |
| xl 32px | écart entre les deux colonnes à partir de 960 px ; écart entre sous-sections sur téléphone |
| 2xl 48px | écart entre sous-sections à partir de 640 px ; écart entre les sections `#match`, `#apprentissage` et `#jouer-j2` |
| 3xl 64px | inchangé (bas de page) |

Exceptions (toutes multiples de 4) :
- Cible tactile minimale **44 px** pour : pastilles de prior, champ de graine, « Nouveau J1 », boutons de lecture et de saut (+10, +100), curseur de main, boutons d'action de J2, « Main suivante », « Révéler J1 », « Recommencer la partie » et ses deux boutons de confirmation, « Arrêter le calcul », bascules de tableau, interrupteurs, liens de la navigation interne.
- Gabarits des graphiques SVG (largeur de `viewBox` toujours **360**, donc texte ≥ 14 px à 390 px ; largeur 100 %, max 560 px) : `PosteriorDensity` `0 0 360 176` ; `PosteriorBand` `0 0 360 192` ; `ActionIntervals` `0 0 360 152` ; `LiveGainCurve` `0 0 360 264`. Marge gauche 48 px, marge basse 28 px (axe). **Une carte de paramètre ne descend jamais sous 360 px de large** : c'est pourquoi la grille des six cartes n'a jamais plus de **deux colonnes** (voir « Disposition »).
- Marqueurs : **8 px** (`--chart-marker`) ; trait des séries 2 px, série d'emphase 3 px ; quadrillage 1 px `--border`. Marque de méthode dans un nombre : 16 px de côté (icône), cible non interactive. Badge de méthode : hauteur minimale 28 px, rayon `--radius-pill`, bordure 2 px.
- Tables : hauteur maximale 320 px avec défilement vertical interne et en-tête collant, dans un conteneur `role="region" tabindex="0"` **positionné** (`position: relative`, leçon de 5cee604 : un élément `visually-hidden` dans une table déborde sinon) ; les tables larges défilent en horizontal à 390 px, **première colonne collante** (fond `--surface`, filet droit 1 px).
- Filets : 1 px (séparateurs, quadrillage) ; 2 px (bordure d'élément actif, de badge, de focus) ; 3 px (curseur de main courante sur une bande, bordure gauche de la ligne active).
- `scroll-margin-top: 76px` s'applique à toutes les `<section id>` du module, sous-sections comprises (règle globale de `tokens.css`). Points de rupture inchangés : 480, 640, 960.

---

## Typography

Exactement **quatre tailles et deux graisses**, héritées : Body 16/400 (interligne 1,5) · Label 14/400 et 14/600 (1,4) · Heading 20/600 (1,2) · Display 28/600 (1,2). Aucune taille ni graisse nouvelle. **L'italique n'est pas une graisse** : il reste la marque des valeurs flottantes (phase 3).

| Élément | Taille / graisse |
|---------|------------------|
| `<h2>` des deux sections (`live.title`, `live.play.title`) | Heading 20/600 |
| `<h3>` de sous-section | 16/600 |
| `<h4>` de carte de paramètre (symbole + libellé), de bloc | Label 14/600 |
| Phrases de la page, lectures calculées, phrases de la révélation | Body 16/400 |
| Notations des en-têtes (`θ_V`, `φ_D`), notes, légendes, textes de marqueur, texte des badges | Label 14/400 ; badges, en-têtes de colonne, noms de séries en 14/600 |
| **Valeur focale de `#jouer-j2`** : l'écart de gain cumulé entre l'apprenant et Nash (`lv-gap`, entier signé exact) | Display 28/600 (le `Frac` hérite de la taille du conteneur) |
| Nombres des tables (Frac, Flt, entiers) | Body 16/400 ; 16/600 pour la moyenne a posteriori (colonne focale). Le gras ne désigne jamais la « meilleure » valeur d'une colonne ni la meilleure action (il ne classe pas) |
| Texte SVG (graduations, mots de marqueur) | 14/400 ; étiquettes directes 14/600 ; viewBox de 360 de large |

Règles propres :
- Noms de paramètres : **symboles indépendants de la langue** `θ_V`, `θ_D`, `θ_R` (J1 mise) et `φ_V`, `φ_D`, `φ_R` (J1 suit après un check puis une mise de J2), `withSubscripts` de `web/src/ui/notation.ts` **[phase 1, phase 3]**. Pas de graphie « chapeau ». Une moyenne a posteriori se distingue de la vraie valeur et du prior par sa **colonne**, sa **marque** et son **badge**, jamais par un accent combinant.
- Lois Bêta : « Bêta({a}, {b}) » en français, « Beta({a}, {b}) » en anglais ; `a` et `b` sont des **effectifs** (entiers, `formatCount`), pas des fractions.
- Signe moins U+2212 ; séparateurs de milliers et décimal selon la langue (`format.ts`) ; niveau de crédibilité (« 95 % ») produit par une fonction du moteur de format à partir de `CREDIBLE_LEVEL`, jamais écrit dans un dictionnaire.

---

## Color

Répartition 60 / 30 / 10 **[phase 1]**, inchangée. **Aucune couleur n'est ajoutée.**

| Role | Value | Usage dans le module |
|------|-------|----------------------|
| Dominant (60 %) | `--bg #FAF9F6`, `--surface #FFFFFF` | fond de page, cellules de tables |
| Secondary (30 %) | `--panel #EFF2F6`, `--border-strong #6F7A8C` | fond des graphiques SVG, des cartes de paramètre, du panneau de méthode et des blocs de réglage ; en-têtes de tables ; cartes cachées |
| Accent (10 %) | `--accent #1D5FD1`, `--accent-soft #E4EDFB` | voir la liste réservée ci-dessous |
| Destructive | `--destructive #B42318` | **un seul usage** : le bouton de confirmation « Abandonner {k} mains jouées et recommencer » (texte + bordure 2 px + icône croix, jamais la couleur seule). Aucune autre action du module n'est destructive : « Nouveau J1 », changer de prior, tout cela est **verrouillé** (`aria-disabled` + texte) pendant qu'une partie est en cours, justement parce que les décisions de l'apprenant ne se rejouent pas depuis la graine |

**Accent reserved for** (liste de la phase 3 : les points 1 à 12 sont hérités sans changement de sens ; les 13 et 14 sont nouveaux **[choix Claude]**) :
1. l'état sélectionné des cartes de J2 et des jetons d'action de J1 ;
2. les pastilles cochées (**dont les trois pastilles de prior**), bordure 2 px + fond `--accent-soft` ;
3. remplissage et pouce des curseurs (`accent-color`), y compris le curseur de main de l'étape 1 et celui de `LiveGainCurve` ;
4. l'anneau de focus clavier ;
5. les boutons primaires : lecture/pause du lecteur de l'étape 1 **et « Main suivante »** (seul bouton primaire nouveau) ;
6. les liens du texte et de la navigation ;
7. l'élément « en cours » : **la main affichée sur chaque bande** (trait vertical 3 px et marqueur) ;
8. l'accent n'est jamais utilisé pour un nombre, un titre, un badge de type ou de méthode, ni un état de concordance ;
9. la ligne ou la donne sélectionnée (fond `--accent-soft`, bordure gauche 3 px, mot « affichée » en texte) ;
10. le curseur de main sur `LiveGainCurve` (trait vertical 3 px) ;
11. **les séries de graphiques n'utilisent jamais l'accent** : ni le posterior, ni le prior, ni la vraie valeur, ni « Vous », ni Nash : seulement `--text`, `--text-muted` et `--border-strong` ;
12. aucun autre usage ;
13. **aucun des deux boutons d'action de J2 n'est primaire ni accentué** : ils sont tous deux du même style neutre (fond `--surface`, bordure 2 px `--border-strong`), pour qu'aucune action ne paraisse recommandée (D-13) ;
14. le bouton « Révéler J1 » n'est pas primaire : style neutre, comme les boutons d'action.

Couleurs sémantiques :

| Role | Value | Usage |
|------|-------|-------|
| Success | `--success` / `--success-soft` | **non utilisé** : « dans l'intervalle » n'est pas un succès coloré, il est écrit (coche + « oui ») |
| Warning | `--warning` sur `--warning-soft`, bordure `--warning-border` | **uniquement** le bloc défensif `ImpossibleBlock` (observation impossible sous le prior : ne doit jamais arriver, voir « États »). **Pas** pour « approché (Gibbs) », « diagnostic au-dessus du seuil », « non appris avec votre stratégie », « verrouillé » : ce sont des informations, rendues neutres (texte + icône sur `--panel`) |

### Deux axes : type et méthode (le point délicat de la phase)

Un nombre du posterior a **deux** propriétés, rendues par **deux** marques distinctes, qui ne se remplacent jamais :

| Axe | Valeurs | Marque | Où |
|-----|---------|--------|----|
| **Type** (phase 3, inchangé) | exact (`Frac`), flottant (`Flt`, « ≈ », italique), effectif (entier) | composant, italique, badge d'en-tête rectangulaire : plein pour l'exact, **pointillé 2 px** pour le flottant | en-tête de colonne ou de bloc |
| **Méthode** (nouveau) | **exact** (calcul exact du posterior, sans tirage), **approché (Gibbs)** (tirages), **par tirages** (conditionnelle, voir plus bas) | `MethodBadge` en **pastille** (rayon `--radius-pill`) : « exact » = bordure **pleine** 2 px `--text` + icône cible ; « approché (Gibbs) » = bordure **tiretée** `6 4` 2 px `--text` + icône points dispersés ; « par tirages » = bordure **double** 3 px + icône dés | sur **chaque graphique** et **chaque en-tête de colonne** de nombres du posterior ; en marque compacte (icône 16 px + texte masqué) dans **chaque nombre** |

- **Tous les nombres du posterior sont des flottants** (moyennes, bornes, largeurs, valeurs des actions, diagnostic) : ils portent « ≈ », l'italique et le badge de type pointillé, **qu'ils soient « exacts » ou « approchés »**. « Exact » dit **comment le posterior est calculé** (un calcul exact de mélange de produits de Bêta, sans tirage au hasard) ; il ne dit pas que le nombre est une fraction. La note `live.kind.note` l'explique, visible une fois par sous-section qui affiche des nombres du posterior. Seules **les moyennes a priori** (Bêta(a, b) à paramètres entiers, donc a/(a+b) exact) sont des **fractions** (`Frac`) ; **les paramètres a et b** sont des effectifs.
- **La vraie valeur** de J1 (tirage de la loi de génération) est un nombre à virgule exactement mémorisé qui a servi à jouer J1 : ce n'est **pas** une estimation. Elle est rendue par `Flt` (« ≈ », italique : l'affichage est arrondi) sous un badge dédié `live.truth.kind`, **jamais** sous le badge « estimation » de la phase 3 (faux ici).
- **Règle de la marque** (testable) : tout élément `[data-source="posterior"]` porte `data-method` ∈ {`exact`, `gibbs`, `sampled`} et, dans le même élément, la marque compacte correspondante. Aucun nombre du posterior n'est rendu hors de `PosteriorNumber` / `PosteriorInterval` (garde statique, comme la garde de `Flt`). **Une approximation n'est jamais présentée comme exacte** : la méthode d'un nombre est celle que **le moteur renvoie avec ce nombre**, pas celle de l'étape affichée.
- **`par tirages` (conditionnelle [spike])** : si le spike conclut qu'un nombre dérivé (typiquement l'intervalle de la valeur d'une action, étape 2) s'obtient en **tirant des CPD dans un posterior exact**, ce nombre n'est **pas** « exact » même si le posterior l'est. Le moteur renvoie alors `method: 'sampled'` et l'interface montre la troisième marque, avec la phrase `live.method.sampled.long`. Si le spike trouve un calcul sans tirage, la marque et les clés `*.sampled.*` ne sont pas utilisées (les clés restent dans le catalogue, parité oblige, mais ne sont jamais rendues : test d'absence).

### Graphiques (SVG fait main)

Hérité de la phase 3 : fond `--panel`, rayon 8 px, padding 16 px, quadrillage 1 px `--border`, axes 1 px `--border-strong`, texte `--text-muted` (≥ 6:1) sauf noms de séries, **forme + trait + étiquette directe + légende HTML**, jamais teinte seule, aucun survol requis, `role="img"` + `aria-labelledby` (titre + `…alt`), aucun nombre de donnée écrit dans un SVG (seulement des mots traduits et des graduations de constantes du moteur), chaque valeur dans une table HTML associée.

Encodage de la phase 4 (légende HTML sous chaque graphique, pictogrammes identiques) :

| Objet | Rendu | Trait / marque |
|-------|-------|----------------|
| **Prior** (densité) | courbe lisse | **pointillé court `2 4`**, 2 px `--text-muted` (la même grammaire que la série « naïf » de la phase 3, mais sur un graphique propre dont la légende dit « prior ») |
| **Posterior exact** (densité) | courbe lisse | plein 3 px `--text` |
| **Posterior approché (Gibbs)** (densité) | **histogramme en escalier** (`HIST_BINS` cases fixes sur [0 ; 1], contour plein 3 px `--text`, aucun lissage) | l'escalier, et non la courbe lisse, **est le signe visuel de l'approximation** : pas d'estimation par noyau (elle déborde de [0 ; 1] près des bords, où vivent φ_R = 1 et θ_D = 0) |
| **Moyenne a posteriori** (densité, bande) | disque plein 8 px `--text` | sur la courbe et sur la ligne de moyenne |
| **Intervalle à 95 %** (densité) | **barre horizontale 2 px `--text` avec deux capuchons**, posée sous l'axe de 0 à 1 | quantiles 2,5 % et 97,5 % (équiqueue, D-09) |
| **Bande** (au fil des mains) | ligne de moyenne pleine 2 px `--text` ; surface entre les bornes **pleine** `--text-muted` à 0,2 d'opacité + bords 1 px pour un segment **exact** ; **hachurée** (traits à 45° `--text-muted`, même motif que la barre de l'étape E de la phase 3) pour un segment **approché** | le motif, jamais la teinte, distingue exact et approché |
| **Bascule exact → Gibbs** (bande) | trait vertical 2 px `--text` + mot `live.switch.mark` (14/600) | à la main de bascule |
| **Main affichée** (bande) | trait vertical 3 px `--accent` + disque | accent n° 7 |
| **Vraie valeur** (après révélation) | **losange plein `--text`** sur la densité (sur l'axe, avec un trait vertical 2 px) ; **ligne horizontale pleine 2 px `--text`** sur la bande, losange à son extrémité droite | même forme que « vraie valeur / oracle » de la phase 3 |
| **Vous** (`LiveGainCurve`) | plein 3 px `--text` + disques | série d'emphase |
| **Nash** (`LiveGainCurve`) | tirets `8 6` 2 px `--text-muted` + triangles | identique à la phase 3 |
| **Valeur d'une action** (`ActionIntervals`) | disque 8 px (moyenne) + barre 2 px à capuchons (intervalle) | une ligne par action, même axe, **ni tri, ni teinte, ni gras** : aucune ligne n'est mise en avant |

Contraste vérifié (recalculé depuis `tokens.css`, mêmes valeurs qu'en phase 3) : `--text` sur `--panel` ≈ 12:1, `--text-muted` sur `--panel` ≈ 6,4:1, `--border-strong` sur `--panel` ≈ 3,6:1 (≥ 3:1 pour les tracés non textuels). `--destructive` sur `--surface` ≥ 4,5:1 (jeton de la phase 1).

---

## Copywriting Contract

Chaque texte existe en français ET en anglais (WEB-02) ; les paramètres `{x}` sont identiques dans les deux langues (test de parité). **Aucun nombre du jeu n'est écrit dans un texte** : nombre de mains, limites, `{a}`, `{b}`, nombre de composantes, de chaînes, de tirages, seuil de diagnostic, niveau de crédibilité, bornes d'axe viennent du moteur ou des constantes exportées. Vocabulaire **[phase 1]** : Valet / Dame / Roi (EN Jack / Queen / King), « mise / check / suit / couche » (EN bet / check / call / fold), joueurs **J1 / J2** (EN **P1 / P2**). Typographie française : U+00A0 devant « : ; ? ! » et à l'intérieur des guillemets « … ».

**Leçon de la revue de la phase 3 appliquée** (03-REVIEW WR-01 à WR-05) : une note ne doit dire que ce qui est vrai **pour la cellule qu'elle accompagne**. Ici, trois textes dépendent d'un état et ont **une clé par état** (jamais une phrase unique qui sert à tous) : la phrase de révélation (prior bien spécifié ou non, dans l'intervalle ou non), la ligne de méthode (exact ou Gibbs), la ligne d'apprentissage (alimenté, pas encore d'occasion, non appris).

| Element | Copy |
|---------|------|
| Primary CTA | FR : **Main suivante** (`live.play.next`) — EN : **Next hand**. Seul bouton primaire nouveau (étape 2, après la fin d'une main). Étape 1 : lecture du lecteur, `ctl.play` de phase 2 |
| Secondary CTA | **Révéler J1** / **Reveal P1** (`live.reveal.run`) ; **Nouveau J1** / **New P1** (`live.seed.new`) ; **Recommencer la partie** / **Restart the game** (`live.restart`) ; **Arrêter le calcul** / **Stop the computation** (`est.rep.cancel`, réutilisée) |
| Empty state heading | Observation à la main 0 : **Aucune main observée** / **No hand observed yet** (`live.obs.empty.title`). Courbe de gain : **Pas encore de main jouée** / **No hand played yet** (`live.gain.empty.title`) |
| Empty state body | « Vous voyez seulement le prior. Lancez la lecture ou passez à la main suivante : le posterior se met à jour à chaque main. » (`live.obs.empty.body`). « Jouez une main : la courbe de gain apparaît ici. » (`live.gain.empty.body`) |
| Error state | **Observation impossible** (`bayes.impossible.title`, clé de phase 1) suivie de `live.err.impossible` (défensif : le problème, ces coups ont une probabilité nulle avec ce prior ; la sortie, choisir un autre prior ou une autre graine). Second état : `live.err.compute` (le calcul s'est arrêté sur une erreur ; le posterior reste affiché à la main {k} ; essayer de nouveau ou tirer un nouveau J1). Troisième, **non bloquant** : `live.method.diag.high` (les chaînes de Gibbs ne s'accordent pas encore : lire les bornes avec prudence). Aucun repli uniforme, aucune division par zéro, jamais « NaN » |
| Destructive confirmation | **Recommencer la partie** : « Abandonner {k} mains jouées et recommencer » (`live.restart.confirm`), précédé de « Vos décisions ne peuvent pas être rejouées depuis la graine : elles seront perdues. » (`live.restart.warn`) ; sortie : « Garder la partie » (`live.restart.cancel`). Confirmation **en ligne**, sans boîte modale (aucune trappe de focus, hérité) |

### Catalogue bilingue

« (nouvelle) » = clé à ajouter à `fr.ts` et `en.ts`. **Toutes les clés `live.*`, `nav.live` et `nav.liveplay` sont nouvelles.** Clés des phases 1 à 3 réutilisées (non répétées) : `action.*`, `card.*` (dont `card.X.short`, `card.X.name`), `est.param.bet`, `est.param.call`, `est.col.param`, `est.nodata`, `est.kind.exact`, `est.kind.float`, `est.kind.float.note`, `est.seed.label`, `est.seed.invalid`, `est.busy`, `est.rep.cancel`, `est.hist.selected`, `bayes.impossible.title`, `frac.*`, `ctl.*`, `player.j1.long`, `player.j2.long`, `hand.you`, `hand.j1card`, `hand.j1card.hidden`, `hand.a1`, `hand.choose`, `hand.reply`, `hand.result.j2fold`, `hand.result.j1fold`, `hand.result.showdown`, `hand.gain`, `mt.curve.scrub`, `mt.curve.at`, `mt.curve.cursor`, `mt.s.nash`.

**Navigation et sections**

| Clé | Français | English |
|-----|----------|---------|
| `nav.live` | Apprentissage | Learning |
| `nav.liveplay` | Jouer J2 | Play P2 |
| `live.title` | Apprentissage en ligne : un J1 caché | Online learning: a hidden P1 |
| `live.lead` | Un J1 a été tiré au hasard et vous ne le voyez pas. Avant la première main, vous choisissez ce que vous croyez de lui : c'est le prior. Main après main, le posterior corrige cette croyance. D'abord J2 suit une stratégie fixe et vous regardez ; ensuite c'est vous qui jouez J2. | A P1 was drawn at random and you cannot see it. Before the first hand, you choose what you believe about it: this is the prior. Hand after hand, the posterior corrects that belief. First P2 follows a fixed strategy and you watch; then you play P2 yourself. |
| `live.nav.aria` | Parties du module Apprentissage en ligne | Parts of the Online learning module |
| `live.nav.setup` | Réglages | Settings |
| `live.nav.obs` | Observation | Observation |
| `live.nav.hand` | Main en cours | Current hand |
| `live.nav.post` | Posterior | Posterior |
| `live.nav.gain` | Gain | Gain |
| `live.busy` | Calcul du posterior jusqu'à la main {k}… | Computing the posterior up to hand {k}… |

**Réglages : J1 caché, prior, graine (LIVE-01, LIVE-02)**

| Clé | Français | English |
|-----|----------|---------|
| `live.setup.title` | Le J1 caché et votre prior | The hidden P1 and your prior |
| `live.truth.lead` | Chacune des six probabilités de J1 est tirée au hasard dans une loi Bêta, indépendamment des autres. Ces lois favorisent un J1 qui ressemble à un joueur : peu de mises avec le Valet, souvent avec le Roi, un suivi surtout avec le Roi. Vous ne voyez pas ce tirage tant que vous ne le demandez pas. | Each of P1's six probabilities is drawn at random from a Beta law, independently of the others. These laws favour a P1 that looks like a player: few bets with the Jack, often with the King, calling mostly with the King. You do not see this draw until you ask for it. |
| `live.prior.group` | Choix du prior | Choice of the prior |
| `live.prior.spec` | Loi de génération | Generating law |
| `live.prior.spec.why` | Le prior bien spécifié : c'est la loi qui a tiré J1. Ses intervalles sont calibrés. | The well-specified prior: it is the law that drew P1. Its intervals are calibrated. |
| `live.prior.flat` | Uniforme | Uniform |
| `live.prior.flat.why` | « Je ne sais rien » : la même Bêta({a}, {b}) pour chaque paramètre, plus large que la loi de génération. | “I know nothing”: the same Beta({a}, {b}) for every parameter, wider than the generating law. |
| `live.prior.wrong` | Trop confiant et décalé | Overconfident and off-target |
| `live.prior.wrong.why` | Un J1 qui ne mise et ne suit qu'avec le Roi, avec beaucoup de certitude. Ce n'est pas la loi qui a tiré J1 : le posterior part loin de la vraie valeur, et vous mesurez combien de mains il faut pour le corriger, s'il y arrive. | A P1 that bets and calls only with the King, with great certainty. This is not the law that drew P1: the posterior starts far from the true value, and you measure how many hands it takes to correct it, if it does. |
| `live.prior.table.caption` | Lois a priori des six paramètres pour le prior choisi | A priori laws of the six parameters for the chosen prior |
| `live.col.prior` | Loi a priori | A priori law |
| `live.col.priormean` | Moyenne a priori | A priori mean |
| `live.col.strength` | Force (a + b) | Strength (a + b) |
| `live.beta` | Bêta({a}, {b}) | Beta({a}, {b}) |
| `live.prior.note` | Chaque loi a priori est une Bêta : a et b se lisent comme des mains imaginaires, a où J1 fait ce coup, b où il ne le fait pas. Après chaque main, le posterior reste un mélange de Bêta. Les moyennes a priori sont des fractions exactes ; elles ne suivent pas les nombres du posterior (voir plus bas). | Each a priori law is a Beta: a and b read as imaginary hands, a where P1 makes this move, b where it does not. After each hand, the posterior stays a mixture of Betas. The a priori means are exact fractions; they do not follow the posterior numbers (see below). |
| `live.seed.hint` | Même graine : même J1, mêmes mains observées, mêmes donnes. | Same seed: same P1, same observed hands, same deals. |
| `live.seed.new` | Nouveau J1 | New P1 |
| `live.seed.changed` | Nouvelle graine : {seed}. J1 est tiré de nouveau et reste caché ; l'observation repart de la main 0. | New seed: {seed}. P1 is drawn again and stays hidden; the observation restarts from hand 0. |
| `live.prior.changed` | Prior choisi : {prior}. J1 et les mains sont les mêmes ; le posterior repart de la main 0. | Prior chosen: {prior}. P1 and the hands are the same; the posterior restarts from hand 0. |
| `live.locked` | Le J1, la graine et le prior sont verrouillés pendant la partie : recommencez la partie pour les changer. | P1, the seed and the prior are locked during the game: restart the game to change them. |

**Révélation de J1 (D-03, D-14)**

| Clé | Français | English |
|-----|----------|---------|
| `live.reveal.run` | Révéler J1 | Reveal P1 |
| `live.reveal.done` | J1 est révélé : sa vraie CPD est marquée sur chaque graphique. Vous pouvez continuer. | P1 is revealed: its true CPD is marked on every chart. You can carry on. |
| `live.reveal.title` | La vraie CPD de J1 et le posterior | P1's true CPD and the posterior |
| `live.reveal.at` | Posterior après {n} mains. | Posterior after {n} hands. |
| `live.reveal.in` | {param} : la vraie valeur, {true}, est dans l'intervalle à {level} {interval}. | {param}: the true value, {true}, is inside the {level} interval {interval}. |
| `live.reveal.out` | {param} : la vraie valeur, {true}, est hors de l'intervalle à {level} {interval}. | {param}: the true value, {true}, is outside the {level} interval {interval}. |
| `live.reveal.since` | Elle reste dans l'intervalle à chaque main depuis la main {k}. | It stays inside the interval at every hand since hand {k}. |
| `live.reveal.count` | {k} des {n} paramètres ont leur vraie valeur dans l'intervalle à {level}. | {k} of the {n} parameters have their true value inside the {level} interval. |
| `live.reveal.expect.spec` | Avec le prior bien spécifié, un intervalle à {level} manque la vraie valeur en moyenne {miss} fois sur 100 : en manquer un de temps en temps n'est pas un bogue. | With the well-specified prior, a {level} interval misses the true value {miss} times in 100 on average: missing one now and then is not a bug. |
| `live.reveal.expect.other` | Ce prior n'est pas celui qui a tiré J1 : un intervalle à {level} peut manquer la vraie valeur plus souvent que {miss} fois sur 100. | This prior is not the one that drew P1: a {level} interval can miss the true value more often than {miss} times in 100. |
| `live.reveal.edge` | Un intervalle qui laisse de côté 0 ou 1 n'est pas un bogue : une loi Bêta ne met aucune masse en 0 ni en 1, même quand la vraie valeur en est très proche. | An interval that leaves out 0 or 1 is not a bug: a Beta law puts no mass at 0 or at 1, even when the true value is very close to it. |
| `live.truth.kind` | valeur tirée (≈, arrondie à l'affichage) | drawn value (≈, rounded for display) |
| `live.truth.kind.note` | La vraie valeur est le nombre qui a servi à jouer J1 ; seul son affichage est arrondi. Ce n'est pas une estimation. | The true value is the number used to play P1; only its display is rounded. It is not an estimate. |
| `live.col.truth` | Vraie valeur | True value |
| `live.col.inside` | Dans l'intervalle | Inside the interval |
| `live.inside.yes` | oui | yes |
| `live.inside.no` | non | no |

**Étape 1 : observation (LIVE-03, LIVE-04, D-04 à D-06)**

| Clé | Français | English |
|-----|----------|---------|
| `live.obs.title` | Étape 1 : observer sans jouer | Step 1: observe without playing |
| `live.obs.lead` | J2 suit la stratégie de Nash et ne change rien. À chaque main, vous voyez ce que J2 voit : les coups, et la carte de J1 seulement si elle est montrée. Le posterior des six paramètres se met à jour main après main. | P2 follows Nash's strategy and changes nothing. At each hand, you see what P2 sees: the moves, and P1's card only if it is shown. The posterior of the six parameters updates hand after hand. |
| `live.obs.max` | L'observation s'arrête à {max} mains. | The observation stops at {max} hands. |
| `live.obs.pos` | Main {k} sur {n} | Hand {k} of {n} |
| `live.obs.pos.zero` | Main 0 : le prior seul, aucune main observée. | Hand 0: the prior alone, no hand observed. |
| `live.obs.empty.title` | Aucune main observée | No hand observed yet |
| `live.obs.empty.body` | Vous voyez seulement le prior. Lancez la lecture ou passez à la main suivante : le posterior se met à jour à chaque main. | You only see the prior. Start playback or go to the next hand: the posterior updates at each hand. |
| `live.obs.jump` | +{n} mains | +{n} hands |
| `live.obs.jump.aria` | Avancer de {n} mains | Advance by {n} hands |
| `live.obs.stopped` | Calcul arrêté : le posterior est affiché à la main {k}. | Computation stopped: the posterior is shown at hand {k}. |
| `live.obs.end` | Fin de l'observation : {max} mains. | End of the observation: {max} hands. |
| `live.obs.locked` | L'observation est figée pendant la partie : elle fournit le posterior de départ. | The observation is frozen during the game: it provides the starting posterior. |
| `live.hand.title` | Main {k} | Hand {k} |
| `live.hand.moves` | J2 a la carte {c2}. Coups : {moves}. | P2 holds the {c2}. Moves: {moves}. |
| `live.hand.c1.shown` | Carte de J1 montrée : {card}. | P1's card shown: {card}. |
| `live.hand.c1.hidden` | Carte cachée : la mise à jour mélange les cartes possibles. | Card hidden: the update mixes the possible cards. |

**Méthode de calcul et précision (D-07, D-10)**

| Clé | Français | English |
|-----|----------|---------|
| `live.method.group` | Méthode de calcul du posterior | How the posterior is computed |
| `live.method.exact` | exact | exact |
| `live.method.gibbs` | approché (Gibbs) | approximate (Gibbs) |
| `live.method.sampled` | par tirages | by sampling |
| `live.method.exact.long` | Exact : le posterior est calculé sans aucun tirage au hasard (un mélange de produits de lois Bêta). Les nombres affichés sont arrondis et restent en virgule flottante (≈). | Exact: the posterior is computed with no random draw (a mixture of products of Beta laws). The displayed numbers are rounded and stay in floating point (≈). |
| `live.method.gibbs.long` | Approché (Gibbs) : le posterior est estimé par des tirages au hasard. Ces nombres changent un peu avec la graine de Gibbs et ne sont jamais exacts. | Approximate (Gibbs): the posterior is estimated by random draws. These numbers change a little with the Gibbs seed and are never exact. |
| `live.method.sampled.long` | Par tirages : le posterior est exact, mais ce nombre est estimé en tirant des CPD dans ce posterior. Il change un peu avec la graine. | By sampling: the posterior is exact, but this number is estimated by drawing CPDs from that posterior. It changes a little with the seed. |
| `live.method.exact.line` | Posterior exact à la main {k} : un mélange de {m} composantes (limite : {budget}). | Exact posterior at hand {k}: a mixture of {m} components (limit: {budget}). |
| `live.method.gibbs.line` | Posterior approché par Gibbs à la main {k} : {chains} chaînes de {iters} tirages, dont {burn} d'échauffement. | Posterior approximated by Gibbs at hand {k}: {chains} chains of {iters} draws, {burn} of them warm-up. |
| `live.method.diag` | Diagnostic ({name}) : {value}, maximum sur les six paramètres ; seuil {thr}. | Diagnostic ({name}): {value}, maximum over the six parameters; threshold {thr}. |
| `live.method.diag.high` | Les chaînes ne s'accordent pas encore : lisez ces bornes avec prudence. | The chains do not agree yet: read these bounds with caution. |
| `live.switch.line` | Le calcul est exact jusqu'à la main {last}. À partir de la main {first}, le mélange dépasse {budget} composantes : le posterior est alors approché par Gibbs. Avant cette main, il redevient exact si vous revenez en arrière. | The computation is exact up to hand {last}. From hand {first} on, the mixture exceeds {budget} components: the posterior is then approximated by Gibbs. Before that hand, it becomes exact again if you go back. |
| `live.switch.none` | Le calcul est resté exact jusqu'à la main {k}. | The computation has stayed exact up to hand {k}. |
| `live.switch.announce` | À la main {k}, le calcul exact devient trop long : à partir d'ici, le posterior est approché par Gibbs. | At hand {k}, the exact computation becomes too long: from here on, the posterior is approximated by Gibbs. |
| `live.switch.mark` | bascule | switch |
| `live.kind.note` | Les nombres du posterior sont en virgule flottante : « ≈ » et l'italique les distinguent des fractions exactes (les moyennes a priori). Le badge « exact » ou « approché (Gibbs) » dit comment le posterior a été calculé, pas si le nombre est une fraction. | The posterior numbers are in floating point: “≈” and italics set them apart from exact fractions (the a priori means). The badge “exact” or “approximate (Gibbs)” says how the posterior was computed, not whether the number is a fraction. |

**Posterior : cartes, graphiques, table (D-08, D-09)**

| Clé | Français | English |
|-----|----------|---------|
| `live.board.title` | Le posterior des six paramètres | The posterior of the six parameters |
| `live.density.title` | Densité à la main {k} | Density at hand {k} |
| `live.density.alt` | Graphique : densité a priori (pointillés) et a posteriori du paramètre {param} sur l'axe de 0 à 1, à la main {k}, avec la moyenne et l'intervalle à {level}. La moyenne et l'intervalle sont dans le tableau. | Chart: a priori (dotted) and a posteriori density of parameter {param} on the axis from 0 to 1, at hand {k}, with the mean and the {level} interval. The mean and the interval are in the table. |
| `live.band.title` | Moyenne et intervalle au fil des mains | Mean and interval over the hands |
| `live.band.alt` | Graphique : moyenne et intervalle à {level} du paramètre {param} selon le nombre de mains, de 0 à {max}. Les mêmes nombres sont dans le tableau des mains. | Chart: mean and {level} interval of parameter {param} by number of hands, from 0 to {max}. The same numbers are in the hands table. |
| `live.band.table.show` | Afficher le tableau des mains | Show the hands table |
| `live.band.table.hide` | Masquer le tableau des mains | Hide the hands table |
| `live.band.table.caption` | Moyenne et intervalle de {param} à chaque main | Mean and interval of {param} at each hand |
| `live.col.hand` | Main | Hand |
| `live.col.method` | Méthode | Method |
| `live.col.mean` | Moyenne | Mean |
| `live.col.lo` | Borne basse | Lower bound |
| `live.col.hi` | Borne haute | Upper bound |
| `live.col.width` | Largeur | Width |
| `live.table.caption` | Prior, posterior et apprentissage des six paramètres à la main {k} | Prior, posterior and learning of the six parameters at hand {k} |
| `live.col.postmean` | Moyenne a posteriori | A posteriori mean |
| `live.col.interval` | Intervalle à {level} | {level} interval |
| `live.col.learn` | Apprentissage | Learning |
| `live.col.diag` | Diagnostic ({name}) | Diagnostic ({name}) |
| `live.legend.prior` | prior (pointillés) | prior (dotted) |
| `live.legend.post.exact` | posterior exact (courbe pleine) | exact posterior (solid curve) |
| `live.legend.post.gibbs` | posterior approché (histogramme en escalier) | approximate posterior (stepped histogram) |
| `live.legend.mean` | moyenne (disque) | mean (disc) |
| `live.legend.interval` | intervalle à {level} (barre à capuchons) | {level} interval (capped bar) |
| `live.legend.truth` | vraie valeur (losange) | true value (diamond) |
| `live.legend.band.exact` | bande exacte (aplat) | exact band (flat fill) |
| `live.legend.band.gibbs` | bande approchée (hachures) | approximate band (hatching) |
| `live.legend.now` | main affichée | hand shown |

**Apprentissage de chaque paramètre (LIVE-10, D-04, D-16)**

| Clé | Français | English |
|-----|----------|---------|
| `live.learn.always` | alimenté à chaque main | fed at every hand |
| `live.learn.fed` | alimenté | fed |
| `live.learn.pending` | pas encore d'occasion | no chance yet |
| `live.learn.unfed` | non appris avec votre stratégie | not learned with your strategy |
| `live.learn.unfed.long` | {param} n'apprend plus avec votre stratégie : J1 a checké {k} fois quand vous aviez une autre carte que {name}, et vous n'avez jamais misé après ce check. | {param} no longer learns with your strategy: P1 checked {k} times when you held a card other than {name}, and you never bet after that check. |
| `live.learn.rule` | Un paramètre φ ne s'apprend que dans une main où J1 a checké puis où J2 a misé : c'est le seul cas où J1 décide de suivre ou non. Un paramètre θ s'apprend à chaque main, puisque J1 joue toujours en premier. | A φ parameter is only learned in a hand where P1 checked and then P2 bet: this is the only case where P1 decides whether to call. A θ parameter is learned at every hand, since P1 always plays first. |
| `live.learn.scope.obs` | Lu sur les mains de l'étape 1, où J2 suit Nash. | Read on the hands of step 1, where P2 follows Nash. |
| `live.learn.scope.play` | Lu sur vos mains de l'étape 2 seulement. Le posterior garde ce que l'étape 1 a appris : un paramètre non appris n'est pas remis à zéro. | Read on your step 2 hands only. The posterior keeps what step 1 learned: an unlearned parameter is not reset. |

**Étape 2 : partie humaine (LIVE-05, LIVE-06, D-12 à D-15)**

| Clé | Français | English |
|-----|----------|---------|
| `live.play.title` | Étape 2 : jouez J2 contre le même J1 | Step 2: play P2 against the same P1 |
| `live.play.lead` | Vous jouez J2, main après main, contre le J1 caché de l'étape 1. Pour chaque action, vous voyez sa valeur selon le posterior : une moyenne et un intervalle. Aucune action n'est mise en avant. | You play P2, hand after hand, against the hidden P1 of step 1. For each action, you see its value according to the posterior: a mean and an interval. No action is highlighted. |
| `live.play.from` | Vous partez du posterior après {n} mains observées à l'étape 1 ; il continue de se mettre à jour avec vos mains. | You start from the posterior after {n} hands observed in step 1; it keeps updating with your hands. |
| `live.play.from.none` | Vous partez du prior seul : aucune main n'a été observée à l'étape 1. Le posterior se met à jour avec vos mains. | You start from the prior alone: no hand was observed in step 1. The posterior updates with your hands. |
| `live.play.count` | Main {k} de la partie. Posterior après {n} mains au total. | Hand {k} of the game. Posterior after {n} hands in total. |
| `live.play.next` | Main suivante | Next hand |
| `live.ev.title` | Valeur de chaque action selon le posterior | Value of each action according to the posterior |
| `live.ev.def` | La valeur d'une action est le gain net moyen de J2 qu'elle donnerait si J1 jouait une CPD donnée. Ici la CPD est tirée du posterior d'avant cette main : la moyenne et l'intervalle à {level} portent sur cette valeur. Elle ne dit pas quelle action choisir. | An action's value is the average net gain for P2 it would give if P1 played a given CPD. Here the CPD is drawn from the posterior from before this hand: the mean and the {level} interval are about that value. It does not say which action to choose. |
| `live.ev.after` | Valeurs calculées avec le posterior après {n} mains. | Values computed with the posterior after {n} hands. |
| `live.ev.mean` | Valeur moyenne | Mean value |
| `live.ev.interval` | Intervalle à {level} | {level} interval |
| `live.ev.caption` | Valeur moyenne et intervalle de chaque action à la main {k} | Mean value and interval of each action at hand {k} |
| `live.ev.chart.alt` | Graphique : pour chaque action, valeur moyenne et intervalle à {level} sur l'axe des gains nets de {min} à {max}. Les mêmes nombres sont dans le tableau. | Chart: for each action, mean value and {level} interval on the net gain axis from {min} to {max}. The same numbers are in the table. |
| `live.ev.play` | Jouer « {action} » | Play “{action}” |
| `live.restart` | Recommencer la partie | Restart the game |
| `live.restart.warn` | Vos décisions ne peuvent pas être rejouées depuis la graine : elles seront perdues. | Your decisions cannot be replayed from the seed: they will be lost. |
| `live.restart.confirm` | Abandonner {k} mains jouées et recommencer | Discard {k} played hands and restart |
| `live.restart.cancel` | Garder la partie | Keep the game |
| `live.restart.done` | Partie recommencée : J1, le prior et l'observation de l'étape 1 sont conservés. | Game restarted: P1, the prior and the step 1 observation are kept. |
| `live.gain.title` | Votre gain cumulé et celui de Nash | Your cumulative gain and Nash's |
| `live.gain.lead` | Nash joue les mêmes donnes, avec les mêmes tirages de J1 : l'écart ne vient que de vos décisions. Les gains sont des nombres entiers. | Nash plays the same deals, with the same P1 draws: the gap comes only from your decisions. Gains are whole numbers. |
| `live.gain.you` | Vous | You |
| `live.gain.gap` | Écart : vous moins Nash | Gap: you minus Nash |
| `live.gain.empty.title` | Pas encore de main jouée | No hand played yet |
| `live.gain.empty.body` | Jouez une main : la courbe de gain apparaît ici. | Play a hand: the gain curve appears here. |
| `live.gain.curve.alt` | Courbes : gain cumulé de vous et de Nash sur {n} mains. Les valeurs à la main choisie sont dans le tableau. | Curves: cumulative gain of you and Nash over {n} hands. The values at the chosen hand are in the table. |
| `live.gain.table.caption` | Gain cumulé de vous et de Nash à la main choisie | Cumulative gain of you and Nash at the chosen hand |
| `live.style.you` | trait plein épais, disques | thick solid line, discs |

**États, erreurs, annonces**

| Clé | Français | English |
|-----|----------|---------|
| `live.err.impossible` | Ces coups ont une probabilité nulle avec ce prior : aucun J1 compatible. Choisissez un autre prior ou une autre graine. | These moves have zero probability under this prior: no compatible P1. Choose another prior or another seed. |
| `live.err.compute` | Le calcul du posterior s'est arrêté sur une erreur : l'affichage reste à la main {k}. Essayez de nouveau ou tirez un nouveau J1. | The posterior computation stopped on an error: the display stays at hand {k}. Try again or draw a new P1. |
| `live.status.hand` | Main {k} : J1 a joué « {action} ». À vous. | Hand {k}: P1 played “{action}”. Your turn. |
| `live.status.result` | Main {k} terminée : votre gain net est {gain}. | Hand {k} finished: your net gain is {gain}. |

Notes de copie :
- Les symboles `θ_V`, `φ_D` et les lois `Bêta({a}, {b})` ne se traduisent pas ; `{name}` d'une carte vient de `card.X.short` ou `card.X.name`.
- `{moves}` est construit par le code à partir des clés `action.*`, séparées par « › », jamais écrit dans un dictionnaire ; `{true}`, `{interval}`, `{gain}`, `{value}`, `{thr}` sont des chaînes produites par `formatFloat` (avec son « ≈ ») ou par `Frac` en texte, jamais composées dans un dictionnaire ; `{level}` vient de `CREDIBLE_LEVEL` ; `{miss}` est `100 × (1 − CREDIBLE_LEVEL)`, calculé ; `{m}`, `{budget}`, `{chains}`, `{iters}`, `{burn}`, `{name}` (du diagnostic) viennent des constantes du moteur **[spike]**.
- `live.reveal.expect.spec` s'affiche **seulement** avec le prior « Loi de génération » ; `live.reveal.expect.other` seulement avec les deux autres. `live.reveal.in` / `live.reveal.out` : une clé par état, jamais une phrase conditionnelle unique. `live.reveal.since` ne s'affiche que si la vraie valeur est dans l'intervalle **à chaque main** de {k} jusqu'à la main affichée (calculé par le moteur) ; sinon rien, jamais « depuis la main 0 » par défaut.
- Le mot « indifférent » **n'apparaît pas** dans ce module : l'égalité de deux actions n'est pas commentée (D-13).
- **Termes interdits dans toutes les clés `live.*`** (test de copie sur `fr.ts` et `en.ts`, insensible à la casse et aux accords) : français « meilleur », « meilleure », « recommandé », « conseillé », « conseil », « optimal » ; anglais « best », « recommended », « advised », « advice », « optimal ». Les phrases du catalogue disent « mise en avant » / « highlighted », jamais l'inverse d'un de ces mots.

---

## Définitions affichées (ce que chaque nombre veut dire)

Ces définitions sont le contrat entre le moteur et la copie : les phrases ci-dessus ne disent **que** cela.

| Objet | Définition | Type | Méthode |
|-------|------------|------|---------|
| Moyenne a priori | `a / (a + b)` de la Bêta du paramètre, exacte | `Frac` | sans objet (pas de badge de méthode) |
| Moyenne et intervalle a posteriori d'un paramètre | moyenne et quantiles 2,5 % et 97,5 % (**équiqueue**, D-09) de la loi a posteriori du paramètre après `k` mains observées, cartes cachées comprises | `Flt`, `FltInterval` | `exact` tant que le mélange tient dans `EXACT_BUDGET`, puis `gibbs` |
| Largeur | borne haute moins borne basse, calculée par le moteur | `Flt` | idem |
| Valeur d'une action (étape 2) | pour la main courante (carte de J2, coup de J1) : le gain net moyen de J2 pour cette action si J1 jouait la CPD `(θ, φ)`, **moyenne et intervalle équiqueue à 95 % de cette valeur quand `(θ, φ)` suit le posterior d'avant la main** ; la fonction de valeur est celle du calculateur (module 1) appliquée à la CPD tirée | `Flt`, `FltInterval` | celle que le moteur renvoie avec le nombre (`exact`, `gibbs`, ou `sampled`) **[spike]** |
| Vraie valeur | la probabilité tirée de la loi de génération qui joue J1 | `Flt` sous le badge `live.truth.kind` | sans objet |
| Dans l'intervalle | `borne basse ≤ vraie valeur ≤ borne haute`, bornes incluses, décidé par le moteur sur les nombres du posterior affiché | texte (oui / non) | sans objet |
| Gain d'une main, gain cumulé, écart | entiers du jeu (gains nets de J2, ante comprise) ; l'écart est « vous moins Nash », entier | `Frac signed` | sans objet |
| Occasion d'apprendre φ_c (LIVE-10) | une main de l'étape 2 où J1 a checké **et** où la carte de J2 est différente de `c` : si J2 y mise, J1 doit décider de suivre avec `c` | effectif (`formatCount`) | sans objet |

États de l'indicateur d'apprentissage (D-16), calculés par le moteur à partir de la **stratégie effectivement jouée** dans l'étape affichée :

| Paramètre | État | Condition | Rendu |
|-----------|------|-----------|-------|
| `θ_c` | alimenté à chaque main | toujours (J1 joue toujours en premier) | `live.learn.always` + icône coche |
| `φ_c` | **alimenté** | au moins une fois, J2 a misé après un check de J1 avec une carte différente de `c` | `live.learn.fed` + icône coche |
| `φ_c` | **pas encore d'occasion** | aucune occasion d'apprendre `φ_c` ne s'est présentée (J1 n'a pas checké face à une carte autre que `c`) | `live.learn.pending` + icône tiret cerclé |
| `φ_c` | **non appris avec votre stratégie** | au moins une occasion s'est présentée **et** J2 n'a jamais misé après ce check | `live.learn.unfed` + icône cadenas, **et** la phrase `live.learn.unfed.long` sous la table (nom, nombre d'occasions, carte, tous issus du moteur) |

À l'étape 1 (Nash), l'indicateur est calculé de la même façon sur les mains observées ; il affiche en général « alimenté » (Nash mise après un check avec le Valet et le Roi, D-04) mais la règle n'est pas codée en dur : la recherche la vérifie sur le calcul exact. À l'étape 2, seules les mains de l'étape 2 comptent (`live.learn.scope.play`).

---

## Composants et interactions

### Page et ordre de lecture **[contexte, choix Claude]**

Ordre vertical : bandeau → `<h1>` → navigation globale → `#regles` → `#main-jouable` → `#reseau` → `#calculateur` → `#inference` → `#estimation` → `#match` → **`#apprentissage`** → **`#jouer-j2`** (nouveaux). La navigation globale gagne deux liens : `nav.live` (`#apprentissage`) et `nav.liveplay` (`#jouer-j2`). **Ces deux ancres sont publiques et stables.** Deux sections plutôt qu'une : les deux étapes sont deux gestes distincts (regarder, puis jouer), comme `#estimation` et `#match`, et la navigation permet d'aller droit à la partie.

`<section id="apprentissage" aria-labelledby>` : `<h2>` `live.title`, `live.lead`, navigation interne (`<nav aria-label=live.nav.aria>`, ancres 44 px de haut, passage à la ligne, jamais de défilement horizontal), puis deux sous-sections `<section id>` avec un `<h3>` : `#live-reglages` (`live.setup.title` : prior, graine, loi de génération), `#live-observation` (`live.obs.title` : lecteur, main courante, méthode, cartes du posterior, table, révélation).

`<section id="jouer-j2" aria-labelledby>` : `<h2>` `live.play.title`, `live.play.lead`, `live.play.from` (ou `from.none`), navigation interne, puis trois sous-sections : `#live-main` (main en cours et valeur des actions), `#live-posterior` (version compacte du posterior), `#live-gain` (courbe et table de gain). Les deux sections sont séparées par 48 px (≥ 640 px) ou 32 px, et un filet de 1 px `--border`.

**Point focal par sous-section** : réglages, les trois pastilles de prior ; observation, la colonne « Moyenne a posteriori » de la table et la ligne de position `live.obs.pos` ; main en cours, les deux `ActionValueCard` ; posterior compact, la colonne « Intervalle » ; gain, `lv-gap` (Display 28/600, l'écart entier « vous moins Nash »).

**État propre au module** : un store `web/src/state/live.svelte.ts` (graine, prior choisi, position de l'étape 1, résultats du posterior par main et par méthode, état du lecteur, main de l'étape 2 en cours, décisions jouées, gains, indicateur révélé, calcul en cours). **Il ne lit ni n'écrit `scenario.svelte.ts`, `estimation.svelte.ts` ni `match.svelte.ts`** : changer la graine du module 3 ne touche ni l'historique de l'estimation ni le match. **La bascule de langue ne remonte aucun composant et conserve tout l'état**, y compris la partie en cours et le calcul en cours (WEB-02). Pas d'état dans l'URL.

**Valeurs par défaut** : graine = `DEFAULT_SEED` (même J1 pour tout visiteur à l'ouverture, comme l'historique de la phase 3) ; prior « Loi de génération » ; position 0 (prior seul) ; lecteur en pause, **aucune lecture automatique** **[phase 2]** ; J1 non révélé ; première main de l'étape 2 distribuée à l'ouverture de la section.

**Flux aléatoires séparés [contexte, plan]** : sur le modèle de `streamRng`/`deriveSeed`, **quatre flux dérivés de la graine** : `truth` (tirage de J1), `deal` (donnes et tirages de J1 de l'**étape 1** seulement), **`play` (scripts de donnes de l'étape 2, avec `DRAWS_PER_DEAL` nombres par donne, comme le match de la phase 3)**, `gibbs` (tirages de Gibbs, une sous-graine par chaîne). **L'étape 2 a donc son propre flux : ses donnes ne rejouent jamais celles que l'apprenant a déjà observées à l'étape 1** (les indices et les nombres aléatoires sont disjoints par construction, quelle que soit la position du lecteur). Conséquences visibles et **testées** : changer le prior ne change ni J1 ni les mains ; avancer le lecteur de 10 ou de 100 mains donne les mêmes mains qu'avancer de une en une ; jouer l'étape 2 ne change pas les mains de l'étape 1 ; la donne `i` de l'étape 2 est la même quelle que soit la position du lecteur et quelles que soient les décisions précédentes ; **les nombres aléatoires du flux `play` ne reprennent pas ceux du flux `deal`** (test : pour un échantillon de graines, les premiers nombres des deux flux diffèrent et aucune donne de l'étape 2 n'a les mêmes nombres qu'une main de l'étape 1) ; une même graine rejoue exactement les mêmes points. **[plan]** L'avertissement IN-01 de 03-REVIEW (flux mulberry32 qui se recouvrent pour environ 0,27 % des graines) vaut pour ces quatre nouveaux flux : le plan le mesure et, au minimum, ne documente pas les flux comme « indépendants » mais comme « distincts ».

**Posterior de départ de l'étape 2 (D-12)** : c'est le posterior **à la position où se trouve le lecteur** de l'étape 1 (position 0 : le prior seul). Aucune main que l'apprenant n'a pas vue n'est utilisée. Tant qu'aucune décision n'est jouée, déplacer le lecteur met à jour les valeurs de la main en cours (annonce `live.status.hand`) ; **dès la première décision, le lecteur est figé [contexte D-19]** (`aria-disabled`, texte `live.obs.locked`) et le prior, la graine et « Nouveau J1 » sont verrouillés (`aria-disabled`, texte `live.locked`) jusqu'à « Recommencer la partie ».

**Recalcul et calcul long [plan]** : le posterior se calcule **par lots interruptibles** (`web/src/state/batches.ts`), sans geler la page. Le lecteur **n'avance jamais plus vite que le calcul** : si le posterior de la main suivante n'est pas prêt, la lecture reste en attente (état « occupé »). Un saut (+10, +100) calcule les mains intermédiaires (la bande en a besoin) ; pendant ce temps : `aria-busy="true"` sur le tableau de bord, `<progress>` déterminé (8 px, rayon 4 px) avec `live.busy`, bouton « Arrêter le calcul » (`est.rep.cancel`) ; arrêté, la position reste à la **dernière main calculée** (`live.obs.stopped`). Changer de prior ou de graine pendant un calcul **l'annule** et ramène à la main 0. Aucune valeur n'est affichée avec un posterior d'une autre main sans le dire : la ligne `live.reveal.at` / `live.ev.after` nomme toujours la main.

### Composants réutilisés (existants)

Sous-ensemble non exhaustif : seuls les composants et modules réutilisés par la phase 4 sont listés.

Enumerated by `ls web/src/ui/*.svelte | wc -l` — 46 components — svelte@5.60.2 (résolu par `node -p "require('svelte/package.json').version"`) — 2026-12-15. Aucun `components.json` (`Tool: none`), donc pas de seconde source à recouper ; le comptage du système de fichiers est la source.

| Composant / module | Réutilisation |
|--------------------|---------------|
| `Frac.svelte` | **seul** rendu des fractions exactes : moyennes a priori, gains entiers signés, écart de gain |
| `Flt.svelte`, `FltInterval.svelte`, `format.ts` | **rendu de base** des flottants, enveloppé par `PosteriorNumber` / `PosteriorInterval` (qui ajoutent `data-source`, `data-method` et la marque). `format.ts` gagne `formatLevel(level, lang)` (« 95 % », espace insécable en français) |
| `PlayerControls.svelte`, `player.svelte.ts`, `anim/timing.ts`, `motion.svelte.ts` | lecteur de l'étape 1 : `prefix` passe de `'ve' \| 'ct' \| 'em'` à `'ve' \| 'ct' \| 'em' \| 'lv'` ; **nouvelle prop optionnelle `positionLabel`** (chaîne) qui remplace le texte visible `ctl.step` (« Étape k sur n ») par `live.obs.pos` (« Main k sur n », k de 0 à n) : l'étape 0 est le prior, donc sans cette prop le texte serait décalé d'un cran **[plan]** |
| `ImpossibleBlock.svelte` | état défensif « observation impossible » |
| `SeedField.svelte` | champ de graine : **le plan en extrait une version à props** (graine, callback, préfixe de `data-testid`, clés de texte d'aide et d'annonce) pour que le module 3 ait **sa propre** graine avec `lv-seed`, `lv-seed-new` ; le rendu et les `data-testid` `est-*` ne changent pas **[plan]** |
| `PlayableHand.svelte`, `PokerTable.svelte` | **gabarit** de la main jouable (siège de J1 face cachée, carte de J2, jeton d'action de J1, boutons d'action) : `LiveHand` reprend ce marquage mais **ne lit pas** `scenario` et **ne montre pas** de profil de J1 |
| `charts/scale.ts` (`UNIT_TICKS`, `linearScale`, `niceTicks`, `integerTicks`, `spreadLabels`, `envelope`, `tickLabel`), `charts/Marker.svelte` | échelles, graduations et marques des quatre graphiques |
| `GainCurve.svelte` | **modèle** de `LiveGainCurve` (même grammaire, même parcours) ; **non modifié** : il est lié à `matchResult()` et à quatre séries |
| `core/match/script.ts` (`HandScript`, `DRAWS_PER_DEAL`, `playScript`), `core/match/stats.ts` (`cumulative`), `core/rng.ts` (`streamRng`, `deriveSeed`, `parseSeed`, `SEED_MAX`, `DEFAULT_SEED`) | scripts de donnes communs entre l'apprenant et Nash (D-15), cumul des gains, flux et graine |
| `core/learn/patterns.ts`, `estimate.ts` | statistiques suffisantes des mains cachées (comptes par motif, cartes candidates) |
| `state/batches.ts` | calcul par lots interruptibles |
| `App.svelte` | modèle des pastilles radio en segment (`.segment`) ; la navigation globale reçoit deux liens |

### Nouveaux composants

**`MethodBadge`** — pastille de méthode **[plan : `web/src/ui/MethodBadge.svelte`]**
- Props : `method: 'exact' | 'gibbs' | 'sampled'`, `compact?: boolean`. Pleine : icône + mot (`live.method.*`), `data-testid="lv-method-badge"`, `data-method`. Compacte : l'icône seule (16 px) + le mot en `visually-hidden` (le sens ne dépend ni du survol ni de la couleur).
- Formes (voir « Deux axes ») : exact = bordure pleine ; approché (Gibbs) = bordure tiretée `6 4` ; par tirages = bordure double. L'icône et le mot portent le sens ; la bordure le renforce.

**`PosteriorNumber`, `PosteriorInterval`** — **seuls** rendus d'un nombre du posterior **[plan]**
- Enveloppent `Flt` / `FltInterval` : `<span data-source="posterior" data-method="…" data-kind="float">` + `MethodBadge compact`. Props : `value | lo, hi`, `method`, `digits?`. La méthode vient **du moteur avec le nombre**, jamais de l'étape affichée. `null` (aucune donnée) → tiret cerclé + `est.nodata`, sans marque.
- Garde statique (test) : aucun composant de `web/src/ui/` hors `PosteriorNumber`, `PosteriorInterval` et `Flt` ne rend un nombre issu de `core/posterior/`.

**`PriorPicker`** (`#live-reglages`, LIVE-02, D-02)
- Fieldset `live.prior.group`, **trois pastilles radio** `lv-prior-{spec|flat|wrong}` (44 px) : `live.prior.spec` (coché par défaut), `live.prior.flat`, `live.prior.wrong` ; sous la pastille cochée, sa phrase `live.prior.*.why`. **Pas de prior libre par curseurs** (D-02, différé).
- **Table** `live.prior.table.caption` (région défilante, première colonne collante) : six lignes (`θ_V`… `φ_R`, avec `est.param.bet` / `est.param.call` sous le symbole) ; colonnes `est.col.param`, `live.col.prior` (`live.beta` avec `a` et `b` en entiers), `live.col.priormean` (`Frac`, badge exact de phase 3, `est.kind.exact`), `live.col.strength` (entier). Note `live.prior.note`. Les trois jeux de lois sont ceux du tableau ci-dessous (« Lois de génération et priors »).
- Changer de prior pendant l'étape 1 : même J1, mêmes mains ; le lecteur revient à 0, en pause ; annonce `live.prior.changed` puis `ctl.reset.auto`. Verrouillé (`aria-disabled`) pendant la partie, avec `live.locked` (icône cadenas).

**`SeedField` (instance du module)** : voir « Composants réutilisés ». Ligne unique « Graine » + champ + « Nouveau J1 » ; validation à `change`, graine précédente conservée si invalide (`est.seed.invalid`, `aria-invalid`). « Nouveau J1 » tire un entier avec `crypto.getRandomValues` **dans le gestionnaire de clic** (jamais dans `web/src/core/`, que `purity.test.ts` garde pur), l'écrit dans le champ, annonce `live.seed.changed`. Verrouillé pendant la partie.

**`RevealPanel` et `RevealReport`** (D-03, D-14)
- `RevealPanel` : bouton `lv-reveal-obs` (dans `#live-observation`) et `lv-reveal-play` (dans `#live-main`), même état. Libellé `live.reveal.run` + icône œil, **style neutre** (accent n° 14), séparé des contrôles de lecture d'**au moins 24 px** (un clic accidentel spoile). Une fois révélé : le bouton est remplacé par le texte `live.reveal.done` (`role="status"`) ; **la révélation est à sens unique** jusqu'à « Recommencer la partie » ou « Nouveau J1 ». Pas de confirmation (D-14 : l'apprenant clique quand il veut).
- **Effets** de la révélation : (1) losange + trait sur chaque densité, ligne + losange sur chaque bande ; (2) deux colonnes ajoutées à `PosteriorTable` (`live.col.truth` avec badge `live.truth.kind`, `live.col.inside` avec coche ou croix **et** « oui » / « non ») ; (3) `RevealReport` sous la table dans `#live-observation`.
- `RevealReport` (`lv-reveal-report`, `role="region"`) : titre `live.reveal.title`, `live.reveal.at` (la main affichée), **une phrase par paramètre** (`live.reveal.in` ou `live.reveal.out`, plus `live.reveal.since` quand elle est vraie), `live.reveal.count`, **puis le texte d'attente adapté au prior** (`live.reveal.expect.spec` seulement avec la loi de génération ; `live.reveal.expect.other` sinon), puis `live.reveal.edge`. `live.truth.kind.note` une fois. Les phrases sont **générées à partir des nombres du moteur** (`{true}`, `{interval}` par `formatFloat`), jamais écrites.
- Après la révélation, l'apprenant peut continuer l'étape 1 et jouer l'étape 2 sur la même graine (`live.reveal.done`).

**`ObservationPlayer`** (`#live-observation`, D-05, D-06)
- `PlayerControls` préfixe `lv` : remise à zéro (main 0), précédent, lecture/pause/rejouer, suivant, vitesse (trois vitesses nommées), curseur de main (de 0 à `LIVE_OBS_MAX` = 500, **[contexte D-06]**), texte `live.obs.pos` (ou `live.obs.pos.zero` à 0). **Deux boutons de saut** à droite du lecteur, 44 px, icône flèche de saut : `lv-jump-10`, `lv-jump-100` (`live.obs.jump`, `{n}` = constantes `JUMPS`, nom accessible `live.obs.jump.aria`) ; `aria-disabled` aux bornes avec annonce `live.obs.end`. **Aucune lecture automatique**, mouvement réduit : les mains s'enchaînent sans animation, contrôles inchangés **[phase 2]**.
- Étape 0 (aucune main) : bloc d'état vide `live.obs.empty.title` + `live.obs.empty.body` à la place de la main courante.
- `ObservedHandCard` (la main courante, `live.hand.title`) : carte de J2, suite de coups (`live.hand.moves`, mots `action.*` séparés par « › »), carte de J1 **seulement si montrée** (`live.hand.c1.shown`). **Carte cachée** : icône œil barré + texte `live.hand.c1.hidden` (D-11) sur fond `--panel` ; **rien d'autre** : ni la carte, ni la répartition des cartes possibles, ni interrupteur « vraie carte » (contrairement à `HistoryBrowser`, **non repris**). **Le DOM d'une main cachée ne contient aucune trace de la carte de J1** (pas de `data-card`, pas d'`aria-label`, pas de classe) ; le type `ObservedHand` n'a pas de champ `c1` pour une main cachée **[plan, T-01-26]**. Un **test métamorphique** vérifie que changer la carte cachée (vraie, simulée) ne change ni le posterior ni une ligne du DOM.
- `data-testid` : `lv-controls`, `lv-play`, `lv-prev`, `lv-next`, `lv-reset`, `lv-scrub`, `lv-speed-*`, `lv-jump-10`, `lv-jump-100`, `lv-obs-hand`, `lv-obs-empty`, `lv-progress`, `lv-cancel`.

**`MethodPanel`** (`#live-observation`, D-07, D-10)
- Bloc `--panel` (rayon 8 px, padding 16 px), titre `live.method.group` (14/600), `MethodBadge` pleine du posterior **de la main affichée**, puis **une ligne selon l'état** (une clé par état) :
  - **exact** : `live.method.exact.line` (main, nombre de composantes `{m}` du mélange, limite `{budget}` = `EXACT_BUDGET`) ;
  - **approché** : `live.method.gibbs.line` (chaînes, tirages, échauffement) **puis** `live.method.diag` (nom du diagnostic, valeur maximale sur les six paramètres, seuil `DIAG_MAX`) et, si la valeur dépasse le seuil, `live.method.diag.high` (icône + texte, **pas** de couleur d'alerte).
- **Explication de la bascule** : `live.switch.line` visible dès que la bascule est atteinte **ou** que le lecteur peut l'atteindre dans l'horizon calculé ; `live.switch.none` tant qu'aucune bascule n'a eu lieu dans les mains calculées. **Annonce** (zone de statut, une seule fois au franchissement) : `live.switch.announce`. En revenant en arrière, le badge et la ligne repassent à « exact » (la méthode est une fonction de la main affichée).
- Légende des trois formes de badge (`live.method.exact.long`, `live.method.gibbs.long`, et `live.method.sampled.long` seulement si le spike l'a retenue) sous le panneau, 14/400 ; `live.kind.note` visible une fois.
- `data-testid` : `lv-method-panel`, `lv-method-line`, `lv-method-diag`, `lv-switch-line`.

**`PosteriorBoard`** (`#live-observation`, LIVE-04, D-08, D-09)
- Six **`ParamCard`** dans une grille à deux colonnes de trois lignes (voir « Disposition »). Chaque carte est un `<article aria-labelledby>` sur `--panel`, rayon 8 px, padding 16 px :
  1. `<h4>` Label 14/600 : symbole (`θ_V`) + `est.param.bet` / `est.param.call` (14/400) ;
  2. **étage du haut, `PosteriorDensity`** (D-08) : densité **à la main courante**, prior en pointillés ; titre `live.density.title`, `MethodBadge` pleine dans le coin ; alternative `live.density.alt` ;
  3. **étage du bas, `PosteriorBand`** (D-08) : moyenne et intervalle à 95 % **au fil des mains**, bande qui se resserre ; titre `live.band.title`, `MethodBadge` pleine ; alternative `live.band.alt` ;
  4. légende HTML (`live.legend.*`, pictogrammes identiques) ;
  5. bascule `lv-band-table-toggle-{param}` (`aria-expanded`, `live.band.table.show/hide`, 44 px), **repliée par défaut** ; table `live.band.table.caption` (colonnes `live.col.hand`, `live.col.method` en marque, `live.col.mean`, `live.col.lo`, `live.col.hi`, `live.col.width` : `PosteriorNumber`), région défilante de 320 px, en-tête collant : **équivalent accessible complet de la bande**.
- **`PosteriorDensity`** (`viewBox 0 0 360 176`) : axe de 0 à 1 (graduations `UNIT_TICKS`), **échelle verticale commune** au prior et au posterior de la carte (la hauteur n'est pas graduée et les deux courbes restent comparables), courbe du posterior (lisse en exact, **escalier** en Gibbs), prior en pointillés, disque de moyenne, barre d'intervalle sous l'axe ; après la révélation : losange + trait vertical de la vraie valeur. **Aucun nombre n'est écrit dans le SVG.** La courbe est l'**illustration** des nombres de `PosteriorTable` (moyenne, bornes, largeur) : ses points ne sont pas tabulés.
- **`PosteriorBand`** (`viewBox 0 0 360 192`) : abscisse = numéro de main (entiers), **domaine** `[0 ; axisMax]` où `axisMax` est la plus petite valeur de la liste `HAND_AXIS_STEPS` (par ex. 25, 50, 100, 200, 500 ; la suite continue sans fin, en 1-2-5 : 1 000, 2 000, 5 000, 10 000…) qui contient la position (**fonction pure** de la position : l'axe ne change que 4 ou 5 fois jusqu'à 500 mains, de façon reproductible) ; ordonnée de 0 à 1. La bande n'est dessinée que **jusqu'à la main affichée** (aucun avenir). La main 0 est le prior (même marque, `live.reveal.at` la nomme). **Le segment exact est plein ; le segment approché est hachuré ; la bascule est un trait vertical 2 px + le mot `live.switch.mark`.** Trait vertical 3 px `--accent` + disque à la main affichée. Une bande réduite à un seul point (main 0) est un disque et une barre, pas une aire.
- **`PosteriorTable`** (`lv-post-table`, **l'équivalent des deux graphiques à la main affichée**, `live.table.caption`) : six lignes ; colonnes `est.col.param` ; `live.col.priormean` (`Frac`, badge exact de phase 3) ; `live.col.postmean` (`PosteriorNumber`, **point focal**, 16/600) ; `live.col.interval` (`PosteriorInterval`) ; `live.col.width` ; **`live.col.learn`** (indicateur LIVE-10, voir « Définitions affichées » : icône + texte) ; `live.col.diag` **seulement en état approché** ; **après révélation** `live.col.truth` et `live.col.inside`. Badges d'en-tête : type (flottant, pointillé) **et** méthode (`MethodBadge` pleine) sur chaque colonne de nombres du posterior. Sous la table : `live.learn.scope.obs`, `live.learn.rule`, `live.kind.note`, puis, pour chaque `φ` non appris, `live.learn.unfed.long`. Région défilante, première colonne collante.
- `data-testid` : `lv-board`, `lv-card-{param}`, `lv-density-{param}`, `lv-band-{param}`, `lv-band-table-{param}`, `lv-post-table`, `lv-post-{param}-{mean|lo|hi|width}` (avec `data-value`, `data-method`, `data-kind`), `lv-learn-{param}` (avec `data-state`).

**`LiveHand`** (`#live-main`, LIVE-05, D-12 à D-14)
- Gabarit de `PlayableHand` : siège de J1 face cachée (`hand.j1card.hidden`, carte montrée **seulement à l'abattage**), carte de J2 (`hand.you`), jeton d'action de J1 (`hand.a1`), `live.status.hand` en zone de statut. **Aucun profil de J1 n'est affiché** (il est caché).
- `live.play.count` (main k de la partie, nombre total de mains du posterior). **Aucun nombre maximal de mains** (D-14, D-19) : « Main suivante » n'est jamais désactivée par un plafond, et aucun texte de limite n'existe. **Tenue d'une longue partie [plan]** : le moteur travaille sur les **statistiques suffisantes** (comptes par motif, `core/learn/patterns.ts`), pas sur la liste des mains ; passé `EXACT_BUDGET`, Gibbs prend le relais et son coût par main ne dépend pas de la longueur de la partie. Le plan le **mesure** sur une partie de plusieurs milliers de mains (non-gel, « Arrêter le calcul » répond) ; l'interface n'a rien à faire de plus. Les structures qui croissent avec la partie (bande, tableau des mains, courbe de gain) se bornent à l'affichage : `envelope` de `charts/scale.ts` pour les tracés, région défilante de 320 px pour les tables.
- **Deux `ActionValueCard`** (voir ci-dessous) dans l'ordre des coups légaux de `legalA2(a1)` (« suit », « couche » face à une mise ; « check », « mise » après un check), **jamais triées par valeur**. Choisir une action = cliquer son bouton ; les nombres ne sont pas cliquables.
- Après la décision : réponse de J1 (`hand.reply`), résultat (`hand.result.*`), gain net (`hand.gain`, `Frac signed`), et, si J1 s'est couché ou si J2 s'est couché (carte non montrée), `live.hand.c1.hidden`. Le focus passe sur « Main suivante » ; à la main suivante, il revient sur le **premier bouton d'action** (comme `PlayableHand`). Annonce `live.status.result`.
- **« Main suivante »** : bouton primaire (accent n° 5), `lv-next-hand`, 44 px, visible seulement quand la main est terminée.
- **Recommencer la partie** : bouton `lv-restart` (neutre), visible dès qu'une main est jouée. Il remplace sa propre ligne par la confirmation en ligne : `live.restart.warn` (texte), puis deux boutons 44 px, `lv-restart-confirm` (`live.restart.confirm`, **`--destructive`**, icône croix) et `lv-restart-cancel` (`live.restart.cancel`, neutre). Échap annule et rend le focus à `lv-restart`. Confirmé : l'étape 2 recommence (gains remis à zéro, première main redistribuée, verrous levés), **J1, le prior et la position de l'étape 1 sont conservés**, annonce `live.restart.done`. Si J1 était révélé, il le reste.
- `RevealPanel` (`lv-reveal-play`) à côté de « Recommencer » avec **au moins 24 px** d'écart.
- `data-testid` : `lv-hand`, `lv-hand-c1`, `lv-hand-c2`, `lv-hand-a1`, `lv-a2-{action}`, `lv-hand-result`, `lv-next-hand`, `lv-restart`, `lv-restart-confirm`, `lv-restart-cancel`.

**`ActionValueCard` et `ActionIntervals`** (LIVE-06, D-13)
- **`ActionValueCard`** (`lv-ev-{action}`) : `<h4>` du mot de l'action (`action.*`) ; deux lignes `live.ev.mean` (`PosteriorNumber`, 16/400) et `live.ev.interval` (`PosteriorInterval`) ; le bouton `lv-a2-{action}` (`live.ev.play`, 44 px, **style neutre**). **Aucune marque de « meilleure » action** : ni coche, ni gras, ni fond, ni tri, ni l'accent, ni le mot « indifférent ». Les deux cartes sont strictement symétriques en forme (test : même classe, même poids, même ordre de champs).
- Au-dessus : `live.ev.def` (une fois par sous-section) et `live.ev.after` (la main du posterior utilisé). **Si la méthode de la valeur est `gibbs` ou `sampled`, la marque est sur chaque nombre et `MethodBadge` pleine dans l'en-tête de la table**, comme ailleurs.
- **`ActionIntervals`** (`viewBox 0 0 360 152`, `role="img"`, `live.ev.chart.alt`) : un axe commun des gains nets (bornes = constantes du moteur de paiement, graduations formatées par `format.ts`), **une ligne par action** (nom à gauche, disque de moyenne, barre d'intervalle à capuchons), même forme pour les deux. Illustration de la table `live.ev.caption` (`lv-ev-table`), toujours visible sous le graphique : lignes = actions, colonnes = valeur moyenne, borne basse, borne haute.
- Valeur absente (`null`) : jamais affichée comme 0 ; texte `est.nodata` (ne devrait pas se produire avec un prior de support plein : voir « États »).
- `data-testid` : `lv-ev-{action}`, `lv-ev-{action}-{mean|lo|hi}` (avec `data-value`, `data-method`), `lv-ev-table`, `lv-ev-chart`.

**`PosteriorBoard` compact** (`#live-posterior`, étape 2, D-12)
- Même composant avec `compact` : six `ParamCard` **sans bande** (densité seule, au posterior courant, avec prior en pointillés et vraie valeur si révélée), `MethodPanel`, `PosteriorTable` (avec `live.learn.scope.play`, **indicateur LIVE-10 de l'étape 2**). Les six bandes, **prolongées par les mains de l'étape 2**, sont derrière une bascule `lv-play-bands-toggle` (`aria-expanded`, repliée par défaut, 44 px) avec un trait vertical 2 px au début de l'étape 2.
- Le posterior affiché ici est celui de **toutes** les mains vues (étape 1 jusqu'à la position gelée, plus les mains de l'étape 2 terminées), c'est-à-dire celui qui sert à la **prochaine** main ; il est mis à jour à la fin de chaque main (annonce `live.status.result`, pas d'annonce de chaque nombre).

**`LiveGainCurve`** (`#live-gain`, D-15)
- Aucun réglage : gain cumulé de **« Vous »** et de **Nash** sur les **mêmes donnes** (scripts communs de l'étape 2), valeurs **entières**. `live.gain.lead`. Valeur focale `lv-gap` : l'écart entier « vous moins Nash » à la main choisie (`Frac signed`, Display 28/600, `role="status"` `aria-live="polite"` sur `--panel`), avec `live.gain.gap` ; jamais coloré en vert ou en rouge, le signe (+ ou U+2212) et le chiffre portent le sens.
- **Courbe** (`viewBox 0 0 360 264`, modèle de `GainCurve`) : deux séries (grammaire « Graphiques »), marqueurs toutes les `N/10` mains, étiquette directe à l'extrémité droite (14/600, anti-chevauchement), ligne de zéro 1 px `--border-strong`, trait vertical 3 px `--accent` à la main choisie. Abscisse : numéro de main (entiers) ; ordonnée : gain cumulé (entier). Légende HTML : nom + pictogramme + mot du style (`live.style.you`, `mt.style.nash`).
- **Parcours** : curseur `lv-gain-scrub` (`mt.curve.scrub`, `mt.curve.at`, 44 px), Début/Fin et flèches, **pas de lecture automatique** ; **table équivalente** `live.gain.table.caption` toujours visible sous le curseur (lignes : vous, Nash ; colonne : gain cumulé, `Frac signed`).
- **Aucun gain exact « espéré »** n'est affiché avant la révélation : l'espérance d'une décision sous la vraie CPD **trahirait** J1 ; seuls les gains réalisés (entiers) sont montrés. Après la révélation, ce choix reste (cohérence ; une extension éventuelle est hors phase).
- Vide (aucune main terminée) : `live.gain.empty.title` + `live.gain.empty.body`, aucun graphique.
- `data-testid` : `lv-gain-curve`, `lv-gain-scrub`, `lv-gain-table`, `lv-gap`, `lv-gain-cum-{you|nash}`.

### Lois de génération et priors **[contexte D-01, D-02, D-17]**

Les `(a, b)` sont des **entiers** : les moyennes a priori sont des fractions exactes et les poids du mélange posterior sont des rationnels (le spike peut en profiter ; ce contrat n'en dépend pas). Source unique des valeurs : le moteur (`web/src/core/posterior/priors.ts`) **et** la référence Python, comparés par la fixture. **Validées par l'auteur [contexte D-17]** ; elles ne dépendent pas du spike.

| Paramètre | Loi de génération et prior « bien spécifié » (a + b = 4) | Uniforme | Trop confiant et décalé (a + b = 20) |
|-----------|----------------------------------------------------------|----------|--------------------------------------|
| `θ_V` (J1 mise avec le Valet) | Bêta(1, 3), moyenne 1/4 | Bêta(1, 1) | Bêta(1, 19), « ne bluffe jamais » |
| `θ_D` (J1 mise avec la Dame) | Bêta(2, 2), moyenne 1/2 | Bêta(1, 1) | Bêta(1, 19) |
| `θ_R` (J1 mise avec le Roi) | Bêta(3, 1), moyenne 3/4 | Bêta(1, 1) | Bêta(19, 1) |
| `φ_V` (J1 suit avec le Valet) | Bêta(1, 3), moyenne 1/4 | Bêta(1, 1) | Bêta(1, 19) |
| `φ_D` (J1 suit avec la Dame) | Bêta(2, 2), moyenne 1/2 | Bêta(1, 1) | Bêta(1, 19) |
| `φ_R` (J1 suit avec le Roi) | Bêta(3, 1), moyenne 3/4 | Bêta(1, 1) | Bêta(19, 1) |

Ces valeurs ne sont **écrites nulle part dans les textes** : la table de `PriorPicker` les lit du moteur. Une loi plus forte que la loi de génération (20 contre 4) rend la correction visible : le prior « trop confiant » vaut vingt mains imaginaires par paramètre. Tout prior est une Bêta à paramètres ≥ 1 : il a un **support plein** sur ]0 ; 1[, donc aucune main n'est impossible (voir « États »).

### Disposition

- **< 960 px**, une colonne, dans l'ordre de lecture : introduction, réglages (prior, table, graine), lecteur, main courante, panneau de méthode, six cartes (θ puis φ), table du posterior et notes. Étape 2 : introduction, main en cours (deux cartes d'action, graphique, table), posterior compact, gain.
- **≥ 960 px** : `#live-reglages` en deux colonnes `minmax(0, 1fr) / minmax(0, 1fr)` (prior et table à gauche, graine et phrase de loi de génération à droite) ; `#live-observation` : rangée du haut en deux colonnes (`5fr` lecteur et main courante, `7fr` panneau de méthode), puis le **tableau des six cartes en grille de deux colonnes × trois lignes** avec `grid-auto-flow: column` (colonne de gauche : `θ_V`, `θ_D`, `θ_R` ; colonne de droite : `φ_V`, `φ_D`, `φ_R` ; **l'ordre du DOM reste `θ_V` … `φ_R`**, comme les tables), puis `PosteriorTable` en pleine largeur. **Jamais trois colonnes** : une carte de moins de 360 px rendrait le texte SVG inférieur à 14 px. `#live-main` : deux `ActionValueCard` côte à côte (`1fr / 1fr`), graphique et table dessous ; `#live-gain` : courbe à gauche (`7fr`), table équivalente et `lv-gap` à droite (`5fr`). Écart de colonnes 32 px. Aucun élément collant en plus du bandeau.
- **390 px** : une colonne ; les tables défilent dans leur région (première colonne collante) ; les deux `ActionValueCard` s'empilent ; les boutons de saut passent à la ligne ; `scrollWidth ≤ innerWidth` de la page (l'e2e mobile de la phase 3 est étendu).

### Mouvement (WEB-08) **[phase 2]**

- Détection et règles inchangées (`motion.svelte.ts`, `data-motion`, règle globale de `tokens.css`).
- Le **seul** calcul animé du module est la lecture de l'étape 1, main par main. Elle est pure : la main affichée est une fonction de (flux, position) ; aucun nombre n'est écrit dans la couche de rendu. En mouvement réduit, chaque main s'affiche d'un coup, tous les contrôles restent disponibles.
- Aucune autre animation : les densités, bandes, tables, courbes et résultats changent d'état **instantanément** (aucune interpolation entre deux densités). La barre `<progress>` du calcul est **déterminée** (valeur réelle), sans motif animé. Transitions CSS héritées de 120 ms (fond, bordure) seulement.

### Clavier et lecteurs d'écran (WEB-08)

- Éléments natifs partout. **Ordre de tabulation = ordre de lecture**, aucun `tabindex` positif. `#live-reglages` : pastilles de prior → graine → « Nouveau J1 ». `#live-observation` : lecteur (reset, précédent, lecture, suivant, vitesse, curseur) → +10 → +100 → (« Arrêter le calcul » pendant un calcul : le focus y passe au lancement et revient sur le bouton qui l'a lancé à la fin) → « Révéler J1 » → bascules de tableau des six cartes → régions de table. `#live-main` : boutons d'action dans l'ordre des coups légaux → « Main suivante » → « Recommencer la partie ».
- Touches : Espace et Entrée activent boutons et pastilles ; flèches pour pastilles radio et curseurs ; Début et Fin pour les curseurs de main et de gain ; Entrée valide la graine ; **Échap annule la confirmation de « Recommencer la partie »** et rend le focus au bouton. Pas de raccourci global. Aucune trappe de focus, aucune boîte modale.
- Les nœuds des graphiques ne sont pas focalisables : tout ce qui est interactif est HTML ; chaque graphique a `role="img"`, un titre, une alternative, et sa table équivalente à portée de Tab (région défilante).
- Annonces (zone de statut `role="status"`, **une seule pour le module**) : nouvelle graine, prior choisi, début / fin / arrêt d'un calcul, **franchissement de la bascule exact → Gibbs** (`live.switch.announce`), révélation, main en cours (`live.status.hand`), résultat d'une main (`live.status.result`), recommencer. **Jamais à chaque main de la lecture** ni à chaque lot de calcul. `aria-live` des lectures calculées : `polite`.
- Chaque `Frac` et chaque `Flt` garde son `aria-label` parlé ; les flottants sont précédés de « environ » (`frac.approx`) ; **la marque de méthode est lue** (texte masqué « exact » / « approché (Gibbs) » / « par tirages ») avec chaque nombre du posterior. En-têtes `scope="col"` / `scope="row"`, chaque table a un `<caption>`.
- Aucune information par la couleur seule. Cibles de 44 px. Contraste vérifié.

### États d'interaction communs

Inchangés par rapport à 02-UI-SPEC.md et 03-UI-SPEC.md (repos, survol `--panel`, focus anneau 2 px, sélectionné 2 px `--accent` + `--accent-soft` + graisse 600, bornes `aria-disabled` + fond `--panel` + bordure pointillée + annonce). Ajouts : **contrôle verrouillé** (`aria-disabled`, icône cadenas, texte `live.locked` ou `live.obs.locked`, jamais `disabled`) ; **calcul en cours** (`aria-busy`, `<progress>`, « Arrêter le calcul ») ; **confirmation en ligne** (voir `LiveHand`).

### États du moteur à rendre

| État | Quand | Rendu |
|------|-------|-------|
| exact | mélange ≤ `EXACT_BUDGET` composantes à la main affichée | badge « exact », courbes lisses, bandes pleines |
| approché | au-delà du budget | badge « approché (Gibbs) », histogrammes en escalier, bandes hachurées, ligne de précision et diagnostic |
| diagnostic au-dessus du seuil | `max(diagnostic) > DIAG_MAX` en approché | `live.method.diag.high` (icône + texte neutre) ; **les nombres restent affichés, avec leur marque** |
| observation impossible | le moteur renvoie `null` pour une main (**ne doit pas se produire** : tout prior de ce module est une Bêta à paramètres ≥ 1) | `ImpossibleBlock` + `bayes.impossible.title` + `live.err.impossible` ; défensif, comme `est.e.impossible` en phase 3 |
| erreur de calcul | exception pendant les lots | `live.err.compute`, le posterior reste à la dernière main calculée, annonce, focus rendu au bouton qui a lancé le calcul (leçon IN-07 de 03-REVIEW) |

---

## UI Considerations

> Couverture d'états des éléments du module. Les textes d'erreur et d'état vide sont dans `## Copywriting Contract` ; ils ne sont pas répétés ici.

Applicable state considerations resolved: 31 covered, 5 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | observation à la main 0 | ✅ covered | Bloc `live.obs.empty.*` ; la densité du prior seul est dessinée, la bande est un point |
| empty | courbe de gain avant la première main terminée | ✅ covered | `live.gain.empty.*` ; aucun graphique dessiné à vide |
| empty | mélange réduit à une composante (aucune main cachée) | ✅ covered | `live.method.exact.line` donne `{m}` = 1 ; aucun cas particulier |
| loading | saut de +100 mains, lecture rapide | ✅ covered | Lots interruptibles, `<progress>` déterminé, `aria-busy`, « Arrêter le calcul » ; la lecture n'avance jamais plus vite que le calcul |
| loading | première ouverture : calcul de la main 0 | ✅ covered | Prior seul : calcul immédiat (aucune main) ; rien à attendre |
| error | observation impossible (défensif) | ✅ covered | `ImpossibleBlock` + corps propre ; aucun repli uniforme, aucun NaN |
| error | diagnostic de Gibbs au-dessus du seuil | ✅ covered | `live.method.diag.high`, nombres conservés avec leur marque, jamais cachés |
| error | exception de calcul | ✅ covered | `live.err.compute`, position conservée, focus rendu, aucune promesse rejetée non gérée |
| error | graine invalide | ✅ covered | Graine active conservée, `aria-invalid`, `est.seed.invalid`, annonce |
| partial | paramètres φ non appris avec la stratégie jouée (LIVE-10) | ✅ covered | État `non appris` + phrase nommée ; les autres paramètres s'affichent normalement |
| partial | φ sans occasion (J1 n'a pas checké face à une autre carte) | ✅ covered | État `pas encore d'occasion`, distinct de `non appris` : on ne dit pas « non appris » faute d'occasion |
| partial | calcul arrêté par l'apprenant | ✅ covered | `live.obs.stopped` ; position et posterior de la dernière main calculée |
| partial | carte de J1 cachée dans une main | ✅ covered | `live.hand.c1.hidden` seule ; ni carte ni répartition dans le DOM |
| stale | changement de prior ou de graine pendant un calcul | ✅ covered | Le calcul est annulé, retour à la main 0, annonce ; aucun résultat d'un autre prior n'est affiché |
| stale | déplacement du lecteur avant la première décision | ✅ covered | Les valeurs de la main en cours sont recalculées sur le posterior affiché ; `live.ev.after` nomme la main |
| stale | lecteur figé après la première décision | ✅ covered | `aria-disabled` + `live.obs.locked` ; le posterior de départ ne bouge plus |
| zero-one-many | une, plusieurs mains jouées dans la courbe de gain | ✅ covered | Un seul point = un marqueur ; le curseur va de 0 à N ; table équivalente à toute main choisie |
| zero-one-many | vraie valeur dans / hors de l'intervalle, au bord (borne incluse), intervalle qui exclut 0 ou 1 | ✅ covered | Une phrase par état, `live.reveal.edge`, décision du moteur sur les nombres affichés |
| populated | prior bien spécifié, uniforme, trop confiant | ✅ covered | Texte d'attente selon le prior (`expect.spec` ou `expect.other`), jamais une phrase unique |
| populated | bascule exact → Gibbs franchie en lecture, ou en revenant en arrière | ✅ covered | Annonce unique, ligne `live.switch.line`, marque du segment (hachures), badge qui repasse à « exact » en arrière |
| populated | la révélation arrive à la main 0, ou après l'étape 2 | ✅ covered | Mêmes effets ; `live.reveal.at` nomme la main ; `live.reveal.since` seulement si vrai |
| exact vs float | tout nombre affiché | ✅ covered | Type : `Frac` / `Flt` / effectif ; méthode : `MethodBadge` ; garde statique sur `web/src/ui/` ; aucun nombre du posterior sans `data-method` |
| exact vs float | vraie valeur tirée, moyenne a priori exacte, gains entiers | ✅ covered | `Flt` sous badge `live.truth.kind`, `Frac`, `Frac signed` : trois rendus, jamais dans la même cellule |
| advice | aucune action mise en avant (D-13) | ✅ covered | Cartes symétriques, ordre des coups légaux, aucune coche ni gras ni tri ; test de symétrie et test de copie (termes interdits FR et EN listés dans « Notes de copie ») |
| privacy | carte cachée de J1 jamais lue ni affichée (D-11, MAR) | ✅ covered | Type `ObservedHand` sans `c1` pour une main cachée ; DOM sans trace ; test métamorphique |
| long-text | libellés FR plus longs que EN, phrases de révélation, `{param}` | ✅ covered | Passage à la ligne, hauteur minimale 44 px, jamais fixe ; `nowrap` seulement sur `Frac` et `Flt` |
| media | mouvement réduit | ✅ covered | Seule la lecture des mains s'anime (par étapes) ; `data-motion="reduced"` + media query ; `emulateMedia` en e2e |
| media | graphiques SVG | ✅ covered | `role="img"` + titre + alternative ; texte ≥ 14 px à 390 px (viewBox 360) ; aucune donnée dans le SVG ; forme + trait + motif + légende textuelle |
| interactive-control | précédent / suivant / sauts aux bornes | ✅ covered | `aria-disabled` sans `disabled`, focus conservé, annonce |
| interactive-control | changement de langue pendant un calcul, une lecture ou une partie | ✅ covered | Le store porte l'état ; rien ne se remonte ; le calcul continue |
| interactive-control | « Recommencer la partie » | ✅ covered | Confirmation en ligne sans boîte modale, Échap annule, focus rendu ; seul usage de `--destructive` |
| overflow | tables (prior, posterior, tableau des mains, valeurs d'action, gain) à 390 px | 🧪 backstop | Régions `role="region" tabindex="0"` positionnées, première colonne collante ; `scrollWidth ≤ innerWidth` vérifié par `mobile.spec.ts` ; qualité visuelle par contrôle humain |
| overflow | six cartes (douze graphiques) à 390 px | 🧪 backstop | Une colonne, viewBox de 360, texte ≥ 14 px ; longueur de page et lisibilité des histogrammes en escalier vérifiées à la main |
| overflow | deux cartes d'action, graphique d'intervalles et boutons à 390 px | 🧪 backstop | Empilées, cibles de 44 px ; ergonomie au doigt par contrôle humain |
| performance | 500 mains × mélange exact puis Gibbs à plusieurs chaînes | 🧪 backstop | Budget et `EXACT_BUDGET` mesurés par le spike ; contrat d'interface identique ; vérifié en CI par un test de non-gel (« Arrêter le calcul » répond pendant un saut de +100) |
| performance | densités de Gibbs près des bords (φ_R = 1, θ_D = 0) | 🧪 backstop | Histogramme en cases fixes sur [0 ; 1], jamais de noyau ; comportement des quantiles près des bords validé par le spike |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | aucun (`Tool: none`) | not applicable |
| third-party | aucun | not applicable : aucun registre, aucun bloc tiers ; aucune dépendance ajoutée (ensemble de neuf paquets verrouillé au plan 01-01, vérifié par `web/scripts/audit-lockfile.mjs`) ; aucune bibliothèque de graphiques ni de statistiques : SVG fait main et moteur TypeScript maison |

---

## Alignement avec le code existant

Fichiers que les plans de la phase 4 doivent toucher ou créer, et pourquoi. Les noms des fichiers du moteur sont indicatifs : le plan et le spike les fixent.

| Fichier | Changement | Pourquoi |
|---------|------------|----------|
| `web/src/App.svelte` | deux liens de navigation `nav.live` et `nav.liveplay` ; `<Live />` et `<LivePlay />` après `<Match />` | ancres `#apprentissage` et `#jouer-j2` publiques |
| `web/src/ui/Live.svelte`, `LivePlay.svelte` (nouveaux) | conteneurs des deux sections | une section = un composant, comme `Inference` |
| `web/src/ui/{MethodBadge,PosteriorNumber,PosteriorInterval,PriorPicker,RevealPanel,RevealReport,ObservationPlayer,ObservedHandCard,MethodPanel,PosteriorBoard,ParamCard,PosteriorDensity,PosteriorBand,PosteriorTable,LiveHand,ActionValueCard,ActionIntervals,LiveGainCurve}.svelte` (nouveaux) | composants décrits ci-dessus | contrat d'interface |
| `web/src/ui/SeedField.svelte` | extraire une version à props (graine, callbacks, préfixe de `data-testid`, clés d'aide et d'annonce) ; l'instance de la phase 3 garde son rendu et ses `data-testid` | graine **propre** au module 3 |
| `web/src/ui/PlayerControls.svelte` | `prefix` : ajouter `'lv'` ; prop `positionLabel` | lecteur de l'étape 1 ; texte « Main k sur n » |
| `web/src/ui/format.ts` | `formatLevel(level, lang)` | « 95 % » produit par une fonction, jamais écrit |
| `web/src/state/live.svelte.ts` (nouveau) | état du module (voir « Page et ordre de lecture ») ; aucun accès à `scenario`, `estimation`, `match` | l'état survit à la bascule de langue |
| `web/src/core/posterior/…` (nouveau, moteur) | lois Bêta et priors (`priors.ts`), mélange exact de produits de Bêta (agrégation par paires (u, v), budget `EXACT_BUDGET`), moyenne, quantiles, densité, Gibbs à plusieurs chaînes avec diagnostic, tirage de J1 (`truth`), main observée (`ObservedHand`, sans carte cachée), valeur d'une action sous le posterior, indicateur d'apprentissage, scripts de l'étape 2 | l'interface ne calcule rien ; `purity.test.ts` couvre les nouveaux modules |
| `kuhn_bayes/…` (référence Python), `scripts/export_fixtures.py`, `web/tests/fixtures/posterior.json` | posterior exact (mélange de produits de Bêta) sur de petits jeux, moyenne et quantiles, valeurs d'action ; `--check` en CI | REF-04, REF-05 ; comparaison **exacte** pour les rationnels, 1e-12 pour les flottants déterministes, **statistique** pour Gibbs (jamais bit à bit entre deux PRNG) |
| `web/src/core/rng.ts` | quatre étiquettes de flux (`truth`, `deal`, `play`, `gibbs`) ajoutées à `STREAM_TAGS` | flux séparés |
| `web/src/i18n/fr.ts`, `en.ts` | clés du catalogue ci-dessus ; parité de clés et de paramètres ; U+00A0 devant « : ; ? ! » ; P1/P2 en anglais ; test de copie (termes interdits FR et EN de « Notes de copie » dans `live.*`) | WEB-02 ; tests `i18n.test.ts` |
| `web/src/styles/tokens.css` | **aucun changement** | contrat « Design System » |
| `web/e2e/*.spec.ts` | les sélecteurs globaux existants (`[data-testid^="bayes-row-"]`, `ev-`, `cursor-`, `profile-`, `display-`, `c2-`, `a1-`, `hand-`, `node-`, `leaf-`, `alpha`), **ceux de la phase 2** (`inf-`, `ve-`, `ct-`, `factor-`, `concord`, `jt-`, `fq-`, `out-`, `p2-`) **et ceux de la phase 3** (`est-`, `em-`, `mt-`) **ne doivent croiser aucun `data-testid` du module 3**. Préfixe unique du module : **`lv-`** (aucune occurrence actuelle dans `web/src`, `web/e2e` ni `web/tests`) | les specs comptent ces éléments sur toute la page |
| `web/e2e/` (nouveaux) | `live.spec.ts` (graine rejouée ; donnes de l'étape 2 distinctes de celles de l'étape 1 ; lecteur, sauts, arrêt du calcul ; badge et bascule ; révélation et phrases selon le prior ; étape 2 : verrouillage, recommencer avec confirmation ; clavier ; mouvement réduit ; non-gel), extension de `mobile.spec.ts` (`scrollWidth`, 390 px) | WEB-05, WEB-08 ; l'e2e ne tourne qu'en CI |
| Tests unitaires (nouveaux) | garde statique « aucun nombre du posterior hors `PosteriorNumber` / `PosteriorInterval` » ; garde « aucun nombre de donnée dans un SVG » ; i18n (parité, U+00A0, test de copie) ; flux séparés (changer le prior ne change pas les mains ; sauts = pas à pas) ; test métamorphique MAR (carte cachée) ; symétrie des deux `ActionValueCard` ; indicateur d'apprentissage sur les trois états ; concordance avec `posterior.json` | rendre les règles du contrat vérifiables |

---

## Points ouverts pour le spike et le plan

Constantes que le **spike obligatoire du posterior** (ROADMAP, Research flag) mesure et que le plan exporte du moteur. Le contrat ci-dessus dit comment chacune est **montrée** ; il ne la chiffre pas.

| Placeholder | Ce qu'il fixe | Où il se voit |
|-------------|----------------|---------------|
| `EXACT_BUDGET` | nombre maximal de composantes du mélange exact (ordre de grandeur à mesurer : ~1e5 d'après ROADMAP) | `live.method.exact.line`, `live.switch.line`, main de bascule |
| `GIBBS_CHAINS`, `GIBBS_ITERS`, `GIBBS_BURN` | nombre de chaînes, de tirages, d'échauffement | `live.method.gibbs.line` |
| `DIAG_NAME`, `DIAG_MAX` | diagnostic de convergence (R-hat ou équivalent) et seuil | `live.method.diag`, colonne `live.col.diag`, `live.method.diag.high` |
| `HIST_BINS` | nombre de cases de l'histogramme en escalier | `PosteriorDensity` en état approché |
| `EV_METHOD` | la valeur d'une action et son intervalle sont-ils calculés **sans tirage** (`exact`) ou **en tirant des CPD** (`sampled`) ? | présence de la troisième marque `live.method.sampled` |
| `HAND_AXIS_STEPS` | début de la suite 1-2-5 des graduations de l'axe des mains de la bande (la suite n'a pas de fin : la partie n'a pas de plafond) | `PosteriorBand` |
| `JUMPS` | tailles de saut (10 et 100, **verrouillé** par D-05) | `live.obs.jump` |
| `LIVE_OBS_MAX` | longueur maximale de l'étape 1 (500, **verrouillé** par D-06) | `live.obs.max`, curseur |
| `CREDIBLE_LEVEL` | 0,95 (**verrouillé** par D-09, équiqueue) | `{level}`, `{miss}` |

Un point de **définition** reste à trancher par le spike :
1. **Intervalles de Gibbs près des bords.** Les quantiles 2,5 % et 97,5 % d'une chaîne qui colle à 0 ou à 1 doivent être validés par le spike ; l'histogramme à cases fixes évite les débordements de la densité, mais pas un intervalle trop étroit si les chaînes n'explorent pas. Le diagnostic et sa phrase `live.method.diag.high` sont le garde-fou visible.

**Tranché par l'auteur [contexte D-18]** : la valeur d'une action est la **moyenne de `V_a(θ, φ)` sous le posterior**, avec l'intervalle équiqueue à 95 % de la **même** loi (centre et intervalle cohérents). Ce n'est pas l'espérance prédictive bayésienne, réservée à l'agent de la phase 5 (LIVE-07). Seul `EV_METHOD` (calcul sans tirage ou par tirages) reste au spike.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-15 (gsd-ui-checker, second pass after one revision)
