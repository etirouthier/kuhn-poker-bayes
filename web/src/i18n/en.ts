import type { MessageKey } from './fr'

/** English dictionary. A missing or extra key is a compile error (`satisfies`). */
export const en = {
  'app.title': 'Bayesian Kuhn poker',

  'lang.toggle': 'Français',
  'lang.toggle.aria': 'Switch the interface to French',

  'display.group': 'Number display',
  'display.fraction': 'Fraction',
  'display.decimal': 'Decimal',

  'card.V.short': 'J',
  'card.D.short': 'Q',
  'card.R.short': 'K',
  'card.V.name': 'Jack',
  'card.D.name': 'Queen',
  'card.R.name': 'King',

  'action.mise': 'bet',
  'action.check': 'check',
  'action.suit': 'call',
  'action.couche': 'fold',

  'frac.over': '{n} over {d}',
  'frac.minus': 'minus {x}',
  'frac.plus': 'plus {x}',
  'frac.approx': 'about {x}',

  'table.j1': 'P1',
  'table.j2': 'P2',
  'table.j1card.aria': 'P1’s card, face down',

  'calc.title': 'P2 calculator',
  'calc.lead':
    'Choose P2’s card, P1’s observed action and P1’s profile. The calculator gives the probability of each P1 card, then the expected gain of each P2 action.',
  'calc.pick.card': 'P2’s card',
  'calc.pick.action': 'P1’s observed action',
  'calc.situation': 'Situation: P2 holds the {card}, P1 played “{action}”.',
  'calc.decision.mise': 'P1 bet: P2 must call or fold.',
  'calc.decision.check': 'P1 checked: P2 must check or bet.',

  'bayes.caption': 'Probability of each P1 card, given P2’s card and the observed action',
  'bayes.card': 'P1’s card',
  'bayes.prior': 'Prior',
  'bayes.likelihood': 'Likelihood',
  'bayes.product': 'Product',
  'bayes.posterior': 'Posterior',
  'bayes.total': 'Total Z (normalization)',
  'bayes.note': 'Posterior = product ÷ Z.',
  'bayes.impossible.title': 'Impossible observation',
  'bayes.impossible':
    'With this profile, P1 never plays “{action}” with any card they could hold: the total likelihood is 0, so there is no posterior to compute. Choose another observed action or another profile.',

  'ev.title': 'P2’s expected gain, action by action',
  'ev.if': 'If P2 chooses “{action}”',
  'ev.posterior': 'Posterior',
  'ev.gain': 'P2’s net gain',
  'ev.value': 'Value for this card',
  'ev.product': 'Posterior × value',
  'ev.total': 'Expected gain of the action',
  'ev.branch.suit': 'P1 calls',
  'ev.branch.couche': 'P1 folds',
  'ev.branch.prob': 'probability',
  'ev.best': 'Best action: “{action}”',
  'ev.margin': 'Lead over “{other}”:',
  'ev.tie': 'P2 is indifferent: “{a}” and “{b}” have the same expected gain:',
  'profile.title': 'P1’s profile',
  'profile.nash.name': 'Nash',
  'profile.bluffeur.name': 'Bluffer',
  'profile.passif.name': 'Passive',
  'profile.trop_prudent.name': 'Over-cautious',
  'profile.collant.name': 'Sticky',
  'profile.libre.name': 'Free',
  'profile.nash.why': 'Nash equilibrium: P1 bluffs just enough to be unexploitable.',
  'profile.bluffeur.why': 'Often bluffs with the Jack.',
  'profile.passif.why': 'Rarely bets, even with the King.',
  'profile.trop_prudent.why': 'Folds the Queen too often.',
  'profile.collant.why': 'Calls too often, even with the Jack.',
  'profile.libre.why': 'Set the six parameters yourself.',
  'profile.alpha': 'α: Nash equilibrium bluffing parameter',
  'profile.hidden':
    'With the {profile} profile, P1’s card stays hidden in this share of hands (P2 plays Nash):',
  'cursor.group': 'P1’s six parameters',
  'cursor.bet': 'θ_{short}: bets with the {name}',
  'cursor.call': 'φ_{short}: calls with the {name}',
} satisfies Record<MessageKey, string>
