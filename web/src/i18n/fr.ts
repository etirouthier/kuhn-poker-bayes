/**
 * Dictionnaire francais : source des cles (MessageKey). Les cles de en.ts doivent etre identiques
 * (`satisfies Record<MessageKey, string>`) et porter les memes parametres {nom}.
 * Textes du catalogue bilingue de 01-UI-SPEC.md ; U+00A0 devant « : » et « ? ».
 */
export const fr = {
  'app.title': 'Kuhn poker bayésien',
  // Tracer jusqu'au plan 01-08 (qui le remplace par profile.hidden). {alpha} : nom du parametre, jamais un nombre.
  'app.hidden.sentence':
    'Quand J1 joue Nash avec le paramètre de bluff {alpha} réglé ci-dessus et que J2 joue Nash, la carte de J1 reste cachée (personne ne va à l’abattage) dans cette part des mains :',
  'alpha.label': 'Paramètre de bluff {alpha} de J1 :',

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
}

export type MessageKey = keyof typeof fr
