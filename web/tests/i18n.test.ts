import { afterEach, describe, expect, it } from 'vitest'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { detectLocale, locale, setLocale, t } from '../src/state/locale.svelte'

afterEach(() => setLocale('fr'))

describe('detectLocale (D-06)', () => {
  it('ouvre en francais si la premiere langue commence par fr', () => {
    expect(detectLocale(['fr-FR'])).toBe('fr')
    expect(detectLocale(['fr'])).toBe('fr')
    expect(detectLocale(['fr-CA', 'en'])).toBe('fr')
    expect(detectLocale(['FR-fr'])).toBe('fr')
  })
  it('ouvre en anglais sinon, et sans navigator', () => {
    expect(detectLocale(['en-US'])).toBe('en')
    expect(detectLocale(['de-DE', 'fr-FR'])).toBe('en')
    expect(detectLocale([])).toBe('en')
    expect(detectLocale(undefined)).toBe('en')
  })
})

function params(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort()
}

describe('dictionnaires (WEB-02)', () => {
  it('ont les memes cles', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
    expect(Object.keys(fr).length).toBeGreaterThan(0)
  })
  it('ont les memes parametres {nom} pour chaque cle, et aucune valeur vide', () => {
    for (const key of Object.keys(fr) as (keyof typeof fr)[]) {
      expect(fr[key].trim(), `fr ${key} vide`).not.toBe('')
      expect(en[key].trim(), `en ${key} vide`).not.toBe('')
      expect(params(en[key]), `parametres de ${key}`).toEqual(params(fr[key]))
    }
  })
  it('fr : espace insecable (U+00A0) devant « : », « ; », « ? » et « ! », jamais une espace ordinaire (B2-WR-04)', () => {
    const bad = Object.entries(fr).filter(([, value]) => /[^\s\u00a0\u202f] [:;?!]/.test(value))
    expect(bad.map(([key]) => key)).toEqual([])
    // La regle est vivante : elle voit bien l'espace ordinaire, et les chaines de la phase portent bien des U+00A0.
    expect(/[^\s\u00a0\u202f] [:;?!]/.test('Taille : 3')).toBe(true)
    expect(Object.values(fr).filter((value) => /\u00a0[:;?!]/.test(value)).length).toBeGreaterThan(40)
  })
})

// Pitfall 14 (02-RESEARCH) : les textes des modules ne citent aucun nombre du jeu. Tout nombre vu par
// l'apprenant passe par Frac, Flt ou Freq. Une fois retires les parametres {x}, les noms de variables (C1, C2, A1, A2,
// A3), les joueurs (J1, J2, P1, P2) et ce qui n'est pas un nombre du jeu (voir gameDigits), il ne reste que les
// constantes 0 et 1, ecrites comme nombres isoles. Le module 2 (Estimation, Match) tombe sous la meme regle : `est.` et `mt.`.
const MODULE_PREFIXES = ['inf.', 'ctl.', 'fig.', 'fac.', 've.', 'ct.', 'cc.', 'jt.', 'fq.', 'out.', 'val.', 'est.', 'mt.']

function isModuleKey(key: string): boolean {
  return key === 'nav.inference' || key === 'nav.estimation' || key === 'nav.match' || MODULE_PREFIXES.some((p) => key.startsWith(p))
}

/**
 * Chiffres restants d'un texte, une fois retires parametres, noms de variables, joueurs et nombres 0 et 1 isoles, plus
 * trois chiffres qui ne sont pas des nombres du jeu :
 * - le pluriel des joueurs en anglais (« P1s », « P2s ») : le chiffre fait partie du nom du joueur ;
 * - le niveau de confiance de la methode (« 95 % », espace ordinaire, U+00A0 ou U+202F) : c'est un reglage de la
 *   methode statistique (intervalle a 95 %), pas une valeur du jeu ni un resultat ;
 * - le nom d'un module (« module 1 » a « module 3 ») : c'est un numero de section de la page, pas un nombre du jeu.
 */
function gameDigits(text: string): string {
  return text
    .replace(/\{\w+\}/g, '')
    .replace(/\b(?:P1|P2)s\b/g, '')
    .replace(/\b95[ \u00a0\u202f]%/g, '')
    .replace(/\bmodule [123]\b/gi, '')
    .replace(/\b(?:C1|C2|A1|A2|A3|J1|J2|P1|P2)\b/g, '')
    .replace(/\b[01]\b/g, '')
    .replace(/\D/g, '')
}

describe('dictionnaires : aucun nombre du jeu dans les textes du module (Pitfall 14)', () => {
  const keys = (Object.keys(fr) as (keyof typeof fr)[]).filter(isModuleKey)

  it('couvre des cles du module Inference (garde contre un prefixe faux)', () => {
    expect(keys.length).toBeGreaterThan(20)
    expect(keys).toContain('nav.inference')
  })

  it('couvre aussi les textes du module 2 (Estimation, Match)', () => {
    expect(keys).toContain('nav.estimation')
    expect(keys).toContain('nav.match')
    expect(keys.filter((key) => key.startsWith('est.')).length).toBeGreaterThan(100)
    expect(keys.filter((key) => key.startsWith('mt.')).length).toBeGreaterThan(50)
  })

  it('aucune valeur ne contient de chiffre hors des nombres isoles 0 et 1, en francais et en anglais', () => {
    const hits: string[] = []
    for (const key of keys) {
      for (const [lang, dict] of [['fr', fr], ['en', en]] as const) {
        const digits = gameDigits(dict[key])
        if (digits !== '') hits.push(`${lang} ${key} : ${dict[key]}`)
      }
    }
    expect(hits).toEqual([])
  })

  it('refuse « 36 cases » et accepte « somme à 1 » (le test lui-meme est teste)', () => {
    expect(gameDigits('36 cases')).not.toBe('')
    expect(gameDigits('somme à 1')).toBe('')
    expect(gameDigits('Z vaut 0')).toBe('')
    expect(gameDigits('P(C1 | C2, A1) pour J1 et P2 avec {x}')).toBe('')
    expect(gameDigits('probabilité 0,5')).not.toBe('')
    expect(gameDigits('1/6')).not.toBe('')
    expect(gameDigits('10 cartes')).not.toBe('')
    // Les trois exceptions du module 2 : joueurs au pluriel, niveau de confiance, nom de module.
    expect(gameDigits('four P2s and P1s')).toBe('')
    expect(gameDigits('IC à 95 %')).toBe('')
    expect(gameDigits('IC à 95\u00a0%')).toBe('')
    expect(gameDigits('IC à 95\u202f%')).toBe('')
    expect(gameDigits('au module 3')).toBe('')
    expect(gameDigits('in module 1')).toBe('')
    // ... et seulement elles : un autre pourcentage, un autre module ou un P3 restent des nombres.
    expect(gameDigits('IC à 90 %')).not.toBe('')
    expect(gameDigits('95 cartes')).not.toBe('')
    expect(gameDigits('au module 4')).not.toBe('')
    expect(gameDigits('three P3s')).not.toBe('')
  })
})

// Catalogue du module 2 : les cles est. et mt. citees par 03-UI-SPEC.md (catalogue bilingue et addendum post-recherche).
// Liste en dur : si une cle disparait d'un dictionnaire, ce test le dit au lieu de laisser « {cle} » a l'ecran.
const SPEC_KEYS = [
  'est.nodata', 'est.title', 'est.lead', 'est.nonbayes', 'est.nav.aria', 'est.nav.setup', 'est.nav.history',
  'est.nav.compare', 'est.nav.em', 'est.nav.estep', 'est.nav.reps', 'est.busy', 'est.setup.title', 'est.j1.title',
  'est.j1.lead', 'est.j1.group', 'est.j1.bet', 'est.j1.call', 'est.j1.nash.tag', 'est.j2.title', 'est.j2.lead',
  'est.n.title', 'est.n.group', 'est.n.option', 'est.seed.label', 'est.seed.hint', 'est.seed.new',
  'est.seed.invalid', 'est.seed.changed', 'est.status.history', 'est.nodata.warn', 'est.hist.title', 'est.hist.lead',
  'est.hist.summary', 'est.hist.filter.group', 'est.hist.filter.all', 'est.hist.filter.hidden',
  'est.hist.filter.shown', 'est.hist.reveal', 'est.hist.caption', 'est.col.n', 'est.col.c2', 'est.col.moves',
  'est.col.c1', 'est.col.estep', 'est.c1.hidden', 'est.c1.hidden.true', 'est.hist.estep', 'est.hist.selected',
  'est.hist.range', 'est.hist.page', 'est.hist.prev', 'est.hist.next', 'est.hist.empty', 'est.moves.aria',
  'est.hist.na', 'est.cmp.title', 'est.cmp.lead', 'est.kind.exact', 'est.kind.float', 'est.kind.float.note',
  'est.cmp.caption', 'est.col.param', 'est.col.true', 'est.col.naive', 'est.col.em', 'est.col.nnaive', 'est.col.wem',
  'est.col.def', 'est.param.bet', 'est.param.call', 'est.nodata.long', 'est.nodata.naive', 'est.nodata.naive.em',
  'est.plot.title', 'est.plot.alt',
  'est.mark.true', 'est.mark.naive', 'est.mark.em', 'est.em.title', 'est.em.lead', 'est.em.start', 'est.em.iter',
  'est.em.ll', 'est.em.gain', 'est.em.stop.ok', 'est.em.stop.max', 'est.em.mark.stop', 'est.em.mark.max',
  'est.em.mark.cur', 'est.em.chart.alt', 'est.em.params', 'est.em.table.show', 'est.em.table.hide',
  'est.em.table.caption', 'est.em.error', 'est.em.failed.cell', 'est.em.bug', 'est.e.title', 'est.e.lead', 'est.e.none.title',
  'est.e.none.body', 'est.e.group', 'est.e.which', 'est.e.prev', 'est.e.next', 'est.e.moves', 'est.e.iter',
  'est.e.caption', 'est.e.col.completion', 'est.e.col.like', 'est.e.col.weight', 'est.e.col.adds',
  'est.e.completion', 'est.e.adds.item', 'est.e.total', 'est.e.total.note', 'est.e.revealed', 'est.e.impossible',
  'est.rep.title', 'est.rep.lead', 'est.rep.n.group', 'est.rep.n.option', 'est.rep.param.group', 'est.rep.sizes',
  'est.rep.run', 'est.rep.cancel', 'est.rep.progress', 'est.rep.done', 'est.rep.error', 'est.rep.cancelled', 'est.rep.stale',
  'est.rep.empty.title', 'est.rep.empty.body', 'est.rep.chart.alt', 'est.rep.size', 'est.rep.mark.true',
  'est.rep.mark.mean', 'est.rep.mark.sd', 'est.rep.sd.clamped', 'est.rep.table.caption', 'est.rep.col.size', 'est.rep.col.method',
  'est.rep.col.count', 'est.rep.col.mean', 'est.rep.col.sd', 'est.rep.col.bias', 'est.rep.col.ci', 'est.rep.ci.note',
  'est.rep.nodata', 'est.rep.reading', 'est.rep.hint', 'est.rep.notconverged', 'est.rep.naive.phi', 'mt.title',
  'mt.lead', 'mt.nav.aria', 'mt.nav.br', 'mt.nav.play', 'mt.nav.curve', 'mt.nav.deals', 'mt.recap',
  'mt.recap.change', 'mt.br.title', 'mt.br.lead', 'mt.br.caption', 'mt.br.col.c2', 'mt.br.col.a1', 'mt.br.col.em',
  'mt.br.col.naive', 'mt.br.col.nash', 'mt.br.col.oracle', 'mt.br.tie', 'mt.br.tie.draw', 'mt.br.margin',
  'mt.br.near', 'mt.br.start', 'mt.br.start.note', 'mt.br.margin.note', 'mt.br.fallback', 'mt.br.fallback.note',
  'mt.br.unreachable', 'mt.br.unreachable.note',
  'mt.br.mixed', 'mt.br.pure', 'mt.br.nash.cell', 'mt.play.title', 'mt.play.lead', 'mt.size.group', 'mt.size.option',
  'mt.focal.title', 'mt.focal.desc', 'mt.focal.neg', 'mt.nothing', 'mt.table.caption', 'mt.col.strategy',
  'mt.col.exact', 'mt.col.mean', 'mt.col.ci', 'mt.col.gap', 'mt.col.gapci', 'mt.s.em', 'mt.s.naive', 'mt.s.nash',
  'mt.s.oracle', 'mt.s.oracle.desc', 'mt.s.nash.ref', 'mt.exact.note', 'mt.ci.note', 'mt.ci.degenerate',
  'mt.curve.title', 'mt.curve.alt', 'mt.curve.scrub', 'mt.curve.at', 'mt.curve.cursor', 'mt.curve.table.caption',
  'mt.style.oracle', 'mt.style.em', 'mt.style.naive', 'mt.style.nash', 'mt.deals.title', 'mt.deals.lead',
  'mt.deals.caption', 'mt.deals.open.label', 'mt.deals.open', 'mt.deal.title', 'mt.deal.cards', 'mt.deal.same',
  'mt.deal.differ', 'mt.deal.line', 'mt.deal.gain', 'mt.deal.draw', 'mt.status.match',
] as const

describe('catalogue du module 2 (03-UI-SPEC)', () => {
  it('la liste de reference est complete et sans doublon', () => {
    expect(SPEC_KEYS.length).toBeGreaterThanOrEqual(200)
    expect(new Set(SPEC_KEYS).size).toBe(SPEC_KEYS.length)
    expect(SPEC_KEYS.every((key) => key.startsWith('est.') || key.startsWith('mt.'))).toBe(true)
  })

  it('chaque cle du catalogue existe en francais et en anglais', () => {
    const missing = SPEC_KEYS.flatMap((key) => [
      ...(key in fr ? [] : [`fr ${key}`]),
      ...(key in en ? [] : [`en ${key}`]),
    ])
    expect(missing).toEqual([])
  })

  it('les cles des liens de navigation existent', () => {
    expect(fr['nav.estimation']).not.toBe('')
    expect(fr['nav.match']).not.toBe('')
    expect(en['nav.estimation']).not.toBe('')
    expect(en['nav.match']).not.toBe('')
  })

  it('porte les cles de l\'addendum post-recherche (D-15 a D-17)', () => {
    for (const key of ['est.rep.notconverged', 'mt.br.fallback', 'mt.ci.degenerate', 'est.rep.naive.phi'] as const) {
      expect(fr[key], `fr ${key}`).toBeTruthy()
      expect(en[key], `en ${key}`).toBeTruthy()
    }
    // WR-04 : la phrase est rendue une fois par taille d'historique, elle nomme donc la taille.
    expect(params(fr['est.rep.notconverged'])).toEqual(['k', 'max', 'n', 'size'])
    expect(params(en['est.rep.notconverged'])).toEqual(['k', 'max', 'n', 'size'])
  })

  it('les textes cites par le plan sont ceux de l\'addendum', () => {
    expect(fr['mt.br.fallback']).toBe('situation impossible sous l’estimation, J2 joue Nash')
    expect(en['mt.br.fallback']).toBe('situation impossible under the estimate, P2 plays Nash')
    expect(en['mt.ci.degenerate']).toBe('interval not estimable: every deal gives the same value')
    expect(fr['mt.br.mixed']).toBe('stratégie mixte')
    expect(en['est.hist.na']).toBe('not applicable')
  })

  it('WR-03 : une nouvelle graine ne recalcule pas les repetitions, l\'annonce le dit (elles deviennent perimees)', () => {
    // Partie « recalcule » de l'annonce : jusqu'au point-virgule. Les repetitions n'y figurent pas.
    const [frDone, frRest] = fr['est.seed.changed'].split(';')
    const [enDone, enRest] = en['est.seed.changed'].split(';')
    expect(frDone).toContain('recalculés')
    expect(frDone).not.toContain('répétitions')
    expect(frRest).toContain('répétitions')
    expect(frRest).toContain('périmées')
    expect(enDone).toContain('recomputed')
    expect(enDone).not.toContain('repetitions')
    expect(enRest).toContain('repetitions')
    expect(enRest).toContain('out of date')
  })

  it('le francais garde U+00A0 dans les guillemets « … » et devant le pourcentage', () => {
    const module2 = Object.entries(fr).filter(([key]) => key.startsWith('est.') || key.startsWith('mt.'))
    const ordinary = module2.filter(([, value]) => /« | »|\d %/.test(value)).map(([key]) => key)
    expect(ordinary).toEqual([])
    // La regle est vivante : elle voit l'espace ordinaire dans les guillemets et devant le pourcentage.
    expect(/« | »|\d %/.test('« non »')).toBe(true)
    expect(/« | »|\d %/.test('95 %')).toBe(true)
    expect(Object.values(fr).some((value) => /«\u00a0.+\u00a0»/.test(value))).toBe(true)
  })
})

describe('t', () => {
  it('nomme les cartes selon la langue (D-07)', () => {
    setLocale('fr')
    expect([t('card.V.short'), t('card.D.short'), t('card.R.short')]).toEqual(['V', 'D', 'R'])
    expect([t('card.V.name'), t('card.D.name'), t('card.R.name')]).toEqual(['Valet', 'Dame', 'Roi'])
    setLocale('en')
    expect([t('card.V.short'), t('card.D.short'), t('card.R.short')]).toEqual(['J', 'Q', 'K'])
    expect([t('card.V.name'), t('card.D.name'), t('card.R.name')]).toEqual(['Jack', 'Queen', 'King'])
  })
  it('nomme les actions', () => {
    setLocale('en')
    expect([t('action.mise'), t('action.check'), t('action.suit'), t('action.couche')]).toEqual([
      'bet',
      'check',
      'call',
      'fold',
    ])
  })
  it('lang.toggle nomme l autre langue', () => {
    setLocale('fr')
    expect(t('lang.toggle')).toBe('English')
    setLocale('en')
    expect(t('lang.toggle')).toBe('Français')
  })
  it('remplace les parametres', () => {
    setLocale('fr')
    expect(t('frac.over', { n: '11', d: '27' })).toBe('11 sur 27')
    setLocale('en')
    expect(t('frac.over', { n: '11', d: '27' })).toBe('11 over 27')
  })
  it('laisse {nom} visible si le parametre manque, sans exception', () => {
    setLocale('fr')
    expect(t('frac.over', { n: '11' })).toBe('11 sur {d}')
    expect(t('frac.over')).toBe('{n} sur {d}')
  })
  it('locale.lang suit setLocale', () => {
    setLocale('en')
    expect(locale.lang).toBe('en')
    setLocale('fr')
    expect(locale.lang).toBe('fr')
  })
})
