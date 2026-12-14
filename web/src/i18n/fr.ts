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
  'est.nodata.long': 'Aucune main informative : ce paramètre ne peut pas être estimé avec cet historique.',

  'est.em.error':
    'L’EM s’est arrêté : une donne devient impossible avec les paramètres de l’itération {k}. Choisissez un autre profil de J1 ou une autre graine.',
  'est.em.bug': 'La log-vraisemblance a baissé : c’est un bogue du simulateur, pas une propriété de l’EM.',
}

export type MessageKey = keyof typeof fr
