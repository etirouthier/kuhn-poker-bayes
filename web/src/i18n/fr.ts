/**
 * Dictionnaire francais : source des cles (MessageKey). Les cles de en.ts doivent etre identiques
 * (`satisfies Record<MessageKey, string>`) et porter les memes parametres {nom}.
 * Textes du catalogue bilingue de 01-UI-SPEC.md ; U+00A0 devant « : » et « ? ».
 */
export const fr = {
  'app.title': 'Kuhn poker bayésien',

  'lang.toggle': 'English',
  'lang.toggle.aria': 'Passer l’interface en anglais',

  'display.group': 'Affichage des nombres',
  'display.fraction': 'Fraction',
  'display.decimal': 'Décimal',

  'card.V.short': 'V',
  'card.D.short': 'D',
  'card.R.short': 'R',
  'card.V.name': 'Valet',
  'card.D.name': 'Dame',
  'card.R.name': 'Roi',

  'action.mise': 'mise',
  'action.check': 'check',
  'action.suit': 'suit',
  'action.couche': 'couche',

  'frac.over': '{n} sur {d}',
  'frac.minus': 'moins {x}',
  'frac.plus': 'plus {x}',
  'frac.approx': 'environ {x}',
  'est.nodata': 'aucune donnée',

  'table.j1': 'J1',
  'table.j2': 'J2',
  'table.j1card.aria': 'Carte de J1, face cachée',

  'calc.title': 'Calculateur de J2',
  'calc.lead':
    'Choisissez la carte de J2, l’action observée de J1 et le profil de J1. Le calculateur donne la probabilité de chaque carte de J1, puis l’espérance de gain de chaque action de J2.',
  'calc.pick.card': 'Carte de J2',
  'calc.pick.action': 'Action observée de J1',
  'calc.situation': 'Situation : J2 a la carte {card}, J1 a joué « {action} ».',
  'calc.decision.mise': 'J1 a misé : J2 doit suivre ou se coucher.',
  'calc.decision.check': 'J1 a checké : J2 doit checker ou miser.',

  'bayes.caption': 'Probabilité de chaque carte de J1, sachant la carte de J2 et l’action observée',
  'bayes.card': 'Carte de J1',
  'bayes.prior': 'Prior',
  'bayes.likelihood': 'Vraisemblance',
  'bayes.product': 'Produit',
  'bayes.posterior': 'Posterior',
  'bayes.total': 'Total Z (normalisation)',
  'bayes.note': 'Posterior = produit ÷ Z.',
  'bayes.impossible.title': 'Observation impossible',
  'bayes.impossible':
    'Avec ce profil, J1 ne joue jamais « {action} » avec aucune des cartes qu’il peut tenir : la vraisemblance totale vaut 0, il n’y a donc pas de posterior à calculer. Choisissez une autre action observée ou un autre profil.',

  'ev.title': 'Espérance de gain de J2, action par action',
  'ev.if': 'Si J2 choisit « {action} »',
  'ev.posterior': 'Posterior',
  'ev.gain': 'Gain net de J2',
  'ev.value': 'Valeur pour cette carte',
  'ev.product': 'Posterior × valeur',
  'ev.total': 'Espérance de l’action',
  'ev.branch.suit': 'J1 suit',
  'ev.branch.couche': 'J1 se couche',
  'ev.branch.prob': 'probabilité',
  'ev.best': 'Meilleure action : « {action} »',
  'ev.margin': 'Avance sur « {other} » :',
  'ev.tie': 'J2 est indifférent : « {a} » et « {b} » ont la même espérance de gain :',
  'profile.title': 'Profil de J1',
  'profile.nash.name': 'Nash',
  'profile.bluffeur.name': 'Bluffeur',
  'profile.passif.name': 'Passif',
  'profile.trop_prudent.name': 'Trop prudent',
  'profile.collant.name': 'Collant',
  'profile.libre.name': 'Libre',
  'profile.nash.why': 'Équilibre de Nash : J1 bluffe juste assez pour ne pas être exploitable.',
  'profile.bluffeur.why': 'Bluffe souvent avec le Valet.',
  'profile.passif.why': 'Mise rarement, même avec le Roi.',
  'profile.trop_prudent.why': 'Se couche trop souvent avec la Dame.',
  'profile.collant.why': 'Suit trop souvent, même avec le Valet.',
  'profile.libre.why': 'Réglez vous-même les six paramètres.',
  'profile.alpha': 'α : paramètre de bluff de l’équilibre de Nash',
  'profile.hidden':
    'Avec le profil {profile}, la carte de J1 reste cachée dans cette part des mains (J2 joue Nash) :',
  'cursor.group': 'Les six paramètres de J1',
  'cursor.bet': 'θ_{short} : mise avec la carte {name}',
  'cursor.call': 'φ_{short} : suit avec la carte {name}',

  'nav.aria': 'Sections de la page',
  'nav.rules': 'Règles',
  'nav.network': 'Réseau',
  'nav.calculator': 'Calculateur',

  'rules.title': 'Les règles du Kuhn poker',
  'rules.cards': 'Trois cartes, de la plus faible à la plus forte : Valet (V) < Dame (D) < Roi (R).',
  'rules.ante': 'Chaque joueur reçoit une carte différente et pose 1 jeton (l’ante).',
  'rules.j1': 'J1 parle en premier : il checke ou il mise 1 jeton.',
  'rules.after.bet': 'Si J1 mise, J2 suit (il ajoute 1 jeton) ou se couche.',
  'rules.after.check':
    'Si J1 checke, J2 checke aussi (abattage) ou mise 1 jeton ; J1 doit alors suivre ou se coucher.',
  'rules.showdown':
    'À l’abattage, la carte la plus forte gagne le pot. Celui qui se couche perd ce qu’il a déjà mis.',
  'rules.hidden': 'La carte de J1 n’est vue qu’à l’abattage : si quelqu’un se couche, elle reste cachée.',
  'tree.title': 'Arbre de jeu',
  'tree.j1': 'J1',
  'tree.j2': 'J2',
  'tree.legend': 'Gain net de J2 sur la main, ante comprise, en jetons.',
  'tree.pm': '± : le signe dépend de qui a la carte la plus forte.',
  'tree.showdown': 'abattage',
  'tree.fold.j1': 'J1 se couche',
  'tree.fold.j2': 'J2 se couche',
  'tree.alt':
    'Arbre de jeu : J1 mise ou checke, J2 répond, avec le gain net de J2 à chacune des cinq feuilles.',

  'net.title': 'Le réseau bayésien',
  'net.lead': 'Chaque variable est une étape de la partie. Une flèche A → B signifie que B dépend de A.',
  'net.C1.step': 'Carte de J1',
  'net.C2.step': 'Carte de J2',
  'net.A1.step': 'Action de J1',
  'net.A2.step': 'Action de J2',
  'net.A3.step': 'Réponse de J1',
  'net.theta': 'θ_c = P(mise | C1 = c) : probabilité que J1 mise avec la carte c.',
  'net.phi':
    'φ_c = P(suit | C1 = c, J1 a checké puis J2 a misé) : probabilité que J1 suive avec la carte c.',
  'net.legend.hidden': 'Pointillés : la carte de J1, que J2 ne voit pas.',
  'net.table.caption': 'θ et φ du profil {profile}',
  'net.more': 'Voir ce calcul s’animer sur le réseau',
  'net.alt': 'Réseau bayésien à cinq variables, C1, C2, A1, A2, A3, et sept arcs.',

  'nav.hand': 'Main jouable',
  'player.j1.long': 'Joueur 1',
  'player.j2.long': 'Joueur 2',
  'hand.title': 'Une main contre J1',
  'hand.intro':
    'Vous jouez J2. J1 suit le profil choisi plus bas ; sa carte reste cachée jusqu’à l’abattage.',
  'hand.profile': 'Profil de J1 : {profile}',
  'hand.profile.change': 'Changer de profil',
  'hand.you': 'Votre carte (J2)',
  'hand.j1card': 'Carte de J1',
  'hand.j1card.hidden': 'Carte de J1, face cachée',
  'hand.a1': 'J1 a joué « {action} ».',
  'hand.choose': 'À vous : choisissez l’action de J2.',
  'hand.reply': 'J1 répond « {action} ».',
  'hand.result.j2fold': 'Vous vous couchez : J1 empoche le pot.',
  'hand.result.j1fold': 'J1 se couche : vous empochez le pot.',
  'hand.result.showdown': 'Abattage : la carte la plus forte gagne le pot.',
  'hand.gain': 'Votre gain net, ante comprise, en jetons :',
  'hand.hidden': 'La carte de J1 reste cachée : il n’y a pas eu d’abattage.',
  'hand.new': 'Nouvelle main',
  'hand.analyse': 'Analyser cette situation',

  // Module Inférence (02-UI-SPEC.md). Aucun nombre du jeu dans les textes ; U+00A0 devant « : ».
  'nav.inference': 'Inférence',
  'nav.estimation': 'Estimation',
  'inf.title': 'Inférence : comment le posterior se calcule',
  'inf.lead':
    'Le calculateur donne le posterior de la carte de J1. Ici, on regarde comment il se calcule, de trois façons exactes qui donnent la même fraction, puis on change de point de vue.',
  'inf.nav.aria': 'Parties du module Inférence',
  'inf.nav.elim': 'Élimination',
  'inf.nav.cliques': 'Cliques',
  'inf.nav.concord': 'Concordance',
  'inf.nav.joint': 'Loi jointe',
  'inf.nav.freq': 'Fréquences',
  'inf.nav.outside': 'Point de vue extérieur',
  'inf.recap.title': 'Situation reprise du calculateur',
  'inf.recap.text': 'J2 a la carte {card}, J1 a joué « {action} », profil de J1 : {profile}.',
  'inf.recap.query':
    'Question : quelle est la probabilité de chaque carte de J1, sachant ces deux observations ?',
  'inf.recap.change': 'Modifier dans le calculateur',

  'ctl.prev': 'Étape précédente',
  'ctl.next': 'Étape suivante',
  'ctl.reset': 'Réinitialiser l’animation',
  'ctl.step': 'Étape {k} sur {n}',
  'ctl.at.start': 'Début : il n’y a pas d’étape précédente.',
  'ctl.at.end': 'Fin : il n’y a pas d’étape suivante.',
  'ctl.group': 'Contrôles de l’animation',
  'ctl.play': 'Lancer l’animation',
  'ctl.pause': 'Pause',
  'ctl.replay': 'Rejouer',
  'ctl.speed': 'Vitesse',
  'ctl.speed.slow': 'Lente',
  'ctl.speed.normal': 'Normale',
  'ctl.speed.fast': 'Rapide',
  'ctl.scrub': 'Aller à l’étape',
  'ctl.step.text': 'Étape {k} sur {n} : {title}',
  'ctl.state.playing': 'Lecture en cours',
  'ctl.state.paused': 'En pause',
  'ctl.reset.done': 'Animation remise à zéro.',
  'ctl.reset.auto': 'La situation a changé : l’animation repart de la première étape.',
  'ctl.reduced':
    'Mouvement réduit : chaque étape s’affiche d’un coup, sans animation. Tous les contrôles restent disponibles.',

  've.title': 'Élimination de variables',
  've.intro':
    'On part des cinq CPD, vues comme des facteurs (des tables de nombres). On fixe l’évidence, puis on élimine une à une les variables ni observées ni demandées : {vars}. Il ne reste que C1, la carte cherchée.',

  // Ordre d’élimination (INF-05) et tailles des facteurs intermédiaires.
  've.order.title': 'Ordre d’élimination',
  've.order.group': 'Choix de l’ordre',
  've.order.topo': 'Topologique (parents d’abord)',
  've.order.inverse': 'Inverse (enfants d’abord)',
  've.order.libre': 'Libre',
  've.order.hint': 'L’ordre ne change pas le résultat, seulement la taille des facteurs intermédiaires.',
  've.order.current': 'Ordre actuel : {order}',
  've.order.up': 'Monter {v} dans l’ordre',
  've.order.down': 'Descendre {v} dans l’ordre',
  've.order.moved': '{v} est maintenant en position {rank}.',
  've.order.at.top': '{v} est déjà en tête de l’ordre.',
  've.order.at.bottom': '{v} est déjà en dernière position.',
  've.sizes.title': 'Taille des facteurs intermédiaires',
  've.sizes.def':
    'La taille d’un facteur est son nombre de cases : le produit des tailles des domaines de ses variables, cases impossibles comprises.',
  've.sizes.step': 'Élimination',
  've.sizes.product': 'Produit (avant la somme)',
  've.sizes.result': 'Après la somme',
  've.sizes.none': 'aucun',
  've.sizes.cells': '{size} cases',
  've.sizes.bar.note': 'La longueur d’une barre est proportionnelle au nombre de cases.',
  've.sizes.compare': 'Comparaison des ordres',
  've.sizes.max': 'Plus grand facteur',
  've.sizes.total': 'Total des cases des tables créées',
  've.sizes.best': 'plus économe',
  've.sizes.tie': 'tailles égales',
  've.sizes.current': 'ordre choisi',
  've.sizes.now': 'en cours',

  // Légendes des étapes de l’élimination de variables.
  've.s.start.t': 'Le réseau au départ',
  've.s.start.c':
    'Cinq facteurs, un par variable : chacun est la CPD de sa variable. Aucune variable n’est encore observée.',
  've.s.evidence.t': 'Fixer l’évidence',
  've.s.evidence.c':
    'On fixe C2 = {c2} et A1 = {a1}. Les facteurs qui mentionnent ces variables se restreignent : ils ont moins de cases et ne sont plus des CPD.',
  've.s.gather.t': 'Multiplier (éliminer {v})',
  've.s.gather.c':
    'Éliminer {v}, première partie : on multiplie les {count} facteurs qui contiennent {v}. Le produit {name} porte sur {scope}.',
  've.s.gather.one':
    'Éliminer {v}, première partie : un seul facteur contient {v}, le produit est ce facteur lui-même ({name}, sur {scope}).',
  've.s.sum.t': 'Sommer (éliminer {v})',
  've.s.sum.c':
    'Éliminer {v}, seconde partie : on somme sur les valeurs de {v}. Le facteur {name} porte sur {scope}, et {v} a disparu.',
  've.s.combine.t': 'Combiner les facteurs restants',
  've.s.combine.c':
    'Il ne reste que C1. On multiplie les facteurs restants : on obtient une masse par carte de J1, non normalisée.',
  've.s.normalise.t': 'Normaliser',
  've.s.normalise.c':
    'On divise chaque masse par leur total Z : c’est le posterior. Il est identique à celui de la table de Bayes du calculateur.',
  've.s.impossible.t': 'Normalisation refusée',
  've.s.impossible.c':
    'Le total Z vaut 0 : l’observation est impossible. On ne divise pas, et il n’y a pas de posterior.',

  // Arbre de cliques (INF-06) : textes de 02-UI-SPEC.md. Un message est une table brute, jamais une loi.
  'ct.title': 'Arbre de cliques',
  'ct.intro':
    'Autre méthode exacte : on regroupe les variables en deux cliques qui partagent un séparateur, et les cliques s’envoient des messages. Un message est une table qui résume ce qu’une clique sait de l’autre : ce n’est pas une loi de probabilité.',
  'ct.clique': 'Clique {k}',
  'ct.separator': 'Séparateur',
  'ct.figure.alt': 'Arbre de cliques animé, étape {k} sur {n} : {title}.',
  'ct.msg.aria': 'Message de la clique {from} vers la clique {to}, non normalisé',
  'ct.box.send': 'envoie',
  'ct.box.absorb': 'absorbe',
  'ct.box.calibrated': 'cohérente',
  'ct.size.note': 'Taille des tables : cliques {clique}, séparateur {sep}.',

  // Légendes des étapes de l’arbre de cliques.
  'ct.s.start.t': 'Les cliques au départ',
  'ct.s.start.c':
    'Chaque CPD est rangée dans une clique qui contient toutes ses variables. L’évidence fixe C2 = {c2} et A1 = {a1} : les cases incompatibles passent à 0, la taille des cliques ne change pas.',
  'ct.s.send.t': 'Message de la clique {from} vers la clique {to}',
  'ct.s.send.c':
    'La clique {from} envoie un message à la clique {to} : elle somme sur {drop}, qui n’est pas dans le séparateur. Ce message est non normalisé.',
  'ct.s.absorb.t': 'La clique {to} absorbe le message',
  'ct.s.absorb.c': 'La clique {to} multiplie sa table par le message reçu.',
  'ct.s.calibrated':
    'Les deux cliques sont maintenant cohérentes : sur le séparateur, elles donnent exactement la même table.',
  'ct.s.read.t': 'Lire C1',
  'ct.s.read.c':
    'Dans une clique, on somme toutes les variables sauf C1 : on obtient une masse par carte de J1, non normalisée.',
  'ct.s.normalise.t': 'Normaliser',
  'ct.s.normalise.c': 'On divise par le total Z : c’est le même posterior que par l’élimination.',
  'ct.s.impossible.c': 'Le total Z vaut 0 : l’observation est impossible, on ne divise pas.',

  'fig.legend.title': 'Légende de la figure',
  'fig.state.observed': 'observé',
  'fig.state.query': 'requête : la carte cherchée',
  'fig.state.active': 'en cours d’élimination',
  'fig.state.eliminated': 'éliminé',
  'fig.state.idle': 'pas encore traité',
  'fig.node.query': 'requête',
  'fig.node.active': 'en cours',
  'fig.arc.involved': 'Trait plein épais : les deux variables font partie du calcul de l’étape.',
  'fig.arc.flow': 'Tirets : les nombres circulent dans ce sens, la pointe indique l’arrivée.',
  'fig.node.aria': '{v} : {state}',
  've.figure.alt': 'Réseau bayésien animé, étape {k} sur {n} : {title}.',

  'fac.shelf.title': 'Facteurs à cette étape',
  'fac.shelf.none': 'Aucun facteur n’existe encore à cette étape.',
  'fac.kind.cpd': 'CPD',
  'fac.kind.raw': 'non normalisé',
  'fac.kind.dist': 'loi de probabilité (somme 1)',
  'fac.role.created': 'créé',
  'fac.role.used': 'utilisé',
  'fac.shelf.hint': 'Cliquez sur un facteur pour voir sa table.',
  'fac.chip.aria': '{name}, sur {scope}, {size} cases, {kind}',
  'fac.kind.cpd.note': 'Chaque tranche de cette table, à valeurs des parents fixées, somme à 1.',
  'fac.kind.raw.note':
    'Cette table n’est pas une loi de probabilité : ses cases ne somment pas à 1, ce sont des masses brutes.',
  'fac.kind.dist.note': 'Les cases somment à 1 : c’est une loi de probabilité.',
  'fac.bubble.title': 'Facteur {name}',
  'fac.bubble.scope': 'Variables : {scope}',
  'fac.bubble.size': 'Taille : {formula} = {size} cases',
  'fac.size.var': '{v} ({n})',
  'fac.bubble.value': 'Valeur',
  'fac.bubble.mass': 'Masse totale',
  'fac.bubble.total': 'Total des cases',
  'fac.bubble.zeros': '{count} cases à 0 masquées',
  'fac.bubble.showzeros': 'Afficher les cases à 0',
  'fac.bubble.hidezeros': 'Masquer les cases à 0',
  'fac.bubble.constant':
    'Toutes les cases ont la même valeur : ce facteur n’apporte aucune information sur la requête.',
  'fac.bubble.allzero':
    'Toutes les cases valent 0 : ce facteur annule tout le produit, donc l’observation est impossible (Z = 0).',
  'fac.bubble.close': 'Fermer',
  'fac.bubble.gone': 'Ce facteur n’existe plus à cette étape : sa table est fermée.',
  'fac.table.caption': 'Table du facteur {name}',
  'val.aucun': 'aucun',

  // Concordance des trois méthodes (INF-07). Aucun nombre du jeu : les tailles et les fractions viennent du moteur.
  'cc.title': 'Trois méthodes, une seule réponse',
  'cc.lead':
    'L’élimination de variables, l’arbre de cliques et l’énumération de la loi jointe sont trois chemins exacts vers le même posterior. La page les compare case par case, en fractions exactes.',
  'cc.method.ve': 'Élimination de variables',
  'cc.method.ct': 'Arbre de cliques',
  'cc.method.enum': 'Énumération',
  'cc.enum.desc':
    'Énumération : on écrit toute la loi jointe, on garde les cases compatibles avec l’évidence, on somme, puis on divise.',
  'cc.maxsize': 'Plus grande table : {size} cases',
  'cc.row.z': 'Z = P(C2 = {c2}, A1 = {a1})',
  'cc.row.card': 'P(C1 = {card} | évidence)',
  'cc.col.equal': 'Égales ?',
  'cc.equal.yes': 'identiques',
  'cc.equal.no': 'différentes',
  'cc.verdict.yes': 'Les trois méthodes donnent exactement la même fraction pour chaque ligne.',
  'cc.verdict.no':
    'Écart détecté : les méthodes ne concordent pas. C’est un bogue du simulateur, pas une propriété du jeu.',
  'cc.bayes.check': 'Posterior de {card} dans la table de Bayes du calculateur :',
  'cc.z.note':
    'Ici Z est la probabilité de l’évidence, P(C2, A1). Dans la table de Bayes du calculateur, le total est P(A1 | C2) : il diffère d’un facteur constant, ce qui ne change pas le posterior.',
  'cc.impossible.body':
    'Les trois méthodes trouvent Z = 0 : aucune ne divise, aucune ne propose de posterior. Choisissez une autre action observée ou un autre profil dans le calculateur.',

  'jt.title': 'Loi jointe des cartes (C1 × C2)',
  'jt.lead':
    'Chaque case est la probabilité que J1 ait la carte de la ligne et J2 celle de la colonne. L’évidence écarte des cases ; ce qui reste, renormalisé, est le posterior.',
  'jt.stage.group': 'Évidence prise en compte',
  'jt.stage.none': 'Aucune',
  'jt.stage.a1': 'Action de J1',
  'jt.stage.all': 'Action de J1 et carte de J2',
  'jt.caption.none': 'Loi jointe P(C1, C2), avant toute observation',
  'jt.caption.a1': 'P(C1, C2 | A1 = {a1}), après l’action de J1',
  'jt.caption.all': 'P(C1, C2 | A1 = {a1}, C2 = {c2}), après l’action de J1 et la carte de J2',
  'jt.row': 'J1 a',
  'jt.col': 'J2 a',
  'jt.col.mark': 'J2',
  'jt.total': 'Total',
  'jt.cell.same': 'impossible : les deux joueurs ne peuvent pas avoir la même carte',
  'jt.cell.same.short': 'même carte',
  'jt.cell.out': 'écartée par l’évidence',
  'jt.cell.out.short': 'écartée',
  'jt.link': 'Dans la colonne de J2, le total de chaque ligne est le posterior de la carte de J1 :',
  'fq.title': 'En fréquences naturelles : sur {n} donnes',
  'fq.lead':
    'Imaginez {n} donnes. On compte combien tombent dans chaque cas ; les proportions sont les probabilités.',
  'fq.c2': 'donnes où J2 reçoit {card}',
  'fq.c1': 'donnes où J1 reçoit {card}',
  'fq.a1': 'donnes où J1 joue « {action} »',
  'fq.approx.note':
    '≈ : effectif arrondi à l’entier. Cliquez sur un effectif arrondi pour voir sa fraction exacte.',
  'fq.count.show': 'Voir la valeur exacte : {label}',
  'fq.count.hide': 'Revenir à l’effectif arrondi : {label}',
  'fq.conclusion':
    'Parmi les donnes où J2 a {c2} et où J1 a joué « {a1} », la part où J1 a {card} est :',
  'fq.exact': 'Cette proportion est calculée de façon exacte, pas à partir des effectifs arrondis.',
  'fq.same': 'C’est exactement le posterior du calculateur.',
  'fq.impossible':
    'Aucune donne ne correspond à ces observations : il n’y a pas de proportion à calculer. Choisissez une autre action observée ou un autre profil dans le calculateur.',
  'out.title': 'Point de vue extérieur',
  'out.lead':
    'Un observateur voit les coups des deux joueurs, mais aucune carte. Il se demande si J2 va gagner. Il lui faut les deux stratégies : celle de J1 (le profil du calculateur) et celle de J2 (ci-dessous).',
  'out.note.c2':
    'La carte de J2 choisie dans le calculateur n’est pas utilisée ici : l’observateur ne la voit pas.',
  'out.moves.title': 'Coups observés',
  'out.a1': 'Action de J1 : « {action} » (reprise du calculateur)',
  'out.a2.group': 'Action observée de J2',
  'out.a3.group': 'Réponse observée de J1',
  'out.a3.none': 'pas encore jouée',
  'out.p2.title': 'Stratégie de J2',
  'out.p2.lead': 'Nash par défaut. Réglez chaque probabilité au douzième.',
  'out.p2.group': 'Les six probabilités de J2',
  'out.p2.call': 'J2 suit avec {name} (après une mise de J1)',
  'out.p2.bet': 'J2 mise avec {name} (après un check de J1)',
  'out.p2.nash': 'Remettre Nash',
  'out.p2.isnash': 'Stratégie de Nash',
  'out.result.title': 'Probabilité que J2 gagne',
  'out.result.given': 'sachant les coups observés',
  'out.table.caption':
    'Cas de cartes compatibles avec les coups observés ; la CPD de J2 est la colonne P(A2 | C2, A1)',
  'out.col.cards': 'Cartes (J1, J2)',
  'out.col.mass': 'Masse',
  'out.col.winner': 'Qui gagne ?',
  'out.col.p2cpd': 'CPD de J2',
  'out.win.j2': 'J2 gagne',
  'out.win.j1': 'J1 gagne',
  'out.sum.j2': 'Masse où J2 gagne',
  'out.sum.total': 'Masse totale Z',
  'out.sum.ratio': 'Probabilité que J2 gagne = masse où J2 gagne ÷ Z',
  'out.fold.note': 'J2 s’est couché : il ne peut plus gagner.',
  'out.impossible':
    'Avec ces deux stratégies, la séquence observée ne peut pas se produire : la masse totale vaut 0, il n’y a donc pas de probabilité à calculer. Changez un coup observé, une probabilité de J2 ou le profil de J1.',
  'out.reason.fold.j2': 'J2 se couche',

  'est.title': 'Estimation : apprendre J1 depuis un historique',
  'est.lead':
    'J1 joue toujours de la même façon, mais on ne connaît pas sa stratégie. On observe un historique de donnes. Quand une main se termine par une couche, la carte de J1 reste cachée. On estime alors sa CPD de deux façons : en comptant seulement les cartes révélées (le naïf), ou en pondérant les cartes cachées (l’EM).',
  'est.nonbayes':
    'Ce module n’est pas bayésien : l’EM cherche le maximum de vraisemblance, sans prior. Le prior arrive au module 3.',
  'est.nav.aria': 'Parties du module Estimation',
  'est.nav.compare': 'Comparaison',

  'est.cmp.title': 'Naïf, EM et vraie CPD',
  'est.cmp.lead':
    'Le naïf ne compte que les donnes où la carte de J1 a été montrée. L’EM utilise toutes les donnes et pèse les cartes cachées.',
  'est.kind.exact': 'exact (fraction)',
  'est.kind.float': 'estimation (≈, virgule flottante)',
  'est.kind.float.note':
    '≈ signifie « valeur approchée ». Les nombres en italique, sous le badge pointillé, sont calculés en virgule flottante : ce sont des estimations, pas des fractions exactes. Ils ne suivent pas la bascule fraction/décimal.',
  'est.cmp.caption': 'Vraie valeur, estimation naïve et estimation EM de chacun des six paramètres',
  'est.col.param': 'Paramètre',
  'est.col.true': 'Vraie valeur',
  'est.col.naive': 'Naïf',
  'est.col.em': 'EM',
  'est.col.nnaive': 'Mains informatives (naïf)',
  'est.col.wem': 'Poids total (EM)',
  'est.col.def':
    'Une main est informative pour un paramètre si sa carte de J1 est révélée et si J1 a eu à jouer ce coup. Le poids total de l’EM additionne les poids des cartes cachées.',
  'est.param.bet': 'J1 mise avec {card}',
  'est.param.call': 'J1 suit avec {card}',
  'est.nodata.long':
    'EM, « aucune donnée » : aucune main, même cachée, ne renseigne ce paramètre ; il ne peut pas être estimé avec cet historique.',
  'est.nodata.naive':
    'Naïf, « aucune donnée » : aucune carte de J1 n’a été révélée pour ce paramètre, donc le naïf ne peut pas l’estimer.',
  'est.nodata.naive.em': 'L’EM l’estime quand même, avec les mains où la carte de J1 reste cachée.',

  'est.em.error':
    'L’EM s’est arrêté : une donne devient impossible avec les paramètres de l’itération {k}. Choisissez un autre profil de J1 ou une autre graine.',
  'est.em.failed.cell': 'l’EM n’a pas abouti, aucune estimation',
  'est.em.bug': 'La log-vraisemblance a baissé : c’est un bogue du simulateur, pas une propriété de l’EM.',

  'est.nav.setup': 'Réglages',
  'est.nav.history': 'Historique',
  'est.nav.em': 'Courbe EM',
  'est.nav.estep': 'Étape E',
  'est.nav.reps': 'Répétitions',
  'est.busy': 'Calcul en cours…',

  'est.setup.title': 'Réglages de l’expérience',
  'est.j1.title': 'Stratégie de J1 : la vérité cachée',
  'est.j1.lead':
    'C’est la CPD que l’on cherche à retrouver. Trop prudent par défaut : c’est un J1 que l’on peut exploiter, et le biais du naïf y coûte cher. Réglez chaque probabilité au douzième.',
  'est.j1.group': 'Les six probabilités de J1',
  'est.j1.bet': 'J1 mise avec {name}',
  'est.j1.call': 'J1 suit avec {name} (après un check, puis une mise de J2)',
  'est.j1.nash.tag': 'rien à exploiter',
  'est.j2.title': 'Stratégie de J2 qui produit l’historique',
  'est.j2.lead': 'Nash par défaut. Un réglage extrême peut laisser un paramètre de J1 sans aucune donnée.',
  'est.n.title': 'Nombre de donnes de l’historique',
  'est.n.group': 'Choix du nombre de donnes',
  'est.n.option': '{n} donnes',
  'est.seed.label': 'Graine',
  'est.seed.hint': 'Même graine : même historique, mêmes répétitions, même match.',
  'est.seed.new': 'Nouveau tirage',
  'est.seed.invalid': 'La graine doit être un entier de 0 à {max}. La valeur précédente est conservée.',
  'est.seed.changed':
    'Nouvelle graine : {seed}. L’historique, les estimations et le match sont recalculés ; les répétitions déjà calculées sont périmées.',
  'est.status.history': 'Historique recalculé : {n} donnes.',
  'est.nodata.warn':
    'Aucune main informative pour {params} : ces paramètres s’afficheront « aucune donnée ».',

  'est.hist.title': 'Historique des donnes',
  'est.hist.lead':
    'Chaque ligne est une donne, vue du côté de J2. La carte de J1 n’est connue que si elle a été montrée.',
  'est.hist.summary': '{hidden} donnes sur {n} ont la carte de J1 cachée.',
  'est.hist.filter.group': 'Filtre de l’historique',
  'est.hist.filter.all': 'Toutes',
  'est.hist.filter.hidden': 'Carte cachée',
  'est.hist.filter.shown': 'Carte révélée',
  'est.hist.reveal': 'Voir la vraie carte cachée (l’estimateur ne la voit jamais)',
  'est.hist.caption': 'Historique : une ligne par donne, du point de vue de J2',
  'est.col.n': 'N°',
  'est.col.c2': 'Carte de J2',
  'est.col.moves': 'Coups',
  'est.col.c1': 'Carte de J1',
  'est.col.estep': 'Étape E',
  'est.c1.hidden': 'cachée',
  'est.c1.hidden.true': 'cachée (vraie carte : {card})',
  'est.hist.estep': 'Voir l’étape E de la donne {n}',
  'est.hist.selected': 'affichée',
  'est.hist.range': 'Donnes {from} à {to}',
  'est.hist.page': 'Page {k} sur {p}',
  'est.hist.prev': 'Page précédente',
  'est.hist.next': 'Page suivante',
  'est.hist.empty': 'Aucune donne ne correspond à ce filtre.',
  'est.moves.aria': 'Coups : {moves}',
  'est.hist.na': 'sans objet',

  'est.plot.title': 'Comparaison sur l’axe de 0 à 1',
  'est.plot.alt':
    'Graphique : pour chacun des six paramètres, vraie valeur, estimation naïve et estimation EM sur l’axe de 0 à 1. Les mêmes valeurs sont dans le tableau.',
  'est.mark.true': 'vraie valeur (losange plein)',
  'est.mark.naive': 'naïf (carré creux)',
  'est.mark.em': 'EM (disque plein)',

  'est.em.title': 'Courbe de log-vraisemblance de l’EM',
  'est.em.lead':
    'À chaque itération, l’EM pèse les cartes cachées (étape E), puis recalcule les six paramètres (étape M). La log-vraisemblance observée ne peut que monter.',
  'est.em.start': 'Valeur de départ de tous les paramètres :',
  'est.em.iter': 'Itération {k}',
  'est.em.ll': 'Log-vraisemblance',
  'est.em.gain': 'Gain depuis l’itération précédente',
  'est.em.stop.ok': 'Arrêt à l’itération {k} : le gain est passé sous {tol}.',
  'est.em.stop.max': 'Non convergé : arrêt après {k} itérations, le gain est encore au-dessus de {tol}.',
  'est.em.mark.stop': 'arrêt',
  'est.em.mark.max': 'non convergé',
  'est.em.mark.cur': 'itération affichée',
  'est.em.chart.alt':
    'Courbe : log-vraisemblance observée selon l’itération, de {from} à {to}. Les mêmes valeurs sont dans le tableau.',
  'est.em.params': 'Paramètres à l’itération {k}',
  'est.em.table.show': 'Afficher le tableau des itérations',
  'est.em.table.hide': 'Masquer le tableau des itérations',
  'est.em.table.caption': 'Log-vraisemblance et gain à chaque itération',

  'est.e.title': 'Étape E : une main cachée en deux complétions',
  'est.e.lead':
    'La carte de J1 est cachée : ce peut être l’une des deux autres cartes que celle de J2. L’étape E ne choisit pas : elle découpe la donne en deux complétions et donne à chacune un poids, la probabilité de cette carte sachant les coups observés et les paramètres de l’itération affichée.',
  'est.e.none.title': 'Rien à découper',
  'est.e.none.body':
    'Aucune donne de cet historique n’a de carte cachée. Choisissez un autre profil ou une autre stratégie de J2, ou changez la graine.',
  'est.e.group': 'Choix de la donne cachée',
  'est.e.which': 'Donne cachée {i} sur {m} (donne n° {n})',
  'est.e.prev': 'Donne cachée précédente',
  'est.e.next': 'Donne cachée suivante',
  'est.e.moves': 'J2 a la carte {c2}. Coups : {moves}.',
  'est.e.iter': 'Poids calculés avec les paramètres de l’itération {k}.',
  'est.e.caption': 'Complétions de la donne {n} et leur poids',
  'est.e.col.completion': 'Complétion',
  'est.e.col.like': 'Vraisemblance des coups de J1',
  'est.e.col.weight': 'Poids',
  'est.e.col.adds': 'Ajoute ce poids à',
  'est.e.completion': 'J1 avait {card}',
  'est.e.adds.item': '{param} : {outcome}',
  'est.e.total': 'Somme des poids',
  'est.e.total.note':
    'Les poids sont des nombres en virgule flottante : leur somme vaut un, à l’arrondi de l’ordinateur près.',
  'est.e.revealed': 'Carte révélée : il n’y a qu’une complétion, de poids plein.',
  'est.e.impossible':
    'Aucune carte ne produit ces coups avec les paramètres de cette itération : il n’y a pas de pondération. Choisissez une autre itération ou une autre donne.',

  'est.rep.title': 'Répéter l’expérience',
  'est.rep.lead':
    'On refait l’expérience avec des historiques tirés au hasard, à trois tailles différentes. Chaque point est l’estimation d’une répétition.',
  'est.rep.n.group': 'Nombre de répétitions',
  'est.rep.n.option': '{n} répétitions',
  'est.rep.param.group': 'Paramètre affiché',
  'est.rep.sizes': 'Tailles d’historique : {sizes} donnes.',
  'est.rep.run': 'Répéter l’expérience',
  'est.rep.cancel': 'Arrêter le calcul',
  'est.rep.progress': 'Répétition {k} sur {n}',
  'est.rep.done': '{n} répétitions terminées.',
  'est.rep.error': 'Le calcul s’est arrêté sur une erreur : {k} répétitions sur {n} sont affichées.',
  'est.rep.cancelled': 'Interrompu : {k} répétitions sur {n} sont affichées.',
  'est.rep.stale': 'Périmé : les réglages ont changé depuis ce calcul. Relancez pour mettre à jour.',
  'est.rep.empty.title': 'Pas encore de répétitions',
  'est.rep.empty.body':
    'Choisissez le nombre de répétitions, puis lancez l’expérience. Le calcul se fait dans votre navigateur et peut prendre quelques secondes.',
  'est.rep.chart.alt':
    'Nuage de points : pour le paramètre {param} et pour chaque taille d’historique, l’estimation naïve et l’estimation EM de chaque répétition, avec la vraie valeur, la moyenne et l’écart-type. Les mêmes statistiques sont dans le tableau.',
  'est.rep.size': '{n} donnes',
  'est.rep.mark.true': 'vrai',
  'est.rep.mark.mean': 'moyenne (triangle)',
  'est.rep.mark.sd': '± un écart-type (barre)',
  'est.rep.sd.clamped':
    'Une barre sans butée à un bout est coupée à la borne 0 ou 1 : l’écart-type va au-delà, la barre n’est plus symétrique.',
  'est.rep.table.caption': 'Statistiques des répétitions pour le paramètre {param}',
  'est.rep.col.size': 'Taille',
  'est.rep.col.method': 'Méthode',
  'est.rep.col.count': 'Répétitions avec donnée',
  'est.rep.col.mean': 'Moyenne',
  'est.rep.col.sd': 'Écart-type',
  'est.rep.col.bias': 'Biais (moyenne − vrai)',
  'est.rep.col.ci': 'IC à 95 % du biais',
  'est.rep.ci.note':
    'Intervalle de confiance à 95 % par l’approximation normale sur la moyenne des répétitions.',
  'est.rep.nodata': '{k} répétitions sans donnée pour ce paramètre : elles ne sont pas dessinées.',
  'est.rep.reading':
    'Lecture : du plus petit au plus grand historique, l’écart-type du naïf passe de {nsd1} à {nsd3} et sa moyenne de {nm1} à {nm3} ; pour l’EM, l’écart-type passe de {esd1} à {esd3} et la moyenne de {em1} à {em3}. La vraie valeur est {true}.',
  'est.rep.hint':
    'Si un nuage se resserre autour d’une valeur différente du trait « vrai », l’estimateur est biaisé : avoir plus de données ne le corrige pas.',
  'est.rep.notconverged':
    'Pour {size} donnes, {k} répétitions sur {n} ont atteint {max} itérations avant le critère d’arrêt : avec des cartes cachées, l’EM converge lentement.',
  'est.rep.emfailed':
    'Pour {n} donnes, l’EM n’a pas abouti dans {k} répétitions : elles n’ont aucune estimation EM, ce qui n’est pas un manque de données.',
  'est.rep.naive.phi':
    'Pour φ, le naïf vaut 1 ou « aucune donnée » par construction : une carte n’est révélée après un check suivi d’une mise que si J1 suit.',

  'nav.match': 'Match',
  'mt.title': 'Meilleure réponse et match',
  'mt.lead':
    'J2 prépare sa réponse à partir de l’estimation de J1, puis la joue sur des donnes neuves contre la vraie CPD de J1. On compare quatre J2 : préparé avec l’EM, préparé avec le naïf, Nash, et l’oracle, qui connaît la vraie CPD.',
  'mt.nav.aria': 'Parties du module Match',
  'mt.nav.br': 'Meilleure réponse',
  'mt.nav.play': 'Match',
  'mt.nav.curve': 'Courbe',
  'mt.nav.deals': 'Donnes',
  'mt.recap': 'Graine {seed}. Historique de {n} donnes.',
  'mt.recap.change': 'Modifier dans Estimation',
  'mt.br.title': 'Meilleure réponse de J2',
  'mt.br.lead':
    'Pour chaque situation (carte de J2 et coup de J1), J2 joue l’action d’espérance la plus haute si la CPD de J1 était celle qu’on a estimée. Une égalité exacte s’affiche « indifférent » : J2 tire alors au hasard entre les actions égales.',
  'mt.br.caption': 'Action de J2 dans chacune des six situations, pour les quatre J2',
  'mt.br.col.c2': 'Carte de J2',
  'mt.br.col.a1': 'J1 a joué',
  'mt.br.col.em': 'Préparé EM',
  'mt.br.col.naive': 'Préparé naïf',
  'mt.br.col.nash': 'Nash',
  'mt.br.col.oracle': 'Oracle',
  'mt.br.tie': 'indifférent',
  'mt.br.tie.draw': 'tirage au hasard entre {actions}',
  'mt.br.margin': 'marge',
  'mt.br.near': 'marge sous la précision d’affichage',
  'mt.br.start': 'valeur de départ, non estimée',
  'mt.br.start.note':
    '† Cette décision dépend d’un paramètre sans donnée : on a pris la valeur de départ de l’EM, qui n’est pas une estimation.',
  'mt.br.margin.note':
    'Les marges des colonnes préparées sont des nombres flottants ; celles de l’oracle sont des fractions exactes. La colonne Nash donne la probabilité de l’action, en fraction exacte.',
  'mt.br.fallback': 'situation impossible sous l’estimation, J2 joue Nash',
  'mt.br.fallback.note':
    '‡ : cette situation a une vraisemblance nulle sous l’estimation, mais la vraie CPD de J1 peut l’atteindre ; J2 y joue sa stratégie de Nash. Les espérances restent exactes.',
  'mt.br.unreachable': 'situation que ce J1 n’atteint jamais, J2 y joue Nash',
  'mt.br.unreachable.note':
    '‡ quand la vraie CPD de J1 n’atteint jamais la situation : J2 y joue sa stratégie de Nash, sans effet sur l’espérance, qui reste exacte.',
  'mt.br.mixed': 'stratégie mixte',
  'mt.br.pure': 'action pure',
  'mt.br.nash.cell': '{action} avec probabilité',

  'mt.play.title': 'Le match',
  'mt.play.lead':
    'Les donnes sont tirées de la graine et sont les mêmes pour les quatre J2 : mêmes cartes, mêmes tirages de J1. Les écarts viennent donc des seules décisions de J2.',
  'mt.size.group': 'Taille du match',
  'mt.size.option': '{n} donnes',
  'mt.focal.title': 'Ce que rapporte l’estimation EM, face à Nash',
  'mt.focal.desc':
    'Espérance exacte du J2 préparé avec l’EM moins celle de Nash, par donne : gain net de J2.',
  'mt.focal.neg': 'Négatif : cette préparation fait moins bien que Nash contre ce J1.',
  'mt.nothing': 'Rien à exploiter : contre ce J1, le meilleur J2 (l’oracle) ne gagne pas plus que Nash.',
  'mt.table.caption': 'Les quatre J2 : espérance exacte, moyenne observée et écart à Nash',
  'mt.col.strategy': 'Stratégie de J2',
  'mt.col.exact': 'Espérance exacte par donne',
  'mt.col.mean': 'Moyenne observée',
  'mt.col.ci': 'IC à 95 %',
  'mt.col.gap': 'Écart à Nash observé',
  'mt.col.gapci': 'IC à 95 % de l’écart (apparié)',
  'mt.s.em': 'Préparé EM',
  'mt.s.naive': 'Préparé naïf',
  'mt.s.nash': 'Nash',
  'mt.s.oracle': 'Oracle',
  'mt.s.oracle.desc': 'meilleure réponse à la vraie CPD',
  'mt.s.nash.ref': 'référence',
  'mt.exact.note':
    'L’espérance exacte est le gain moyen par donne de cette stratégie de J2 contre la vraie CPD de J1, sur toutes les donnes possibles. La moyenne observée n’est qu’un tirage : elle change avec la graine.',
  'mt.ci.note':
    'IC à 95 % par l’approximation normale sur la moyenne des gains par donne. L’écart à Nash est apparié : on soustrait donne par donne, ce qui retire le bruit commun et resserre l’intervalle.',
  'mt.ci.degenerate': 'intervalle non estimable : toutes les donnes donnent la même valeur',
  'mt.curve.title': 'Gain cumulé de J2 au fil des donnes',
  'mt.curve.alt':
    'Courbes : gain cumulé de chaque stratégie de J2 sur {n} donnes. Les valeurs à la donne choisie sont dans le tableau.',
  'mt.curve.scrub': 'Aller à la donne',
  'mt.curve.at': 'Donne {k} sur {n}',
  'mt.curve.cursor': 'donne choisie',
  'mt.curve.table.caption': 'Gain cumulé de chaque J2 à la donne choisie',
  'mt.style.oracle': 'trait plein épais, losanges',
  'mt.style.em': 'trait plein, disques',
  'mt.style.naive': 'pointillés, carrés',
  'mt.style.nash': 'tirets, triangles',
  'mt.deals.title': 'Parcourir les donnes',
  'mt.deals.lead': 'Ouvrez une donne pour voir ce que chaque J2 y a fait.',
  'mt.deals.caption': 'Donnes du match : cartes, coup de J1 et gain net de chaque J2',
  'mt.deals.open.label': 'Ouvrir la donne',
  'mt.deals.open': 'Ouvrir la donne {n}',
  'mt.deal.title': 'Donne n° {n}',
  'mt.deal.cards': 'J1 avait {c1}, J2 avait {c2}.',
  'mt.deal.same': 'Les quatre J2 ont joué pareil dans cette donne.',
  'mt.deal.differ': 'Les J2 n’ont pas tous joué pareil dans cette donne.',
  'mt.deal.line': '{strategy} : {moves}',
  'mt.deal.gain': 'gain net de J2',
  'mt.deal.draw': 'tirage au hasard entre deux actions égales',
  'mt.status.match': 'Match recalculé : {n} donnes.',

  // Module 3 (04-UI-SPEC, catalogue bilingue de la phase 4) : toutes les clés `live.*` et les deux liens de navigation.
  // Navigation et sections
  'nav.live': 'Apprentissage',
  'nav.liveplay': 'Jouer J2',
  'live.title': 'Apprentissage en ligne : un J1 caché',
  'live.lead':
    'Un J1 a été tiré au hasard et vous ne le voyez pas. Avant la première main, vous choisissez ce que vous croyez de lui : c’est le prior. Main après main, le posterior corrige cette croyance. D’abord J2 suit une stratégie fixe et vous regardez ; ensuite c’est vous qui jouez J2.',
  'live.nav.aria': 'Parties du module Apprentissage en ligne',
  'live.nav.setup': 'Réglages',
  'live.nav.obs': 'Observation',
  'live.nav.hand': 'Main en cours',
  'live.nav.post': 'Posterior',
  'live.nav.gain': 'Gain',
  'live.busy': 'Calcul du posterior jusqu’à la main {k}…',

  // Réglages : J1 caché, prior, graine
  'live.setup.title': 'Le J1 caché et votre prior',
  'live.truth.lead':
    'Chacune des six probabilités de J1 est tirée au hasard dans une loi Bêta, indépendamment des autres. Ces lois favorisent un J1 qui ressemble à un joueur : peu de mises avec le Valet, souvent avec le Roi, un suivi surtout avec le Roi. Vous ne voyez pas ce tirage tant que vous ne le demandez pas.',
  'live.prior.group': 'Choix du prior',
  'live.prior.spec': 'Loi de génération',
  'live.prior.spec.why': 'Le prior bien spécifié : c’est la loi qui a tiré J1. Ses intervalles sont calibrés.',
  'live.prior.flat': 'Uniforme',
  'live.prior.flat.why':
    '« Je ne sais rien » : la même Bêta({a}, {b}) pour chaque paramètre, plus large que la loi de génération.',
  'live.prior.wrong': 'Trop confiant et décalé',
  'live.prior.wrong.why':
    'Un J1 qui ne mise et ne suit qu’avec le Roi, avec beaucoup de certitude. Ce n’est pas la loi qui a tiré J1 : le posterior part loin de la vraie valeur, et vous mesurez combien de mains il faut pour le corriger, s’il y arrive.',
  'live.prior.table.caption': 'Lois a priori des six paramètres pour le prior choisi',
  'live.col.prior': 'Loi a priori',
  'live.col.priormean': 'Moyenne a priori',
  'live.col.strength': 'Force (a + b)',
  'live.beta': 'Bêta({a}, {b})',
  'live.prior.note':
    'Chaque loi a priori est une Bêta : a et b se lisent comme des mains imaginaires, a où J1 fait ce coup, b où il ne le fait pas. Après chaque main, le posterior reste un mélange de Bêta. Les moyennes a priori sont des fractions exactes ; elles ne suivent pas les nombres du posterior (voir plus bas).',
  'live.seed.hint': 'Même graine : même J1, mêmes mains observées, mêmes donnes.',
  'live.seed.new': 'Nouveau J1',
  'live.seed.changed':
    'Nouvelle graine : {seed}. J1 est tiré de nouveau et reste caché ; l’observation repart de la main 0.',
  'live.prior.changed': 'Prior choisi : {prior}. J1 et les mains sont les mêmes ; le posterior repart de la main 0.',
  'live.locked':
    'Le J1, la graine et le prior sont verrouillés pendant la partie : recommencez la partie pour les changer.',

  // Révélation de J1
  'live.reveal.run': 'Révéler J1',
  'live.reveal.done': 'J1 est révélé : sa vraie CPD est marquée sur chaque graphique. Vous pouvez continuer.',
  'live.reveal.title': 'La vraie CPD de J1 et le posterior',
  'live.reveal.at': 'Posterior après {n} mains.',
  'live.reveal.in': '{param} : la vraie valeur, {true}, est dans l’intervalle à {level} {interval}.',
  'live.reveal.out': '{param} : la vraie valeur, {true}, est hors de l’intervalle à {level} {interval}.',
  'live.reveal.since': 'Elle reste dans l’intervalle à chaque main depuis la main {k}.',
  'live.reveal.count': '{k} des {n} paramètres ont leur vraie valeur dans l’intervalle à {level}.',
  'live.reveal.expect.spec':
    'Avec le prior bien spécifié, un intervalle à {level} manque la vraie valeur {miss} fois sur 100 en moyenne sur les J1 tirés de la loi de génération, pas pour chaque J1 : une vraie valeur très proche de 0 ou de 1 sort plus souvent de son intervalle. En manquer un de temps en temps n’est pas un bogue.',
  'live.reveal.expect.other':
    'Ce prior n’est pas celui qui a tiré J1 : un intervalle à {level} peut manquer la vraie valeur plus souvent que {miss} fois sur 100.',
  'live.reveal.edge':
    'Un intervalle qui laisse de côté 0 ou 1 n’est pas un bogue : une loi Bêta ne met aucune masse en 0 ni en 1, même quand la vraie valeur en est très proche.',
  'live.truth.kind': 'valeur tirée (≈, arrondie à l’affichage)',
  'live.truth.kind.note':
    'La vraie valeur est le nombre qui a servi à jouer J1 ; seul son affichage est arrondi. Ce n’est pas une estimation.',
  'live.col.truth': 'Vraie valeur',
  'live.col.inside': 'Dans l’intervalle',
  'live.inside.yes': 'oui',
  'live.inside.no': 'non',

  // Étape 1 : observation
  'live.obs.title': 'Étape 1 : observer sans jouer',
  'live.obs.lead':
    'J2 suit la stratégie de Nash et ne change rien. À chaque main, vous voyez ce que J2 voit : les coups, et la carte de J1 seulement si elle est montrée. Le posterior des six paramètres se met à jour main après main.',
  'live.obs.max': 'L’observation s’arrête à {max} mains.',
  'live.obs.pos': 'Main {k} sur {n}',
  'live.obs.pos.zero': 'Main 0 : le prior seul, aucune main observée.',
  'live.obs.empty.title': 'Aucune main observée',
  'live.obs.empty.body':
    'Vous voyez seulement le prior. Lancez la lecture ou passez à la main suivante : le posterior se met à jour à chaque main.',
  'live.obs.jump': '+{n} mains',
  'live.obs.jump.aria': 'Avancer de {n} mains',
  'live.obs.stopped': 'Calcul arrêté : le posterior est affiché à la main {k}.',
  'live.obs.end': 'Fin de l’observation : {max} mains.',
  'live.obs.locked': 'L’observation est figée pendant la partie : elle fournit le posterior de départ.',
  'live.hand.title': 'Main {k}',
  'live.hand.moves': 'J2 a la carte {c2}. Coups : {moves}.',
  'live.hand.c1.shown': 'Carte de J1 montrée : {card}.',
  'live.hand.c1.hidden': 'Carte cachée : la mise à jour mélange les cartes possibles.',

  // Méthode de calcul et précision
  'live.method.group': 'Méthode de calcul du posterior',
  'live.method.exact': 'exact',
  'live.method.gibbs': 'approché (Gibbs)',
  'live.method.sampled': 'par tirages',
  'live.method.exact.long':
    'Exact : le posterior est calculé sans aucun tirage au hasard (un mélange de produits de lois Bêta). Les nombres affichés sont arrondis et restent en virgule flottante (≈).',
  'live.method.gibbs.long':
    'Approché (Gibbs) : le posterior est estimé par des tirages au hasard. Ces nombres changent un peu avec la graine de Gibbs et ne sont jamais exacts.',
  'live.method.sampled.long':
    'Par tirages : le posterior est exact, mais ce nombre est estimé en tirant des CPD dans ce posterior. Il change un peu avec la graine.',
  'live.method.exact.line': 'Posterior exact à la main {k} : un mélange de {m} composantes (limite : {budget}).',
  'live.method.gibbs.line':
    'Posterior approché par Gibbs à la main {k} : {chains} chaînes de {iters} tirages, dont {burn} d’échauffement.',
  'live.method.diag': 'Diagnostic ({name}) : {value}, maximum sur les six paramètres ; seuil {thr}.',
  'live.method.diag.high': 'Les chaînes ne s’accordent pas encore : lisez ces bornes avec prudence.',
  'live.switch.line':
    'Le calcul est exact jusqu’à la main {last}. À partir de la main {first}, le mélange dépasse {budget} composantes : le posterior est alors approché par Gibbs. Avant cette main, il redevient exact si vous revenez en arrière.',
  'live.switch.none': 'Le calcul est resté exact jusqu’à la main {k}.',
  'live.switch.announce':
    'À la main {k}, le calcul exact devient trop long : à partir d’ici, le posterior est approché par Gibbs.',
  'live.switch.mark': 'bascule',
  'live.kind.note':
    'Les nombres du posterior sont en virgule flottante : « ≈ » et l’italique les distinguent des fractions exactes (les moyennes a priori). Le badge « exact » ou « approché (Gibbs) » dit comment le posterior a été calculé, pas si le nombre est une fraction.',

  // Posterior : cartes, graphiques, table
  'live.board.title': 'Le posterior des six paramètres',
  'live.density.title': 'Densité à la main {k}',
  'live.density.alt':
    'Graphique : densité a priori (pointillés) et a posteriori du paramètre {param} sur l’axe de 0 à 1, à la main {k}, avec la moyenne et l’intervalle à {level}. La moyenne et l’intervalle sont dans le tableau.',
  'live.band.title': 'Moyenne et intervalle au fil des mains',
  'live.band.alt':
    'Graphique : moyenne et intervalle à {level} du paramètre {param} selon le nombre de mains, de 0 à {max}. Les mêmes nombres sont dans le tableau des mains.',
  'live.band.table.show': 'Afficher le tableau des mains',
  'live.band.table.hide': 'Masquer le tableau des mains',
  'live.band.table.caption': 'Moyenne et intervalle de {param} à chaque main',
  'live.col.hand': 'Main',
  'live.col.method': 'Méthode',
  'live.col.mean': 'Moyenne',
  'live.col.lo': 'Borne basse',
  'live.col.hi': 'Borne haute',
  'live.col.width': 'Largeur',
  'live.table.caption': 'Prior, posterior et apprentissage des six paramètres à la main {k}',
  'live.col.postmean': 'Moyenne a posteriori',
  'live.col.interval': 'Intervalle à {level}',
  'live.col.learn': 'Apprentissage',
  'live.col.diag': 'Diagnostic ({name})',
  'live.legend.prior': 'prior (pointillés)',
  'live.legend.post.exact': 'posterior exact (courbe pleine)',
  'live.legend.post.gibbs': 'posterior approché (histogramme en escalier)',
  'live.legend.mean': 'moyenne (disque)',
  'live.legend.interval': 'intervalle à {level} (barre à capuchons)',
  'live.legend.truth': 'vraie valeur (losange)',
  'live.legend.band.exact': 'bande exacte (aplat)',
  'live.legend.band.gibbs': 'bande approchée (hachures)',
  'live.legend.now': 'main affichée',

  // Apprentissage de chaque paramètre
  'live.learn.always': 'alimenté à chaque main',
  'live.learn.fed': 'alimenté',
  'live.learn.pending': 'pas encore d’occasion',
  'live.learn.unfed': 'non appris avec votre stratégie',
  'live.learn.unfed.long':
    '{param} n’apprend plus avec votre stratégie : J1 a checké {k} fois quand vous aviez une autre carte que {name}, et vous n’avez jamais misé après ce check.',
  'live.learn.rule':
    'Un paramètre φ ne s’apprend que dans une main où J1 a checké puis où J2 a misé : c’est le seul cas où J1 décide de suivre ou non. Un paramètre θ s’apprend à chaque main, puisque J1 joue toujours en premier.',
  'live.learn.scope.obs': 'Lu sur les mains de l’étape 1, où J2 suit Nash.',
  'live.learn.scope.play':
    'Lu sur vos mains de l’étape 2 seulement. Le posterior garde ce que l’étape 1 a appris : un paramètre non appris n’est pas remis à zéro.',
  'live.learn.counts': '{shown} cartes montrées, {hidden} cachées',

  // Étape 2 : partie humaine
  'live.play.title': 'Étape 2 : jouez J2 contre le même J1',
  'live.play.lead':
    'Vous jouez J2, main après main, contre le J1 caché de l’étape 1. Pour chaque action, vous voyez sa valeur selon le posterior : une moyenne et un intervalle. Aucune action n’est mise en avant.',
  'live.play.from':
    'Vous partez du posterior après {n} mains observées à l’étape 1 ; il continue de se mettre à jour avec vos mains.',
  'live.play.from.none':
    'Vous partez du prior seul : aucune main n’a été observée à l’étape 1. Le posterior se met à jour avec vos mains.',
  'live.play.count': 'Main {k} de la partie. Posterior après {n} mains au total.',
  'live.play.next': 'Main suivante',
  'live.ev.title': 'Valeur de chaque action selon le posterior',
  'live.ev.def':
    'La valeur d’une action est le gain net moyen de J2 qu’elle donnerait si J1 jouait une CPD donnée. Ici la CPD est tirée du posterior d’avant cette main : la moyenne et l’intervalle à {level} portent sur cette valeur. Elle ne dit pas quelle action choisir.',
  'live.ev.after': 'Valeurs calculées avec le posterior après {n} mains.',
  'live.ev.mean': 'Valeur moyenne',
  'live.ev.interval': 'Intervalle à {level}',
  'live.ev.const': 'valeur fixe : elle ne dépend pas de la stratégie de J1',
  'live.ev.caption': 'Valeur moyenne et intervalle de chaque action à la main {k}',
  'live.ev.chart.alt':
    'Graphique : pour chaque action, valeur moyenne et intervalle à {level} sur l’axe des gains nets de {min} à {max}. Les mêmes nombres sont dans le tableau.',
  'live.ev.play': 'Jouer « {action} »',
  'live.restart': 'Recommencer la partie',
  'live.restart.warn': 'Vos décisions ne peuvent pas être rejouées depuis la graine : elles seront perdues.',
  'live.restart.confirm': 'Abandonner {k} mains jouées et recommencer',
  'live.restart.cancel': 'Garder la partie',
  'live.restart.done': 'Partie recommencée : J1, le prior et l’observation de l’étape 1 sont conservés.',
  'live.gain.title': 'Votre gain cumulé et celui de Nash',
  'live.gain.lead':
    'Nash joue les mêmes donnes, avec les mêmes tirages de J1 : l’écart ne vient que de vos décisions. Les gains sont des nombres entiers.',
  'live.gain.you': 'Vous',
  'live.gain.gap': 'Écart : vous moins Nash',
  'live.gain.empty.title': 'Pas encore de main jouée',
  'live.gain.empty.body': 'Jouez une main : la courbe de gain apparaît ici.',
  'live.gain.curve.alt':
    'Courbes : gain cumulé de vous et de Nash sur {n} mains. Les valeurs à la main choisie sont dans le tableau.',
  'live.gain.table.caption': 'Gain cumulé de vous et de Nash à la main choisie',
  'live.gain.nash.hidden':
    'La courbe de Nash, son gain cumulé et l’écart avec vous apparaissent après « Révéler J1 » : avant, ils laisseraient deviner la carte cachée de J1.',
  'live.gain.curve.alt.you':
    'Courbe : gain cumulé de vous sur {n} mains. Les valeurs à la main choisie sont dans le tableau.',
  'live.gain.table.caption.you': 'Gain cumulé de vous à la main choisie',
  'live.style.you': 'trait plein épais, disques',

  // États, erreurs, annonces
  'live.err.impossible':
    'Ces coups ont une probabilité nulle avec ce prior : aucun J1 compatible. Choisissez un autre prior ou une autre graine.',
  'live.err.compute':
    'Le calcul du posterior s’est arrêté sur une erreur : l’affichage reste à la main {k}. Essayez de nouveau ou tirez un nouveau J1.',
  'live.status.hand': 'Main {k} : J1 a joué « {action} ». À vous.',
  'live.status.result': 'Main {k} terminée : votre gain net est {gain}.',

  // Phase 5 : section Agents (navigation, cinq agents, état vide)
  'nav.agents': 'Agents',
  'agents.title': 'Cinq agents face au même J1',
  'agents.lead': 'Cinq agents jouent J2 sur les mêmes donnes que vous, contre le même J1 caché. Ils partent du même posterior que vous, puis chacun apprend de ce qu’il voit. Ce sont des descriptions de règles : aucun agent ne vous dit quoi jouer.',
  'agents.after': 'Les agents jouent la main {k} quand vous avez joué la vôtre : leur choix ne vous guide jamais avant votre décision.',
  'agents.nav.aria': 'Parties de la section Agents',
  'agents.nav.why': 'Pourquoi cette action',
  'agents.nav.gain': 'Gain et regret',
  'agents.nav.avg': 'Moyenne sur de nombreux J1',
  'agents.empty.title': 'Les agents attendent votre première main',
  'agents.empty.body': 'Jouez une main à l’étape 2 : les cinq agents jouent la même donne que vous. Leurs choix s’affichent ici après « Révéler J1 ».',
  'agents.reveal.hint': '« Révéler J1 » affiche les choix, les valeurs, les gains et les regrets des cinq agents sur votre partie, ainsi que votre propre regret. Le jeu continue ensuite normalement.',
  'agents.a.plugin.name': 'Glouton plug-in',
  'agents.a.plugin.short': 'Plug-in',
  'agents.a.plugin.rule': 'Remplace J1 par sa CPD moyenne a posteriori, comme si elle était certaine (« équivalence de certitude »), puis joue l’action de plus grande valeur.',
  'agents.a.bayes.name': 'Glouton bayésien (prédictif)',
  'agents.a.bayes.short': 'Bayésien',
  'agents.a.bayes.rule': 'Pèse d’abord chaque carte possible de J1 par sa probabilité sachant l’action de J1, sous tout son posterior (espérance prédictive), puis joue l’action de plus grand gain attendu.',
  'agents.a.eps.name': 'ε-glouton',
  'agents.a.eps.short': 'ε-glouton',
  'agents.a.eps.rule': 'Avec la probabilité ε, joue une action au hasard ; sinon joue l’action de plus grande valeur de sa règle gloutonne ({base}).',
  'agents.a.ts.name': 'Thompson',
  'agents.a.ts.short': 'Thompson',
  'agents.a.ts.rule': 'Tire une CPD complète de J1 dans son posterior, une seule fois par main, et joue comme si ce tirage était la vérité.',
  'agents.a.voi.name': 'Valeur de l’information',
  'agents.a.voi.short': 'Info',
  'agents.a.voi.short.h': 'Info ({h})',
  'agents.a.voi.rule': 'Ajoute à la valeur prédictive de chaque action un bonus : ce que la main lui apprendrait améliorerait son gain attendu par main, compté sur les {h} mains qu’il croit lui rester (horizon glissant).',
  'agents.eps.fixed': 'ε = {eps} (fixe)',
  'agents.eps.note': 'Le tirage ε vient d’un flux aléatoire propre à l’agent, séparé des donnes : il ne change ni les donnes ni les tirages des autres agents.',
  'agents.horizon.group': 'Horizon de l’agent valeur de l’information',
  'agents.horizon.option': '{h} mains',
  'agents.setting.none': 'aucun réglage',
  'agents.why.title': 'Pourquoi chaque agent a joué ainsi à la main {k}',
  'agents.gain.title': 'Gain cumulé : vous et les agents',
  'agents.avg.title': 'Moyenne sur de nombreux J1',
}

export type MessageKey = keyof typeof fr
