---
phase: "01"
slug: "socle-verifie-et-calculateur-de-j2"
status: approved
reviewed_at: 2026-12-07
shadcn_initialized: false
preset: none
created: "2026-12-07"
---

# Phase 01 — UI Design Contract

> Contrat visuel et d'interaction de la phase 1 (page unique : règles, main jouable, réseau, calculateur de J2). Généré par gsd-ui-researcher, vérifié par gsd-ui-checker.
>
> Convention de lecture : **(D-xx)** = décision verrouillée de 01-CONTEXT.md ; **[défaut]** = valeur choisie ici dans la latitude laissée à Claude ; **[plan 01-xx]** = fixé par un plan existant. Les écarts avec les plans sont regroupés dans « Alignement avec les plans existants », en fin de document.
>
> Principe directeur (valeur centrale du projet) : des nombres exacts auxquels l'apprenant peut se fier. Fractions d'abord, décimales sur demande avec marqueur ≈, observation impossible signalée par un texte, jamais de NaN ni de repli, couleur jamais seule.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (la pile est Svelte 5 + Vite + TypeScript ; shadcn/ui est réservé à React ; l'ensemble des neuf paquets npm est verrouillé au plan 01-01) |
| Preset | not applicable |
| Component library | none : composants Svelte 5 maison, CSS à portée de composant, jetons en propriétés CSS personnalisées |
| Icon library | none : SVG en ligne fait main (viewBox 24, trait 2 px `currentColor`, extrémités arrondies, `aria-hidden="true"`). Icônes de la phase : coche (meilleure action), égal (indifférent), triangle d'alerte (observation impossible), jeton, dos de carte |
| Font | pile système, aucun webfont ni requête externe : `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` ; `font-variant-numeric: tabular-nums` sur tous les nombres [défaut] |
| Jetons (tokens) | `web/src/styles/tokens.css`, importé une fois depuis `main.ts` ; aucun composant ne code de couleur ou d'espacement en dur [défaut] |
| Thème | clair uniquement, `color-scheme: light` déclaré ; pas de thème sombre en phase 1 [défaut] |
| Component inventory | non applicable : pas de système de composants (`Tool: none`), et `web/` n'existe pas encore. La liste des composants à écrire est dans « Composants et interactions » |

---

## Spacing Scale

Échelle déclarée (multiples de 4 uniquement) :

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | écart icône-texte, espacement interne des cellules de fraction |
| sm | 8px | espacement compact, padding vertical des cellules de tableau, padding du bandeau |
| md | 16px | espacement par défaut, marge latérale de page sur téléphone, padding des cartes et panneaux |
| lg | 24px | espacement entre blocs d'une section, marge latérale de page à partir de 640 px |
| xl | 32px | écart entre colonnes (calculateur sur deux colonnes), écart entre sections sur téléphone |
| 2xl | 48px | écart entre sections à partir de 640 px |
| 3xl | 64px | marge haute avant le premier titre, bas de page |

Exceptions (toutes des multiples de 4) :
- Cible tactile minimale **44 px** de hauteur (et de largeur pour les boutons à icône seule) pour : boutons de carte, jetons d'action, pastilles de profil, boutons de bascule, curseurs, boutons d'action de la main, liens de navigation (WCAG 2.5.5, usage téléphone, WEB-01).
- Bandeau fixe de commandes : hauteur 60 px (44 + 2 × sm). `scroll-margin-top: 76px` sur chaque section ancrée, pour que `#regles`, `#main-jouable`, `#reseau` et `#calculateur` ne passent pas sous le bandeau.
- Cartes à jouer : 64 × 96 px (≥ 480 px) et 56 × 84 px (< 480 px), rayon 8 px.
- Curseurs : pouce natif, zone de saisie de 44 px de haut ; `accent-color` fixé par jeton.
- Filets : 1 px (séparateurs de tableau) et 2 px (bordure de sélection, de meilleure action, de focus) ; ce ne sont pas des espacements. Bordure de sélection des cartes et jetons : 3 px.
- Largeur de contenu maximale **960 px**, centrée.

Points de rupture (constantes, non réutilisables en `var()` dans une media query) : 480 px (cartes réduites, cellules de tableau à 8 px), 640 px (marge latérale 24 px, espacement de sections 48 px, profils sur trois colonnes), 960 px (calculateur sur deux colonnes).

---

## Typography

Exactement quatre tailles et deux graisses.

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Body | 16px | 400 | 1.5 |
| Label | 14px | 400 (600 pour les en-têtes de tableau et les légendes d'état) | 1.4 |
| Heading | 20px | 600 | 1.2 |
| Display | 28px | 600 | 1.2 |

Affectation (aucune autre taille ni graisse) :
- **Display 28/600** : `<h1>` (`app.title`) et glyphe de carte (V/D/R, J/Q/K).
- **Heading 20/600** : `<h2>` de chaque section (`rules.title`, `hand.title`, `net.title`, `calc.title`).
- **Body 16/400** : texte courant, boutons, **tous les nombres des tableaux** (les fractions sont la valeur du produit), sous-titres `<h3>` en **16/600** (titres des tableaux d'espérance, « Si J2 choisit … »).
- **Label 14/400** : légendes, notes, étiquettes de curseur, noms de carte sous les cartes, sous-notation des en-têtes de tableau. **14/600** : en-têtes de colonnes et libellé d'état (« Meilleure action », « Observation impossible »).
- Texte du bandeau : 16/600 ; texte SVG (arbre, réseau) : 14/400 ou 14/600 en unités utilisateur, avec un `viewBox` de 360 de large pour qu'il reste ≥ 14 px à 390 px d'écran.
- Fraction empilée : numérateur et dénominateur à la taille du contexte, `line-height: 1.2`, barre de 1 px `currentColor`, `white-space: nowrap`.
- Symboles mathématiques (θ, φ, α, ≈, −, ±) rendus par la pile système ; signe moins toujours U+2212, jamais un trait d'union.

---

## Color

Répartition 60 / 30 / 10 [défaut], tous les couples texte-fond vérifiés (rapport de contraste calculé) :

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--bg #FAF9F6` ; `--surface #FFFFFF` | fond de page ; faces de cartes, cellules de tableau, champs |
| Secondary (30%) | `--panel #EFF2F6` ; `--felt #DDEBE3` ; `--felt-border #2F6B55` | en-têtes de tableau, pastilles non sélectionnées, fond des figures SVG, bandeau ; tapis de la table de poker (PokerTable et main jouable) |
| Accent (10%) | `--accent #1D5FD1` ; `--accent-soft #E4EDFB` | voir la liste réservée ci-dessous |
| Destructive | `--destructive #B42318` | **non utilisé en phase 1** (aucune action destructive) ; jeton réservé pour les phases suivantes |

Couleurs de texte et de filets : `--text #1B2430` (14,9:1 sur `--bg`), `--text-muted #4A5565` (7,2:1), `--border #C9D0DA` (séparateurs décoratifs seulement), `--border-strong #6F7A8C` (4,1:1 sur `--bg` : contours de champs, de cartes, traits des schémas SVG).

Couleurs sémantiques (autres que l'accent) :

| Role | Value | Usage |
|------|-------|-------|
| Success | `--success #17703F` sur `--success-soft #E3F3EA` (5,3:1) | **uniquement** le bloc `best` quand il y a une meilleure action, et la bordure du tableau de cette action |
| Warning | `--warning #7A4B00` sur `--warning-soft #FFF1D6` (6,6:1), bordure `--warning-border #9A5B00` | **uniquement** le bloc `impossible` (observation impossible) |

Accent reserved for :
1. l'état sélectionné (`aria-pressed="true"`) des cartes de J2 (`c2-*`) et des jetons d'action de J1 (`a1-*`) : bordure 3 px + fond `--accent-soft` ;
2. la pastille de profil cochée et le segment actif de la bascule fraction/décimal : bordure 2 px + fond `--accent-soft` ;
3. le remplissage et le pouce des curseurs (`accent-color`) ;
4. l'anneau de focus clavier `:focus-visible` (2 px, décalage 2 px) sur tous les contrôles ;
5. le bouton primaire `hand-analyse` (fond `--accent`, texte `#FFFFFF`, 5,8:1) ;
6. les liens du texte (`#calculateur`, navigation) : texte `--accent` souligné.

L'accent n'est **jamais** utilisé pour : la meilleure action (c'est `--success`), l'observation impossible (c'est `--warning`), les titres, les filets, les traits des arbres et réseaux, les nombres.

Règle de non-dépendance à la couleur (D-13, WEB-07, avant WEB-08) : toute information portée par une couleur l'est aussi par une forme ou un texte.
- Sélection : bordure épaissie + coche SVG de 16 px dans le coin + graisse 600 de l'étiquette.
- Meilleure action : icône coche + texte « Meilleure action » + écart chiffré ; indifférent : icône « = » + mot « indifférent ».
- Observation impossible : icône triangle + titre « Observation impossible » + explication.
- Signe d'un gain : signe explicite (U+2212 pour négatif, « + » pour positif), jamais de rouge/vert.
- Carte de J1 cachée : dos hachuré avec « ? » + `aria-label`, jamais une simple teinte.

---

## Copywriting Contract

Chaque texte existe en français ET en anglais (WEB-02). Les paramètres `{x}` sont identiques dans les deux langues (le test de parité de plan 01-05 les vérifie). Aucun nombre du jeu n'est écrit en dur dans un texte : tout nombre vient du moteur et passe par `<Frac>`.

Vocabulaire fixé :
- Cartes (D-07) : français Valet / Dame / Roi (V / D / R) ; anglais Jack / Queen / King (J / Q / K). Les identifiants internes restent V/D/R.
- Actions, libellés en minuscules : français « mise », « check », « suit », « couche » ; anglais « bet », « check », « call », « fold ». Identifiants internes inchangés.
- Joueurs : français **J1 / J2** ; anglais **P1 / P2** [défaut]. Raison : en anglais, « J1 » se confondrait avec « J » (Jack) ; les paramètres deviennent θ_J, θ_Q, θ_K, φ_J, φ_Q, φ_K. Les noms de variables du réseau (C1, C2, A1, A2, A3) restent identiques dans les deux langues.
- Unité : « jeton(s) » / « chip(s) », jamais de pluriel construit (on évite de l'écrire à côté d'un nombre).

| Element | Copy |
|---------|------|
| Primary CTA | FR : **Analyser cette situation** (`hand.analyse`) — EN : **Analyze this situation**. Bouton primaire, repousse la carte de J2 et l'action de J1 de la main dans le calculateur et conduit à `#calculateur` |
| Secondary CTA | FR : **Nouvelle main** (`hand.new`) — EN : **New hand**. Bouton secondaire (contour `--border-strong`, fond `--surface`) |
| Empty state heading | Sans objet : il n'existe aucun état vide. Le scénario est toujours complet (défaut : carte Dame, action « mise », profil Nash, α = 1/6, affichage en fractions). Ce défaut est volontaire : c'est une indifférence exacte, qui montre dès l'ouverture l'intérêt des fractions |
| Empty state body | Sans objet. Seul cas sans contenu possible, JavaScript désactivé : `<noscript>` statique et bilingue (voir catalogue, clé `noscript`) |
| Error state | **Observation impossible** (seule erreur de la phase, voir `bayes.impossible` dans le catalogue). Elle dit le problème (aucune carte possible de J1 ne joue cette action avec ce profil, vraisemblance totale nulle, donc pas de posterior) et la sortie (choisir une autre action observée ou un autre profil). Jamais « NaN », jamais une loi uniforme de repli (D-05) |
| Destructive confirmation | Aucune action destructive en phase 1. « Nouvelle main » abandonne la main en cours sans confirmation : rien n'est persisté et rien n'est perdu |

### Catalogue bilingue

Les clés reprennent celles des plans 01-05 à 01-11 ; « (nouvelle) » marque une clé que le plan doit ajouter. Les majuscules et ponctuations sont celles à afficher (espace insécable avant « : » et « ? » en français).

**Global et bandeau**

| Clé | Français | English |
|-----|----------|---------|
| `app.title` | Kuhn poker bayésien | Bayesian Kuhn poker |
| `lang.toggle` | English | Français |
| `lang.toggle.aria` | Passer l'interface en anglais | Switch the interface to French |
| `display.group` | Affichage des nombres | Number display |
| `display.fraction` | Fraction | Fraction |
| `display.decimal` | Décimal | Decimal |
| `frac.over` | {n} sur {d} | {n} over {d} |
| `frac.minus` | moins {x} | minus {x} |
| `frac.plus` (nouvelle) | plus {x} | plus {x} |
| `frac.approx` | environ {x} | about {x} |
| `nav.aria` | Sections de la page | Page sections |
| `nav.rules` | Règles | Rules |
| `nav.hand` | Main jouable | Playable hand |
| `nav.network` | Réseau | Network |
| `nav.calculator` | Calculateur | Calculator |
| `noscript` (statique, `index.html`, les deux langues l'une sous l'autre) | Ce simulateur calcule dans votre navigateur : activez JavaScript pour l'utiliser. | This simulator computes in your browser: enable JavaScript to use it. |

**Cartes, actions, joueurs**

| Clé | Français | English |
|-----|----------|---------|
| `card.V.short` / `card.D.short` / `card.R.short` | V / D / R | J / Q / K |
| `card.V.name` / `card.D.name` / `card.R.name` | Valet / Dame / Roi | Jack / Queen / King |
| `action.mise` / `.check` / `.suit` / `.couche` | mise / check / suit / couche | bet / check / call / fold |
| `table.j1` / `tree.j1` | J1 | P1 |
| `table.j2` / `tree.j2` | J2 | P2 |
| `player.j1.long` / `player.j2.long` (nouvelles, `aria-label`) | Joueur 1 / Joueur 2 | Player 1 / Player 2 |

**Règles, arbre de jeu (section `#regles`)**

| Clé | Français | English |
|-----|----------|---------|
| `rules.title` | Les règles du Kuhn poker | Kuhn poker rules |
| `rules.cards` | Trois cartes, de la plus faible à la plus forte : Valet (V) < Dame (D) < Roi (R). | Three cards, weakest to strongest: Jack (J) < Queen (Q) < King (K). |
| `rules.ante` | Chaque joueur reçoit une carte différente et pose 1 jeton (l'ante). | Each player gets a different card and puts in 1 chip (the ante). |
| `rules.j1` | J1 parle en premier : il checke ou il mise 1 jeton. | P1 acts first: check, or bet 1 chip. |
| `rules.after.bet` | Si J1 mise, J2 suit (il ajoute 1 jeton) ou se couche. | If P1 bets, P2 calls (adds 1 chip) or folds. |
| `rules.after.check` | Si J1 checke, J2 checke aussi (abattage) ou mise 1 jeton ; J1 doit alors suivre ou se coucher. | If P1 checks, P2 checks too (showdown) or bets 1 chip; P1 must then call or fold. |
| `rules.showdown` | À l'abattage, la carte la plus forte gagne le pot. Celui qui se couche perd ce qu'il a déjà mis. | At showdown, the higher card wins the pot. A player who folds loses what they have already put in. |
| `rules.hidden` (une seule phrase, D-01) | La carte de J1 n'est vue qu'à l'abattage : si quelqu'un se couche, elle reste cachée. | P1's card is only seen at showdown: if someone folds, it stays hidden. |
| `tree.title` | Arbre de jeu | Game tree |
| `tree.legend` | Gain net de J2 sur la main, ante comprise, en jetons. | P2's net gain for the hand, ante included, in chips. |
| `tree.pm` (nouvelle) | ± : le signe dépend de qui a la carte la plus forte. | ±: the sign depends on who holds the higher card. |
| `tree.showdown` | abattage | showdown |
| `tree.fold.j1` / `tree.fold.j2` (nouvelles) | J1 se couche / J2 se couche | P1 folds / P2 folds |
| `tree.alt` (nouvelle, `<title>` du SVG) | Arbre de jeu : J1 mise ou checke, J2 répond, avec le gain net de J2 à chacune des cinq feuilles. | Game tree: P1 bets or checks, P2 responds, with P2's net gain at each of the five leaves. |

**Main jouable (section `#main-jouable`)**

| Clé | Français | English |
|-----|----------|---------|
| `hand.title` | Une main contre J1 | A hand against P1 |
| `hand.intro` | Vous jouez J2. J1 suit le profil choisi plus bas ; sa carte reste cachée jusqu'à l'abattage. | You play P2. P1 follows the profile chosen below; their card stays hidden until the showdown. |
| `hand.profile` | Profil de J1 : {profile} | P1's profile: {profile} |
| `hand.profile.change` | Changer de profil | Change profile |
| `hand.you` | Votre carte (J2) | Your card (P2) |
| `hand.j1card` | Carte de J1 | P1's card |
| `hand.j1card.hidden` (`aria-label`) | Carte de J1, face cachée | P1's card, face down |
| `hand.a1` | J1 a joué « {action} ». | P1 played “{action}”. |
| `hand.choose` | À vous : choisissez l'action de J2. | Your turn: choose P2's action. |
| `hand.reply` | J1 répond « {action} ». | P1 replies “{action}”. |
| `hand.result.j2fold` | Vous vous couchez : J1 empoche le pot. | You fold: P1 takes the pot. |
| `hand.result.j1fold` | J1 se couche : vous empochez le pot. | P1 folds: you take the pot. |
| `hand.result.showdown` | Abattage : la carte la plus forte gagne le pot. | Showdown: the higher card wins the pot. |
| `hand.gain` | Votre gain net, ante comprise, en jetons : | Your net gain, ante included, in chips: |
| `hand.hidden` | La carte de J1 reste cachée : il n'y a pas eu d'abattage. | P1's card stays hidden: there was no showdown. |
| `hand.new` | Nouvelle main | New hand |
| `hand.analyse` | Analyser cette situation | Analyze this situation |

**Réseau bayésien (section `#reseau`)**

| Clé | Français | English |
|-----|----------|---------|
| `net.title` | Le réseau bayésien | The Bayesian network |
| `net.lead` | Chaque variable est une étape de la partie. Une flèche A → B signifie que B dépend de A. | Each variable is a step of the game. An arrow A → B means B depends on A. |
| `net.C1.step` | Carte de J1 | P1's card |
| `net.C2.step` | Carte de J2 | P2's card |
| `net.A1.step` | Action de J1 | P1's action |
| `net.A2.step` | Action de J2 | P2's action |
| `net.A3.step` | Réponse de J1 | P1's response |
| `net.theta` | θ_c = P(mise \| C1 = c) : probabilité que J1 mise avec la carte c. | θ_c = P(bet \| C1 = c): probability that P1 bets with card c. |
| `net.phi` | φ_c = P(suit \| C1 = c, J1 a checké puis J2 a misé) : probabilité que J1 suive avec la carte c. | φ_c = P(call \| C1 = c, P1 checked then P2 bet): probability that P1 calls with card c. |
| `net.legend.hidden` (nouvelle) | Pointillés : la carte de J1, que J2 ne voit pas. | Dashed: P1's card, which P2 cannot see. |
| `net.table.caption` (nouvelle) | θ et φ du profil {profile} | θ and φ of the {profile} profile |
| `net.soon` | L'animation du calcul sur ce réseau viendra dans un prochain module. | The animation of the computation on this network will come in a later module. |
| `net.alt` (nouvelle, `<title>` du SVG) | Réseau bayésien à cinq variables, C1, C2, A1, A2, A3, et sept arcs. | Bayesian network with five variables, C1, C2, A1, A2, A3, and seven arcs. |

**Calculateur de J2 (section `#calculateur`)**

| Clé | Français | English |
|-----|----------|---------|
| `calc.title` | Calculateur de J2 | P2 calculator |
| `calc.lead` | Choisissez la carte de J2, l'action observée de J1 et le profil de J1. Le calculateur donne la probabilité de chaque carte de J1, puis l'espérance de gain de chaque action de J2. | Choose P2's card, P1's observed action and P1's profile. The calculator gives the probability of each P1 card, then the expected gain of each P2 action. |
| `calc.pick.card` (nouvelle) | Carte de J2 | P2's card |
| `calc.pick.action` (nouvelle) | Action observée de J1 | P1's observed action |
| `calc.situation` | Situation : J2 a la carte {card}, J1 a joué « {action} ». | Situation: P2 holds the {card}, P1 played “{action}”. |
| `calc.decision.mise` | J1 a misé : J2 doit suivre ou se coucher. | P1 bet: P2 must call or fold. |
| `calc.decision.check` | J1 a checké : J2 doit checker ou miser. | P1 checked: P2 must check or bet. |
| `table.j1card.aria` (nouvelle) | Carte de J1, face cachée | P1's card, face down |
| `bayes.caption` | Probabilité de chaque carte de J1, sachant la carte de J2 et l'action observée | Probability of each P1 card, given P2's card and the observed action |
| `bayes.card` | Carte de J1 | P1's card |
| `bayes.prior` | Prior | Prior |
| `bayes.likelihood` | Vraisemblance | Likelihood |
| `bayes.product` | Produit | Product |
| `bayes.posterior` | Posterior | Posterior |
| `bayes.total` | Total Z (normalisation) | Total Z (normalization) |
| `bayes.note` (nouvelle) | Posterior = produit ÷ Z. | Posterior = product ÷ Z. |
| `bayes.impossible.title` (nouvelle) | Observation impossible | Impossible observation |
| `bayes.impossible` | Avec ce profil, J1 ne joue jamais « {action} » avec aucune des cartes qu'il peut tenir : la vraisemblance totale vaut 0, il n'y a donc pas de posterior à calculer. Choisissez une autre action observée ou un autre profil. | With this profile, P1 never plays “{action}” with any card they could hold: the total likelihood is 0, so there is no posterior to compute. Choose another observed action or another profile. |
| `ev.title` (nouvelle) | Espérance de gain de J2, action par action | P2's expected gain, action by action |
| `ev.if` | Si J2 choisit « {action} » | If P2 chooses “{action}” |
| `ev.posterior` | Posterior | Posterior |
| `ev.gain` | Gain net de J2 | P2's net gain |
| `ev.value` | Valeur pour cette carte | Value for this card |
| `ev.product` | Posterior × valeur | Posterior × value |
| `ev.total` | Espérance de l'action | Expected gain of the action |
| `ev.branch.suit` | J1 suit | P1 calls |
| `ev.branch.couche` | J1 se couche | P1 folds |
| `ev.branch.prob` (nouvelle, précède φ) | probabilité | probability |
| `ev.best` | Meilleure action : « {action} » | Best action: “{action}” |
| `ev.margin` | Avance sur « {other} » : | Lead over “{other}”: |
| `ev.tie` | J2 est indifférent : « {a} » et « {b} » ont la même espérance de gain : | P2 is indifferent: “{a}” and “{b}” have the same expected gain: |

Note sur `ev.tie` : le mot « indifférent » / « indifferent » est écrit **en minuscules au milieu de la phrase** dans les deux langues, pour que les contrôles `grep -c "indifférent"` / `"indifferent"` du plan 01-07 passent tels quels. L'égalité est décidée par `Rational.cmp`, jamais sur les décimales.

**Profil de J1 et curseurs**

| Clé | Français | English |
|-----|----------|---------|
| `profile.title` | Profil de J1 | P1's profile |
| `profile.nash.name` / `.bluffeur` / `.passif` / `.trop_prudent` / `.collant` / `.libre` | Nash / Bluffeur / Passif / Trop prudent / Collant / Libre | Nash / Bluffer / Passive / Over-cautious / Sticky / Free |
| `profile.nash.why` | Équilibre de Nash : J1 bluffe juste assez pour ne pas être exploitable. | Nash equilibrium: P1 bluffs just enough to be unexploitable. |
| `profile.bluffeur.why` | Bluffe souvent avec le Valet. | Often bluffs with the Jack. |
| `profile.passif.why` | Mise rarement, même avec le Roi. | Rarely bets, even with the King. |
| `profile.trop_prudent.why` | Se couche trop souvent avec la Dame. | Folds the Queen too often. |
| `profile.collant.why` | Suit trop souvent, même avec le Valet. | Calls too often, even with the Jack. |
| `profile.libre.why` | Réglez vous-même les six paramètres. | Set the six parameters yourself. |
| `profile.alpha` (nouvelle) | α : paramètre de bluff de l'équilibre de Nash | α: Nash equilibrium bluffing parameter |
| `profile.hidden` | Avec le profil {profile}, la carte de J1 reste cachée dans cette part des mains (J2 joue Nash) : | With the {profile} profile, P1's card stays hidden in this share of hands (P2 plays Nash): |
| `cursor.group` | Les six paramètres de J1 | P1's six parameters |
| `cursor.bet` | θ_{short} : mise avec la carte {name} | θ_{short}: bets with the {name} |
| `cursor.call` | φ_{short} : suit avec la carte {name} | φ_{short}: calls with the {name} |

---

## Composants et interactions

### Page et ordre de lecture (D-03)

Page unique, aucun routeur, ancres natives. Ordre vertical fixe : bandeau fixe → `<h1>` → navigation → `#regles` → `#main-jouable` → `#reseau` → `#calculateur`.

- **Bandeau fixe** (`position: sticky; top: 0`, fond `--panel`, filet bas 1 px, hauteur 60 px) : à gauche la bascule d'affichage (`display-fraction` / `display-decimal`, deux pastilles radio en segments), à droite la bascule de langue (`lang-toggle`). **Aucun titre dans le bandeau** : à 390 px le titre, les deux segments et la langue ne tiennent pas sur une ligne (D-06 : la bascule reste visible en permanence). Le titre `app.title` est le `<h1>` (Display 28/600) sous le bandeau.
- **Point focal par écran** : dans le calculateur, le bloc `best` (coche + texte du verdict), placé avant les tableaux d'EV, car c'est la réponse à la question posée ; dans la main jouable, le bloc `hand-result`, car il conclut la main. Tout le reste est hiérarchisé autour de ces deux blocs.
- **Bascule de langue** : bouton unique, texte = nom de **l'autre** langue (« English » en français, « Français » en anglais), attribut `lang` du bouton réglé sur la langue cible, `aria-label` = `lang.toggle.aria`. Ne modifie jamais le scénario (carte, profil, curseurs, action, affichage). Langue d'ouverture : langue du navigateur, français sinon anglais (D-06).
- **Bascule d'affichage** : `fieldset` + `legend` (`display.group`, masquée visuellement), deux pastilles radio, défaut « Fraction ». Le mode ne change que le rendu (`Frac`), jamais la valeur.
- **Navigation** : `<nav aria-label>` de quatre liens ancres, sous le `<h1>`, non fixe, qui passent à la ligne si nécessaire (jamais de défilement horizontal), hauteur 44 px par lien.
- **Sections** : `<section>` avec `<h2>` Heading 20/600 relié par `aria-labelledby`, séparées de 32 px (< 640 px) ou 48 px (≥ 640 px).
- Aucune animation en phase 1 : changement d'état instantané. Seules transitions admises : `background-color` et `border-color` sur 120 ms, désactivées sous `@media (prefers-reduced-motion: reduce)`. Défilement d'ancre natif, sans `scroll-behavior: smooth`.

### Frac (composant de rendu unique des nombres du moteur) [plan 01-05]

- Mode fraction : entier seul s'il est entier ; sinon numérateur au-dessus du dénominateur séparés par une barre de 1 px, centrés, avec 4 px de marge horizontale. Signe U+2212 placé devant, centré verticalement sur la barre.
- Mode décimal : 4 chiffres, séparateur de la langue (« , » en français, « . » en anglais), préfixe « ≈ » **seulement** si la décimale diffère de la valeur (jamais de « = »). `0` s'affiche « 0 ».
- Gains : prop optionnelle `signed` qui préfixe « + » aux valeurs positives. Utilisée pour les gains (feuilles de l'arbre, colonne « Gain net de J2 », résultat de la main), jamais pour les probabilités.
- `white-space: nowrap`, `role="math"`, `aria-label` traduit (`frac.*`), `data-value` = chaîne exacte du moteur.
- Alignement en tableau : centré dans la cellule, en-tête de colonne centré aussi.

### PokerTable (D-04) [plan 01-06]

- **Tapis** : conteneur `--felt`, bordure 2 px `--felt-border`, rayon 64 px (forme de stade, à toutes les largeurs), padding 24 px, largeur 100 % (max 560 px). Trois zones empilées, centrées :
  1. **Siège de J1** : étiquette « J1 » (14/600) et dos de carte (64 × 96, 56 × 84 en dessous de 480 px) : fond `--surface`, hachures diagonales 2 px `--border-strong` tous les 8 px, glyphe « ? » (Display 28/600, `--text-muted`) sur disque blanc ; `data-testid="j1-card"`, `data-face="hidden"`, `aria-label` = `table.j1card.aria`. Ne montre jamais de figure.
  2. **Centre** : légende `calc.pick.action` (14/600) et les deux **jetons d'action** `a1-mise`, `a1-check` : boutons pastille (min 96 × 44 px, rayon 24 px (plafonné en pastille pleine à 44 px de haut), icône de jeton de 12 px à gauche puis le libellé `action.*`), `aria-pressed`, groupe `role="group"` nommé par `calc.pick.action`.
  3. **Siège de J2** : étiquette « J2 » et les trois **cartes-boutons** `c2-V`, `c2-D`, `c2-R` : face `--surface`, bordure 1 px `--border-strong`, rayon 8 px, glyphe `card.X.short` (Display 28/600) centré, nom `card.X.name` (Label 14/400) dessous, `aria-label` = nom complet, `aria-pressed`, groupe nommé par `calc.pick.card`. Écart de 16 px.
- **Sélection** (cartes et jetons) : bordure 3 px `--accent`, fond `--accent-soft`, coche SVG 16 px dans le coin haut-droit, libellé en 600. Survol : fond `--panel`. Pas d'état désactivé : toutes les cartes et actions sont toujours choisissables.
- **Phrase de situation** (`calc.situation`) sous le tapis, 16/400 ; puis le rappel de décision (`calc.decision.mise` ou `calc.decision.check`) en 14/400 `--text-muted`.
- Clavier : ordre de tabulation = ordre de lecture (siège de J1, jetons de J1, puis cartes de J2 ; tranché par Étienne le 2026-12-08) ; Espace et Entrée activent ; la sélection est un bouton à bascule, pas de flèches requises.

### BayesTable (D-05) [plan 01-06]

- `<table>` avec `<caption>` (`bayes.caption`, 14/400 `--text-muted`, au-dessus). Colonnes : carte de J1 | prior | vraisemblance | produit | posterior. En-têtes 14/600 sur fond `--panel`, **avec une sous-ligne de notation 14/400** (identique en phase 2, pour que la table animée du module 1 reprenne la même mise en page des facteurs) : `P(C1)`, `P(A1 | C1)`, `P(C1)·P(A1 | C1)`, `÷ Z`.
- Une ligne par carte possible de J1 (les deux cartes différentes de C2, dans l'ordre V, D, R) ; libellé = nom de carte. Les lignes dont le posterior vaut 0 **restent affichées** avec « 0 ».
- **Ligne de total** (`bayes.total`) : Z dans la colonne « produit », « 1 » dans la colonne « posterior » (vérification visuelle de la normalisation), fond `--panel`. Sous le tableau, `bayes.note` (14/400).
- Séparateurs horizontaux 1 px `--border`, padding vertical 8 px, padding horizontal 8 px (< 480 px) ou 16 px.
- **Cas impossible** : les lignes sont rendues **sans** colonne posterior (produits tous à 0), suivies du bloc `impossible` (voir ci-dessous). Aucun nombre posterior, aucun repli.
- **Bloc `impossible`** (`data-testid="impossible"`, `role="status"`) : fond `--warning-soft`, bordure 2 px `--warning-border`, rayon 8 px, padding 16 px, icône triangle d'alerte 24 px, titre `bayes.impossible.title` (16/600, `--warning`) puis `bayes.impossible` (16/400, `--text`). Même emplacement que le verdict.

### EvTable et bloc de décision (D-12, D-13, D-14) [plan 01-07]

- **Ordre** : titre `ev.title` (`<h3>`), puis le **bloc de décision `best` en premier** (le verdict avant le détail), puis un tableau par action (`ev-{action}`), dans l'ordre fixé par le moteur. Le verdict d'abord permet de lire le résultat sans défiler à 390 px.
- **Bloc `best`** (`role="status"`, `aria-live="polite"`, `data-actions`, `data-tie`, `data-margin`) : padding 16 px, rayon 8 px, icône 24 px.
  - Meilleure action : fond `--success-soft`, bordure 2 px `--success`, icône **coche**, texte `ev.best` (16/600 `--success`), puis `ev.margin` et l'écart en `<Frac>`.
  - Égalité : fond `--panel`, bordure 2 px `--border-strong`, icône **égal**, texte `ev.tie` (16/600) puis l'espérance commune en `<Frac>`. Aucun des deux tableaux n'est mis en avant.
- **Tableau d'une action** (`ev-{action}`) : `<h3>` `ev.if` (16/600) ; colonnes posterior | gain net de J2 | valeur pour cette carte | posterior × valeur ; une ligne par carte de J1 (`ev-row-{action}-{card}`, **mêmes lignes et même ordre que la table de Bayes**, cf. CONTEXT « Specifics ») ; ligne de somme `ev.total` portant l'espérance (`ev-value-{action}`, 16/600). Pour « mise » après check, la colonne « gain » se déploie en deux sous-lignes `ev.branch.suit` / `ev.branch.couche`, chacune avec sa probabilité φ (précédée de `ev.branch.prob`) puis son gain en `<Frac signed>` ; les branches de probabilité nulle sont omises.
- Tableau de la meilleure action : bordure 2 px `--success` en plus de la coche dans son titre ; jamais la couleur seule (D-13).
- Cas impossible : ni verdict ni tableaux d'espérance ; le bloc `impossible` tient lieu de résultat. **Aucune ligne « valeur de toute la partie »** (D-14).

### ProfilePicker (D-08, D-09) [plan 01-08]

- **Profils** : `fieldset` + `legend` (`profile.title`), six pastilles radio natives (`profile-{nom}`) dans des `<label>` de 44 px de haut, rayon 24 px (plafonné en pastille pleine à 44 px de haut), grille 2 colonnes (< 640 px) ou 3 colonnes. Pastille cochée : bordure 2 px `--accent`, fond `--accent-soft`, le point natif du radio reste visible. Anneau de focus sur le `<label>` (`:has(input:focus-visible)`).
- **Justification** du profil actif (`profile.*.why`, 14/400, `aria-live="polite"`) sous la grille : phrase qualitative sans nombre.
- **Curseur α** (`alpha`, 0 à 4) : visible **uniquement** quand le profil est Nash ; libellé `profile.alpha` avec la valeur en `<Frac>`.
- **Six curseurs** (`cursor-{bet|call}-{carte}`, `<input type="range" min="0" max="12" step="1">`) : grille 2 colonnes à toutes les largeurs (colonne gauche θ, colonne droite φ, une carte par ligne dans l'ordre V, D, R ; en dessous de 480 px la grille garde 2 colonnes, chaque cellule faisant au plus 172 px). Cellule : étiquette `cursor.bet` / `cursor.call` (14/400, peut passer à la ligne), puis l'`<input>` pleine largeur (44 px de haut, `accent-color`), puis la valeur `<Frac>` (16/400). `aria-valuetext` = texte de la fraction. Pas de graduations tracées (la valeur est lue à côté du curseur).
- Choisir un profil positionne les curseurs ; toucher un curseur bascule en « Libre » (D-09). Passer de Nash à Libre ne déplace aucun curseur.
- **Ligne `hidden-probability`** (`data-value`, 14/400, `profile.hidden` suivi de `<Frac>`), calculée par le moteur pour le profil actif, jamais « 41 % » en dur.

### Calculateur : disposition [défaut]

- **< 960 px** : une colonne. Ordre : `calc.title`, `calc.lead`, PokerTable (+ phrase de situation), ProfilePicker, puis les résultats (verdict, BayesTable, EvTable). Mise en page téléphone « utilisable, pas optimisée » (V2-03) : aucun défilement horizontal de la page, tableaux compris.
- **≥ 960 px** : deux colonnes `minmax(0, 5fr) / minmax(0, 7fr)`, écart 32 px. Colonne gauche = saisies (PokerTable puis ProfilePicker), colonne droite = résultats. Le verdict et les tableaux sont ainsi visibles pendant qu'on déplace un curseur. Pas de colonne collante.
- **Conteneur de tableau** : `overflow-x: auto`, `role="region"`, `tabindex="0"`, `aria-labelledby` (légende du tableau) pour que le défilement reste accessible au clavier ; jamais de défilement horizontal au niveau de la page (WEB-01).

### Rules et GameTree (D-01) [plan 01-10]

- **Rules** : `<h2>` puis six phrases `rules.cards` → `rules.showdown` en liste `<ul>` (Body 16/400), puis `rules.hidden` seule, dans son propre paragraphe en 16/600 (l'information cachée, en une phrase), puis l'arbre.
- **GameTree** : SVG fait main, `viewBox="0 0 360 336"`, largeur 100 % (max 560 px), orientation **gauche-droite** (racine à gauche, feuilles alignées dans la colonne de droite), fond `--panel`, rayon 8 px. `<title>` = `tree.alt`.
  - Nœuds de décision : disque 32 px `--surface`, contour 2 px `--border-strong`, étiquette `tree.j1` / `tree.j2` (14/600) ; racine = J1, puis J2, puis (branche check → mise) J1.
  - Arcs : trait 2 px `--border-strong` coudé, étiquette d'action `action.*` (14/400) posée sur le trait.
  - Cinq feuilles, rangées à 56 px d'intervalle, ordre de `leafSummaries()` : (mise, suit), (mise, couche), (check, check), (check, mise, suit), (check, mise, couche). Chaque feuille : gain de J2 (16/600, `<Frac signed>` ou son équivalent texte, tous entiers) ; paire symétrique rendue « ± » + valeur positive, avec la légende `tree.showdown` (14/400) ; gain unique avec `tree.fold.j2` (−) ou `tree.fold.j1` (+). `data-testid="leaf-{chemin}"`, `data-gains`.
  - Légende sous la figure : `tree.legend` puis `tree.pm`. Tous les nombres viennent de `leafSummaries()`.
  - Les positions sont de la mise en page ; seuls comptent l'absence de chevauchement et le texte ≥ 14 px à 390 px.

### NetworkFigure (D-02) [plan 01-10]

- `<section id="reseau">`, SVG statique `viewBox="0 0 360 272"`, largeur 100 % (max 560 px), `<title>` = `net.alt`.
- Nœuds : rectangles arrondis 128 × 48 px, fond `--surface`, contour 2 px `--border-strong`, deux lignes (nom de variable 16/600 : `C1`…`A3` ; étape `net.{v}.step` 14/400). **C1 en contour pointillé** (variable jamais vue de J2), expliqué par `net.legend.hidden`. `data-testid="node-{v}"`.
- Disposition [défaut] : colonne gauche C1 puis A1 puis A3 (x ≈ 100, y ≈ 48 / 136 / 224) ; colonne droite C2 puis A2 (x ≈ 260, y ≈ 48 / 136). Arcs calculés depuis `PARENTS`, trait 2 px `--border-strong`, flèche en marqueur SVG, `data-edge="{parent}-{enfant}"` ; l'arc C1 → A3 contourne A1 par la gauche (coude à x ≈ 16).
- Sous la figure : `net.theta` et `net.phi` (Body 16/400, indices en `<sub>`), puis un petit tableau (`net.table.caption`) des θ_c et φ_c du profil actif en `<Frac>`, puis `net.soon` (14/400 `--text-muted`). Même conteneur de tableau défilable que ci-dessus.

### PlayableHand (D-01, D-20) [plan 01-11]

- Tapis `--felt` identique à celui de PokerTable (mêmes jetons) mais **sans sélection de carte** : la carte de J2 est tirée, la carte de J1 est de dos. Composition : ligne `hand.j1card` (dos de carte) | action de J1 en pastille non interactive | ligne `hand.you` (carte de J2, face visible, glyphe + nom).
- Quand l'action de J1 est affichée : `hand.a1`, puis `hand.choose` et un bouton `hand-a2-{action}` par coup légal (grands boutons de 44 px, libellé `action.*`, bordure `--border-strong`, fond `--surface` ; **aucune sélection par défaut**, Nash ne choisit jamais à la place de l'apprenant). Si J1 doit répondre, `hand.reply`.
- **Résultat** (`hand-result`, `role="status"`, `aria-live="polite"`) : phrase d'issue (`hand.result.*`) puis `hand.gain` et le gain net en `<Frac signed>` (16/600). À l'abattage seulement, le dos de carte de J1 est remplacé par la face (`data-face="shown"`, glyphe + nom) ; en cas d'abandon la carte reste de dos et `hand.hidden` s'affiche. Changement de face instantané, sans animation.
- Boutons sous le résultat : `hand-analyse` (primaire, `--accent`) et `hand-new` (secondaire). Ligne de profil `hand.profile` avec lien `hand.profile.change` vers `#calculateur`.

### États d'interaction communs

| État | Rendu |
|------|-------|
| Repos | fond `--surface`, bordure 1 px `--border-strong` |
| Survol | fond `--panel` |
| Focus clavier (`:focus-visible`) | anneau 2 px `--accent`, décalage 2 px, jamais supprimé sans équivalent |
| Sélectionné / coché / actif | voir Color (bordure épaissie + coche + graisse 600) |
| Pressé | pas de rendu spécifique (retour = changement d'état immédiat) |
| Désactivé | aucun contrôle désactivé en phase 1 (les actions illégales ne sont pas proposées) |

Tous les contrôles sont des éléments natifs (`button`, `input[type=range]`, `input[type=radio]`, `a`) : atteignables au clavier, ordre de tabulation = ordre de lecture, valeurs des curseurs modifiables aux flèches. WEB-08 complet arrive en phase 2 ; ce contrat n'y déroge pas.

---

## UI Considerations

> Couverture d'états des éléments de la page. Les textes d'erreur et d'état vide sont dans `## Copywriting Contract` ; ici on ne les répète pas.

Applicable state considerations resolved: 10 covered, 3 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | scénario du calculateur | ✅ covered | Aucun état vide : le scénario est toujours complet (Dame, mise, Nash α = 1/6, fractions) ; seul le cas JavaScript désactivé est couvert par le `<noscript>` bilingue (voir Copywriting Contract) |
| loading | calculateur, main jouable, figures | ✅ covered | Aucun état de chargement : tout le calcul est local et synchrone (Rational BigInt), les fixtures ne sont jamais lues à l'exécution ; ni spinner ni squelette |
| error | BayesTable, EvTable | ✅ covered | Une observation impossible affiche le bloc `impossible` (`bayes.impossible`) à la place du posterior et des espérances ; jamais NaN ni loi de repli (D-05) ; message dans Copywriting Contract |
| populated | BayesTable | ✅ covered | Toujours exactement deux lignes (les deux cartes différentes de C2) plus la ligne de total |
| zero-one-many | EvTable (branches) | ✅ covered | Une ligne par carte de J1 (deux lignes) ; pour « mise » après check chaque ligne montre une ou deux branches φ, les branches de probabilité nulle sont omises (contrat de fixture) |
| partial | BayesTable, EvTable (lignes) | ✅ covered | Une carte de posterior 0 reste affichée avec « 0 » ; les deux cartes de J1 apparaissent toujours dans le même ordre V, D, R |
| long-text | Frac | ✅ covered | `white-space: nowrap` ; en mode décimal au plus 4 décimales et le préfixe « ≈ » ; les tableaux défilent dans leur conteneur plutôt que de rompre la page |
| long-text | boutons et étiquettes (FR plus long que EN) | ✅ covered | Boutons et étiquettes passent à la ligne, hauteur minimale (jamais fixe) 44 px, pas de troncature ni d'ellipse ; `hand.analyse` et `cursor.*` sont les plus longs |
| overflow | navigation, bandeau | ✅ covered | Quatre liens de navigation à la ligne ; bandeau = deux commandes seulement, titre exclu, pour tenir à 390 px |
| media | GameTree, NetworkFigure (SVG) | ✅ covered | `<title>` (`tree.alt`, `net.alt`), texte des nœuds et feuilles en vrais `<text>`, `viewBox` de 360 de large (texte ≥ 14 px à 390 px) |
| overflow | BayesTable, EvTable, tableau θ/φ à 390 px | 🧪 backstop | Conteneur `role="region" tabindex="0" overflow-x: auto` ; `scrollWidth ≤ innerWidth` de la page vérifié par `mobile.spec.ts` (plan 01-11) ; qualité visuelle par le contrôle humain des plans 01-06, 01-07 |
| overflow | EvTable « mise » après check, profil Collant, (R, check) | 🧪 backstop | Tableau le plus large, deux sous-lignes par carte ; couvert par le cas explicite de `mobile.spec.ts` (plan 01-11) |
| interactive-control | six curseurs et α à 390 px | 🧪 backstop | Deux colonnes d'au plus 172 px, hauteur 44 px ; ergonomie au doigt vérifiée par le contrôle humain du plan 01-08 (Chromium ne démarre pas dans ce conteneur) |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | aucun (`Tool: none`) | not applicable |
| third-party | aucun | not applicable : aucun registre, aucun bloc tiers ; aucune dépendance de composants ajoutée (ensemble de neuf paquets verrouillé au plan 01-01) |

---

## Alignement avec les plans existants

Les plans 01-02 à 01-12 fixent déjà les noms de composants, les `data-testid`, les ancres (`#regles`, `#main-jouable`, `#reseau`, `#calculateur`), le contrôle à 390 px et les fichiers i18n ; ce contrat les reprend tels quels. Les écarts ou ajouts ci-dessous sont à appliquer lors de la révision des plans.

| Plan | Ce qui change | Pourquoi |
|------|---------------|----------|
| 01-05 (tâche 3, `App.svelte`) | Le bandeau fixe ne contient **que** la bascule d'affichage (`display-*`) et la bascule de langue (`lang-toggle`) ; `t('app.title')` devient le `<h1>` sous le bandeau, et `document.title` reste `app.title`. `lang.toggle` affiche le nom de l'**autre** langue, avec `lang` sur le bouton et un `aria-label` (`lang.toggle.aria`, nouvelle clé). Hauteur 60 px, `scroll-margin-top: 76px` sur les sections | Titre + segments + langue ne tiennent pas à 390 px ; la bascule doit rester visible en permanence (D-06). Les e2e du plan ne dépendent que de `document.title` et des `data-testid`, inchangés |
| 01-05 (tâches 1 et 3) | Créer `web/src/styles/tokens.css` (jetons de ce contrat) et l'importer depuis `main.ts` ; `Frac.svelte` reçoit la prop optionnelle `signed` (préfixe « + » des gains) et la clé `frac.plus`. `white-space: nowrap` sur `Frac` | Aucun plan ne crée les jetons ; premier plan qui style un composant. Les gains D-11 s'écrivent « +1 », « +2 » comme dans la décision |
| 01-06 (`PokerTable`, `BayesTable`, `Calculator`) | `role="group"` + nom (`calc.pick.card`, `calc.pick.action`) sur les cartes et jetons ; sélection = bordure 3 px + coche + graisse 600 (en plus de `aria-pressed`) ; tapis `--felt`, forme de stade. `BayesTable` : sous-ligne de notation dans chaque en-tête, ligne de total avec Z **et** posterior = 1, `bayes.note`, `bayes.impossible.title` ; conteneur de tableau `role="region" tabindex="0"`. `Calculator.svelte` enveloppe saisies / résultats pour la disposition deux colonnes ≥ 960 px | Pas de signal par la couleur seule ; défilement des tableaux atteignable au clavier ; même mise en page de facteurs qu'en phase 2 (CONTEXT « Specifics ») |
| 01-07 (`EvTable`) | Le bloc `best` est rendu **avant** les deux tableaux (verdict puis détail) ; le tableau de la meilleure action porte aussi une coche dans son titre ; `ev.if`, `ev.best`, `ev.tie` prennent le libellé d'action **entre guillemets** (« {action} »), ce qui évite toute conjugaison ; `ev.tie` contient le mot « indifférent » / « indifferent » en minuscules ; nouvelle clé `ev.title`, `ev.branch.prob`. Le test e2e de liste blanche des `data-testid` de `#calculateur` doit **aussi** admettre les préfixes `profile-`, `cursor-` et `hidden-probability` | À 390 px le verdict ne doit pas être au bas de la page. **Conflit détecté** : le plan 01-08 place `profile-*`, `cursor-*` et `hidden-probability` dans `#calculateur` (via `ProfilePicker`), ce que la liste blanche actuelle du plan 01-07 refuserait ; le plan 01-08 doit mettre à jour `calculator.spec.ts` |
| 01-08 (`ProfilePicker`) | Pastilles radio en grille 2 colonnes (< 640 px) / 3 ; six curseurs en 2 colonnes (θ à gauche, φ à droite) à toutes les largeurs ; curseur α visible seulement en Nash, avec `profile.alpha` ; étiquettes `cursor.*` = `θ_{short}` où `short` est la lettre de carte de la langue (donc θ_J, θ_Q, θ_K en anglais) | Cohérence D-07 ; 6 curseurs lisibles et manipulables au doigt à 390 px |
| 01-10 (`Rules`, `GameTree`, `NetworkFigure`) | Valeurs anglaises de `tree.j1`, `tree.j2`, `table.j1`, `table.j2` : **P1 / P2** (français : J1 / J2) ; `viewBox` 360 de large pour l'arbre (orientation gauche-droite) et le réseau ; C1 en pointillé + `net.legend.hidden` ; `tree.pm`, `tree.fold.j1`, `tree.fold.j2`, `net.alt`, `tree.alt`, `net.table.caption` (nouvelles clés) ; navigation en lignes qui passent à la ligne, sous le bandeau | Éviter la collision J (Jack) / J1 en anglais ; lisibilité à 390 px ; texte alternatif des SVG |
| 01-11 (`PlayableHand`) | Même tapis `--felt` que `PokerTable` ; `hand-analyse` = bouton primaire (`--accent`), `hand-new` = secondaire ; `hand-result` en `role="status"` ; aucun nombre en dur dans les phrases (`hand.gain` + `<Frac signed>`) ; changement de face de la carte de J1 sans animation ; nouvelles clés `hand.profile.change`, `hand.reply`, `hand.choose`, `hand.you`, `hand.j1card`, `hand.j1card.hidden` | Contrat visuel unique des deux tapis ; WEB-07 (nombres du moteur seulement) |
| 01-12 (publication) | `index.html` : `<noscript>` bilingue ; remplacer le `favicon.svg` du template Vite par un SVG fait main (carte avec « K ») ; `lang="fr"` initial remplacé par l'effet de `locale.lang` (déjà prévu au plan 01-05) | Lien partageable : ne pas publier le logo par défaut de Vite ; message utile sans JavaScript |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-07 (gsd-ui-checker : 7/7, deux FLAG corrigés : point focal déclaré, rayon 24 px et cellules de 172 px au plus)
