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
  'ev.best': 'Meilleure action : « {action} »',
  'ev.margin': 'Avance sur « {other} » :',
  'ev.tie': 'J2 est indifférent : « {a} » et « {b} » ont la même espérance de gain :',
  'profile.title': 'Profil de J1',
  'profile.nash.name': 'Nash',
  'profile.bluffeur.name': 'Bluffeur',
  'profile.passif.name': 'Passif',
  'profile.trop_prudent.name': 'Trop prudent',
  'profile.collant.name': 'Collant',
  'profile.libre.name': 'Libre',
  'profile.nash.why': 'Équilibre de Nash : J1 bluffe juste assez pour ne pas être exploitable.',
  'profile.bluffeur.why': 'Bluffe souvent avec le Valet.',
  'profile.passif.why': 'Mise rarement, même avec le Roi.',
  'profile.trop_prudent.why': 'Se couche trop souvent avec la Dame.',
  'profile.collant.why': 'Suit trop souvent, même avec le Valet.',
  'profile.libre.why': 'Réglez vous-même les six paramètres.',
  'profile.alpha': 'α : paramètre de bluff de l’équilibre de Nash',
  'profile.hidden':
    'Avec le profil {profile}, la carte de J1 reste cachée dans cette part des mains (J2 joue Nash) :',
  'cursor.group': 'Les six paramètres de J1',
  'cursor.bet': 'θ_{short} : mise avec la carte {name}',
  'cursor.call': 'φ_{short} : suit avec la carte {name}',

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
  'inf.title': 'Inférence : comment le posterior se calcule',
  'inf.lead':
    'Le calculateur donne le posterior de la carte de J1. Ici, on regarde comment il se calcule, de trois façons exactes qui donnent la même fraction, puis on change de point de vue.',
  'inf.nav.aria': 'Parties du module Inférence',
  'inf.nav.elim': 'Élimination',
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

  'fig.legend.title': 'Légende de la figure',
  'fig.state.observed': 'observé',
  'fig.state.query': 'requête : la carte cherchée',
  'fig.state.active': 'en cours d’élimination',
  'fig.state.eliminated': 'éliminé',
  'fig.state.idle': 'pas encore traité',
  'fig.node.query': 'requête',
  'fig.node.active': 'en cours',
  'fig.arc.involved': 'Trait plein épais : les deux variables font partie du calcul de l’étape.',
  'fig.arc.flow': 'Tirets : les nombres circulent dans ce sens, la pointe indique l’arrivée.',
  'fig.node.aria': '{v} : {state}',
  've.figure.alt': 'Réseau bayésien animé, étape {k} sur {n} : {title}.',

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
    'Cette table n’est pas une loi de probabilité : ses cases ne somment pas à 1, ce sont des masses brutes.',
  'fac.kind.dist.note': 'Les cases somment à 1 : c’est une loi de probabilité.',
  'fac.bubble.title': 'Facteur {name}',
  'fac.bubble.scope': 'Variables : {scope}',
  'fac.bubble.size': 'Taille : {formula} = {size} cases',
  'fac.size.var': '{v} ({n})',
  'fac.bubble.value': 'Valeur',
  'fac.bubble.mass': 'Masse totale',
  'fac.bubble.total': 'Total des cases',
  'fac.bubble.zeros': '{count} cases à 0 masquées',
  'fac.bubble.showzeros': 'Afficher les cases à 0',
  'fac.bubble.hidezeros': 'Masquer les cases à 0',
  'fac.bubble.constant':
    'Toutes les cases ont la même valeur : ce facteur n’apporte aucune information sur la requête.',
  'fac.bubble.close': 'Fermer',
  'fac.bubble.gone': 'Ce facteur n’existe plus à cette étape : sa table est fermée.',
  'fac.table.caption': 'Table du facteur {name}',
  'val.aucun': 'aucun',
}

export type MessageKey = keyof typeof fr
