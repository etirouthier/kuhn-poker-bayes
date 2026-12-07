import type { MessageKey } from './fr'

/** English dictionary. A missing or extra key is a compile error (`satisfies`). */
export const en = {
  'app.title': 'Bayesian Kuhn poker',
  'app.hidden.sentence':
    'When P1 plays Nash with the bluffing parameter {alpha} set above and P2 plays Nash, P1’s card stays hidden (nobody reaches the showdown) in this share of hands:',
  'alpha.label': 'P1’s bluffing parameter {alpha}:',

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
} satisfies Record<MessageKey, string>
