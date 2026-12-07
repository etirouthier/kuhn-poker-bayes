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
  'net.soon': 'L’animation du calcul sur ce réseau viendra dans un prochain module.',
  'net.alt': 'Réseau bayésien à cinq variables, C1, C2, A1, A2, A3, et sept arcs.',
}

export type MessageKey = keyof typeof fr
