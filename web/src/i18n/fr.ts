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
}

export type MessageKey = keyof typeof fr
