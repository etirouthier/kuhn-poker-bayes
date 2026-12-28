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
// constantes 0 et 1, ecrites comme nombres isoles. Le module 2 (Estimation, Match) tombe sous la meme regle : `est.` et `mt.` ;
// le module 3 aussi : `live.`, `nav.live` et `nav.liveplay` ; la phase 5 (agents et visites guidees) aussi : `agents.`,
// `tour.` et `nav.agents`.
const MODULE_PREFIXES = [
  'inf.', 'ctl.', 'fig.', 'fac.', 've.', 'ct.', 'cc.', 'jt.', 'fq.', 'out.', 'val.', 'est.', 'mt.', 'live.', 'agents.', 'tour.',
]

function isModuleKey(key: string): boolean {
  return (
    key === 'nav.inference' ||
    key === 'nav.estimation' ||
    key === 'nav.match' ||
    key === 'nav.live' ||
    key === 'nav.liveplay' ||
    key === 'nav.agents' ||
    MODULE_PREFIXES.some((p) => key.startsWith(p))
  )
}

/**
 * Chiffres restants d'un texte, une fois retires parametres, noms de variables, joueurs et nombres 0 et 1 isoles, plus
 * cinq chiffres qui ne sont pas des nombres du jeu :
 * - le pluriel des joueurs en anglais (« P1s », « P2s ») : le chiffre fait partie du nom du joueur ;
 * - le niveau de confiance de la methode (« 95 % », espace ordinaire, U+00A0 ou U+202F) : c'est un reglage de la
 *   methode statistique (intervalle a 95 %), pas une valeur du jeu ni un resultat ;
 * - le nom d'un module (« module 1 » a « module 3 ») : c'est un numero de section de la page, pas un nombre du jeu ;
 * - le numero d'etape du module 3 (« etape 1 », « etape 2 », « Step 2 ») : c'est le numero d'une partie de la section
 *   (observer, puis jouer), pas un nombre du jeu. Pas de `\b` initial : « é » n'est pas un caractere de mot ASCII ;
 * - la base du taux de couverture (« sur 100 », « in 100 ») qui accompagne `{miss}` : « {miss} fois sur 100 » est une
 *   facon de lire un pourcentage calcule par le moteur ; le 100 n'est ni une valeur du jeu ni un resultat.
 */
function gameDigits(text: string): string {
  return text
    .replace(/\{\w+\}/g, '')
    .replace(/\b(?:P1|P2)s\b/g, '')
    .replace(/\b95[ \u00a0\u202f]%/g, '')
    .replace(/\bmodule [123]\b/gi, '')
    .replace(/(?:étape|step) [12]\b/gi, '')
    .replace(/\b(?:sur|in) 100\b/gi, '')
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

  it('couvre aussi les textes de la phase 5 (agents, visites guidees) : 141 cles agents., 89 cles tour., nav.agents', () => {
    expect(keys).toContain('nav.agents')
    expect(keys.filter((key) => key.startsWith('agents.')).length).toBe(141)
    expect(keys.filter((key) => key.startsWith('tour.')).length).toBe(89)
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
    // Les deux exceptions du module 3 : numero d'etape et base du taux de couverture.
    expect(gameDigits('Étape 1 : observer')).toBe('')
    expect(gameDigits('à l’étape 2')).toBe('')
    expect(gameDigits('Step 2: play')).toBe('')
    expect(gameDigits('{miss} fois sur 100')).toBe('')
    expect(gameDigits('{miss} times in 100')).toBe('')
    // ... et seulement elles : une autre etape, un autre denominateur ou un nombre colle restent des nombres.
    expect(gameDigits('étape 3')).not.toBe('')
    expect(gameDigits('Step 12')).not.toBe('')
    expect(gameDigits('fois sur 1000')).not.toBe('')
    expect(gameDigits('sur 10')).not.toBe('')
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

// Catalogue du module 3 : les cles citees par 04-UI-SPEC.md (lignes 194-385), plus `live.learn.counts` (D-21) et
// `live.ev.const` (D-20), decidees apres le contrat. Liste en dur : une cle qui disparait d'un dictionnaire est dite ici
// au lieu de laisser « {cle} » a l'ecran.
const LIVE_KEYS = [
  'nav.live', 'nav.liveplay', 'live.title', 'live.lead', 'live.nav.aria', 'live.nav.setup', 'live.nav.obs',
  'live.nav.hand', 'live.nav.post', 'live.nav.gain', 'live.busy', 'live.setup.title', 'live.truth.lead',
  'live.prior.group', 'live.prior.spec', 'live.prior.spec.why', 'live.prior.flat', 'live.prior.flat.why',
  'live.prior.wrong', 'live.prior.wrong.why', 'live.prior.table.caption', 'live.col.prior', 'live.col.priormean',
  'live.col.strength', 'live.beta', 'live.prior.note', 'live.seed.hint', 'live.seed.new', 'live.seed.changed',
  'live.prior.changed', 'live.locked', 'live.reveal.run', 'live.reveal.done', 'live.reveal.title', 'live.reveal.at',
  'live.reveal.in', 'live.reveal.out', 'live.reveal.since', 'live.reveal.count', 'live.reveal.expect.spec',
  'live.reveal.expect.other', 'live.reveal.edge', 'live.truth.kind', 'live.truth.kind.note', 'live.col.truth',
  'live.col.inside', 'live.inside.yes', 'live.inside.no', 'live.obs.title', 'live.obs.lead', 'live.obs.max',
  'live.obs.pos', 'live.obs.pos.zero', 'live.obs.empty.title', 'live.obs.empty.body', 'live.obs.jump',
  'live.obs.jump.aria', 'live.obs.stopped', 'live.obs.end', 'live.obs.locked', 'live.hand.title', 'live.hand.moves',
  'live.hand.c1.shown', 'live.hand.c1.hidden', 'live.method.group', 'live.method.exact', 'live.method.gibbs',
  'live.method.sampled', 'live.method.exact.long', 'live.method.gibbs.long', 'live.method.sampled.long',
  'live.method.exact.line', 'live.method.gibbs.line', 'live.method.diag', 'live.method.diag.high',
  'live.switch.line', 'live.switch.none', 'live.switch.announce', 'live.switch.mark', 'live.kind.note',
  'live.board.title', 'live.density.title', 'live.density.alt', 'live.band.title', 'live.band.alt',
  'live.band.table.show', 'live.band.table.hide', 'live.band.table.caption', 'live.col.hand', 'live.col.method',
  'live.col.mean', 'live.col.lo', 'live.col.hi', 'live.col.width', 'live.table.caption', 'live.col.postmean',
  'live.col.interval', 'live.col.learn', 'live.col.diag', 'live.legend.prior', 'live.legend.post.exact',
  'live.legend.post.gibbs', 'live.legend.mean', 'live.legend.interval', 'live.legend.truth',
  'live.legend.band.exact', 'live.legend.band.gibbs', 'live.legend.now', 'live.learn.always', 'live.learn.fed',
  'live.learn.pending', 'live.learn.unfed', 'live.learn.unfed.long', 'live.learn.rule', 'live.learn.scope.obs',
  'live.learn.scope.play', 'live.play.title', 'live.play.lead', 'live.play.from', 'live.play.from.none',
  'live.play.count', 'live.play.next', 'live.ev.title', 'live.ev.def', 'live.ev.after', 'live.ev.mean',
  'live.ev.interval', 'live.ev.caption', 'live.ev.chart.alt', 'live.ev.play', 'live.restart', 'live.restart.warn',
  'live.restart.confirm', 'live.restart.cancel', 'live.restart.done', 'live.gain.title', 'live.gain.lead',
  'live.gain.you', 'live.gain.gap', 'live.gain.empty.title', 'live.gain.empty.body', 'live.gain.curve.alt',
  'live.gain.table.caption', 'live.gain.nash.hidden', 'live.gain.curve.alt.you', 'live.gain.table.caption.you', 'live.style.you', 'live.err.impossible', 'live.err.compute', 'live.status.hand',
  'live.status.result', 'live.learn.counts', 'live.ev.const',
] as const

// D-13 : aucune phrase du module ne conseille une action ; l'egalite de deux actions n'est pas commentee. Insensible
// a la casse, par sous-chaine, donc aussi aux accords (« meilleures », « recommandee »).
const FORBIDDEN = [
  'meilleur', 'recommandé', 'conseillé', 'conseil', 'optimal', 'indifférent',
  'best', 'recommended', 'advised', 'advice', 'indifferent',
] as const

function forbiddenIn(text: string): string[] {
  const lower = text.toLowerCase()
  return FORBIDDEN.filter((term) => lower.includes(term))
}

describe('catalogue du module 3 (04-UI-SPEC)', () => {
  const liveKeys = (Object.keys(fr) as (keyof typeof fr)[]).filter((key) => key.startsWith('live.'))

  it('la liste de reference est complete et sans doublon', () => {
    expect(LIVE_KEYS.length).toBe(153)
    expect(new Set(LIVE_KEYS).size).toBe(LIVE_KEYS.length)
    expect(LIVE_KEYS.every((key) => key.startsWith('live.') || key === 'nav.live' || key === 'nav.liveplay')).toBe(true)
  })

  it('chaque cle du catalogue existe en francais et en anglais', () => {
    const missing = LIVE_KEYS.flatMap((key) => [
      ...(key in fr ? [] : [`fr ${key}`]),
      ...(key in en ? [] : [`en ${key}`]),
    ])
    expect(missing).toEqual([])
  })

  it('les dictionnaires ne portent aucune cle live. hors catalogue, et au moins 145 cles live.', () => {
    expect(liveKeys.length).toBeGreaterThanOrEqual(145)
    const listed = new Set<string>(LIVE_KEYS)
    expect(liveKeys.filter((key) => !listed.has(key))).toEqual([])
  })

  it('les liens de navigation portent le texte du catalogue', () => {
    expect(fr['nav.live']).toBe('Apprentissage')
    expect(en['nav.live']).toBe('Learning')
    expect(fr['nav.liveplay']).toBe('Jouer J2')
    expect(en['nav.liveplay']).toBe('Play P2')
  })

  it('D-21 et D-20 : live.learn.counts et live.ev.const existent, avec leurs parametres', () => {
    expect(params(fr['live.learn.counts'])).toEqual(['hidden', 'shown'])
    expect(params(en['live.learn.counts'])).toEqual(['hidden', 'shown'])
    expect(fr['live.learn.counts']).toBe('{shown} cartes montrées, {hidden} cachées')
    expect(en['live.learn.counts']).toBe('{shown} cards shown, {hidden} hidden')
    expect(fr['live.ev.const']).toBe('valeur fixe : elle ne dépend pas de la stratégie de J1')
    expect(en['live.ev.const']).toBe('fixed value: it does not depend on P1’s strategy')
  })

  it('D-22 : la couverture vaut en moyenne sur les J1 tires de la loi de generation, pas pour chaque J1', () => {
    expect(fr['live.reveal.expect.spec']).toContain('en moyenne sur les J1 tirés de la loi de génération')
    expect(fr['live.reveal.expect.spec']).toContain('pas pour chaque J1')
    expect(en['live.reveal.expect.spec']).toContain('on average over the P1s drawn from the generating law')
    expect(en['live.reveal.expect.spec']).toContain('not for each P1')
    expect(params(fr['live.reveal.expect.spec'])).toEqual(['level', 'miss'])
    expect(params(en['live.reveal.expect.spec'])).toEqual(['level', 'miss'])
    // L'autre phrase ne promet aucune couverture : elle dit que l'intervalle peut manquer plus souvent.
    expect(fr['live.reveal.expect.other']).toContain('plus souvent')
    expect(en['live.reveal.expect.other']).toContain('more often')
  })

  it('D-13 : aucun terme de conseil ni « indifferent » dans les textes live., en francais et en anglais', () => {
    const hits: string[] = []
    for (const key of liveKeys) {
      for (const [lang, dict] of [['fr', fr], ['en', en]] as const) {
        const found = forbiddenIn(dict[key])
        if (found.length > 0) hits.push(`${lang} ${key} : ${found.join(', ')}`)
      }
    }
    expect(hits).toEqual([])
    // La garde est vivante : elle voit chaque terme, aux accords pres, et laisse passer « mise en avant ».
    expect(forbiddenIn('La meilleure action')).toEqual(['meilleur'])
    expect(forbiddenIn('Action RECOMMANDÉE')).toEqual(['recommandé'])
    expect(forbiddenIn('Action recommandé')).toEqual(['recommandé'])
    expect(forbiddenIn('the best action')).toEqual(['best'])
    expect(forbiddenIn('ils sont indifférents')).toEqual(['indifférent'])
    expect(forbiddenIn('Aucune action n’est mise en avant. No action is highlighted.')).toEqual([])
  })

  it('U+00A0 dans les guillemets « … » et devant le pourcentage, en francais', () => {
    const ordinary = Object.entries(fr)
      .filter(([key]) => key.startsWith('live.') || key === 'nav.live' || key === 'nav.liveplay')
      .filter(([, value]) => /« | »|\d %/.test(value))
      .map(([key]) => key)
    expect(ordinary).toEqual([])
  })
})

const AGENTS_KEYS = [
  'agents.title', 'agents.lead', 'agents.after', 'agents.nav.aria', 'agents.nav.why', 'agents.nav.gain',
  'agents.nav.avg', 'agents.empty.title', 'agents.empty.body', 'agents.reveal.hint', 'agents.a.plugin.name',
  'agents.a.plugin.short', 'agents.a.plugin.rule', 'agents.a.bayes.name', 'agents.a.bayes.short',
  'agents.a.bayes.rule', 'agents.a.eps.name', 'agents.a.eps.short', 'agents.a.eps.rule', 'agents.a.ts.name',
  'agents.a.ts.short', 'agents.a.ts.rule', 'agents.a.voi.name', 'agents.a.voi.short', 'agents.a.voi.short.h',
  'agents.a.voi.rule', 'agents.eps.fixed', 'agents.eps.note', 'agents.horizon.group', 'agents.horizon.option',
  'agents.setting.none', 'agents.why.title', 'agents.gain.title', 'agents.avg.title', 'agents.busy', 'agents.lag',
  'agents.restart.also', 'agents.horizon.def', 'agents.horizon.note', 'agents.horizon.changed', 'agents.method.line',
  'agents.why.lead', 'agents.cursor.label', 'agents.cursor.at', 'agents.cursor.none', 'agents.why.hand',
  'agents.col.action', 'agents.played', 'agents.val.plugin', 'agents.val.bayes', 'agents.val.base', 'agents.val.ts',
  'agents.val.voi.now', 'agents.val.voi.bonus', 'agents.val.voi.total', 'agents.val.caption', 'agents.hand.gain',
  'agents.why.plugin', 'agents.why.bayes', 'agents.why.tie', 'agents.why.eps.explore', 'agents.why.eps.exploit',
  'agents.why.eps.drawn', 'agents.why.ts', 'agents.why.voi.explore', 'agents.why.voi.exploit', 'agents.diff.banner',
  'agents.diff.same', 'agents.draw.show', 'agents.draw.hide', 'agents.draw.tag', 'agents.draw.note',
  'agents.draw.eps', 'agents.draw.eps.act', 'agents.draw.ts.caption', 'agents.explore.count', 'agents.explore.def',
  'agents.err.agent', 'agents.masked.short', 'agents.hidden.title', 'agents.hidden.body', 'agents.masked.reveal',
  'agents.gain.lead', 'agents.gain.alt', 'agents.regret.title', 'agents.regret.def', 'agents.oracle.label',
  'agents.oracle.zero', 'agents.regret.hidden', 'agents.regret.kind', 'agents.regret.kind.note', 'agents.regret.you',
  'agents.regret.alt', 'agents.table.caption', 'agents.col.agent', 'agents.col.gain', 'agents.col.regret',
  'agents.col.explore', 'agents.series.group', 'agents.series.oracle', 'agents.series.none', 'agents.style.plugin',
  'agents.style.bayes', 'agents.style.eps', 'agents.style.ts', 'agents.style.voi', 'agents.style.oracle',
  'agents.avg.lead', 'agents.avg.run', 'agents.avg.rerun', 'agents.avg.need', 'agents.avg.running', 'agents.avg.done',
  'agents.avg.stopped', 'agents.avg.at', 'agents.avg.stale.hands', 'agents.avg.stale.horizon',
  'agents.avg.stale.start', 'agents.avg.capped', 'agents.avg.metric.group', 'agents.avg.metric.gain',
  'agents.avg.metric.regret', 'agents.avg.chart.title', 'agents.avg.alt', 'agents.avg.table.caption',
  'agents.avg.col.mean', 'agents.avg.col.ci', 'agents.avg.col.spread', 'agents.avg.col.you', 'agents.legend.mean',
  'agents.legend.spread', 'agents.legend.ci', 'agents.legend.you', 'agents.avg.caveat', 'agents.avg.band.note', 'agents.avg.ci.floored', 'agents.why.voi.sampled',
  'agents.avg.prior.spec', 'agents.avg.prior.other', 'agents.method.sampled.avg', 'agents.err.avg',
] as const

const TOUR_KEYS = [
  'tour.title', 'tour.m1.name', 'tour.m2.name', 'tour.m3.name', 'tour.toggle.show', 'tour.toggle.hide', 'tour.step',
  'tour.prev', 'tour.next', 'tour.finish', 'tour.goto', 'tour.done', 'tour.privacy', 'tour.prep.notice',
  'tour.prep.m1', 'tour.prep.m2', 'tour.prep.m3', 'tour.prep.restore', 'tour.prep.restored', 'tour.locked',
  'tour.guess.legend', 'tour.guess.pick', 'tour.guess.check', 'tour.guess.retry', 'tour.guess.yours',
  'tour.guess.right', 'tour.guess.match', 'tour.guess.miss', 'tour.guess.locked', 'tour.m1.s1.title',
  'tour.m1.s1.text', 'tour.m1.s1.target', 'tour.m1.s2.title', 'tour.m1.s2.target', 'tour.m1.s3.title',
  'tour.m1.s3.text', 'tour.m1.s3.target', 'tour.m1.s4.title', 'tour.m1.s4.text', 'tour.m1.s4.target', 'tour.m1.q',
  'tour.m1.o.same', 'tour.m1.o.up', 'tour.m1.o.down', 'tour.m1.o.sure', 'tour.m1.a.up', 'tour.m1.a.down',
  'tour.m1.a.same', 'tour.m2.s1.title', 'tour.m2.s1.text', 'tour.m2.s1.target', 'tour.m2.s2.title', 'tour.m2.s2.text',
  'tour.m2.s2.target', 'tour.m2.s3.title', 'tour.m2.s3.target', 'tour.m2.s4.title', 'tour.m2.s4.text',
  'tour.m2.s4.target', 'tour.m2.q', 'tour.m2.o.up', 'tour.m2.o.down', 'tour.m2.o.zigzag', 'tour.m2.o.seed',
  'tour.m2.a.up', 'tour.m2.a.other', 'tour.m3.s1.title', 'tour.m3.s1.text', 'tour.m3.s1.target', 'tour.m3.s2.title',
  'tour.m3.s2.target', 'tour.m3.s3.title', 'tour.m3.s3.text', 'tour.m3.s3.target', 'tour.m3.s4.title',
  'tour.m3.s4.text', 'tour.m3.s4.target', 'tour.m3.s5.title', 'tour.m3.s5.text', 'tour.m3.s5.target', 'tour.m3.q',
  'tour.m3.o.all', 'tour.m3.o.some', 'tour.m3.o.none', 'tour.m3.a.all', 'tour.m3.a.some', 'tour.m3.a.some.grew', 'tour.m3.a.none', 'tour.m3.a.none.grew',
] as const

// D-13 de la phase 4, etendu aux textes agents. et tour. (plan 05-02) : la seule expression admise est la definition du regret,
// « meilleure reponse au vrai J1 » (D-07). On la retire d'abord, puis plus aucun terme de FORBIDDEN ne doit rester.
const ORACLE_EXPRESSIONS = ['meilleure réponse au vrai J1', 'best response to the true P1'] as const

function forbiddenOutsideOracle(text: string): string[] {
  let rest = text
  for (const expression of ORACLE_EXPRESSIONS) rest = rest.split(expression).join('')
  return forbiddenIn(rest)
}

describe('catalogue de la phase 5 (05-UI-SPEC, amendements du 2026-12-28)', () => {
  const phaseKeys = (prefix: string) => (Object.keys(fr) as (keyof typeof fr)[]).filter((key) => key.startsWith(prefix))

  it('les listes de reference sont completes et sans doublon : 141 cles agents., 89 cles tour.', () => {
    expect(AGENTS_KEYS.length).toBe(141)
    expect(TOUR_KEYS.length).toBe(89)
    expect(new Set(AGENTS_KEYS).size).toBe(AGENTS_KEYS.length)
    expect(new Set(TOUR_KEYS).size).toBe(TOUR_KEYS.length)
    expect(AGENTS_KEYS.every((key) => key.startsWith('agents.'))).toBe(true)
    expect(TOUR_KEYS.every((key) => key.startsWith('tour.'))).toBe(true)
  })

  it('chaque cle du catalogue existe en francais et en anglais, avec nav.agents', () => {
    const missing = [...AGENTS_KEYS, ...TOUR_KEYS, 'nav.agents' as const].flatMap((key) => [
      ...(key in fr ? [] : [`fr ${key}`]),
      ...(key in en ? [] : [`en ${key}`]),
    ])
    expect(missing).toEqual([])
  })

  it('les dictionnaires ne portent aucune cle agents. ni tour. hors catalogue', () => {
    const agents = new Set<string>(AGENTS_KEYS)
    const tour = new Set<string>(TOUR_KEYS)
    expect(phaseKeys('agents.').filter((key) => !agents.has(key))).toEqual([])
    expect(phaseKeys('tour.').filter((key) => !tour.has(key))).toEqual([])
    expect(phaseKeys('agents.').length).toBe(141)
    expect(phaseKeys('tour.').length).toBe(89)
  })

  it('D-06 amende : plus de masquage main par main ; les cles de la revelation et de la peremption de depart existent', () => {
    for (const gone of ['agents.masked.unseen', 'agents.masked.gain', 'agents.masked.curve']) {
      expect(gone in fr, gone).toBe(false)
      expect(gone in en, gone).toBe(false)
    }
    for (const kept of ['agents.masked.short', 'agents.masked.reveal', 'agents.hidden.title', 'agents.hidden.body', 'agents.why.eps.drawn', 'agents.avg.stale.start'] as const) {
      expect(fr[kept], `fr ${kept}`).toBeTruthy()
      expect(en[kept], `en ${kept}`).toBeTruthy()
    }
    expect(params(fr['agents.hidden.body'])).toEqual(['n'])
    expect(params(fr['agents.why.eps.drawn'])).toEqual(['action', 'eps', 'u'])
    expect(params(en['agents.why.eps.drawn'])).toEqual(['action', 'eps', 'u'])
    expect(params(fr['agents.avg.stale.start'])).toEqual([])
  })

  it('les liens et la revelation portent le texte amende', () => {
    expect(fr['nav.agents']).toBe('Agents')
    expect(en['nav.agents']).toBe('Agents')
    expect(fr['agents.reveal.hint']).toContain('regrets des cinq agents')
    expect(en['agents.reveal.hint']).toContain('regrets on your game')
    // Honnetete : la regle bayesienne decrit l'esperance predictive (B), pas la valeur M ; aucun contraste promis.
    expect(fr['agents.a.bayes.rule']).toContain('espérance prédictive')
    expect(fr['agents.why.bayes']).not.toContain('moyenne de chaque action')
    expect(fr['agents.avg.capped']).toContain('{m}')
    expect(params(fr['agents.avg.capped'])).toEqual(['m', 'n'])
    expect(params(en['agents.avg.capped'])).toEqual(['m', 'n'])
  })

  it('D-13 : aucun terme de conseil hors de « meilleure reponse au vrai J1 », en francais et en anglais', () => {
    const hits: string[] = []
    for (const key of [...phaseKeys('agents.'), ...phaseKeys('tour.')]) {
      for (const [lang, dict] of [['fr', fr], ['en', en]] as const) {
        const found = forbiddenOutsideOracle(dict[key])
        if (found.length > 0) hits.push(`${lang} ${key} : ${found.join(', ')}`)
      }
    }
    expect(hits).toEqual([])
    // La garde est vivante : l'oracle passe, tout le reste est vu.
    expect(forbiddenOutsideOracle('La meilleure action (oracle)')).toEqual(['meilleur'])
    expect(forbiddenOutsideOracle('la meilleure réponse au vrai J1 (oracle)')).toEqual([])
    expect(forbiddenOutsideOracle('the best response to the true P1')).toEqual([])
    expect(forbiddenOutsideOracle('the best action')).toEqual(['best'])
    expect(forbiddenOutsideOracle('la meilleure action et la meilleure réponse au vrai J1')).toEqual(['meilleur'])
    expect(forbiddenOutsideOracle('Ce n’est pas un conseil')).toEqual(['conseil'])
    expect(forbiddenOutsideOracle('this is not advice')).toEqual(['advice'])
    // L'expression de l'oracle n'est rendue que dans les cles de la liste blanche du regret (D-07).
    const oracleKeys = phaseKeys('agents.').filter((key) => ORACLE_EXPRESSIONS.some((e) => fr[key].includes(e) || en[key].includes(e)))
    expect(oracleKeys.sort()).toEqual(
      ['agents.oracle.label', 'agents.oracle.zero', 'agents.regret.alt', 'agents.regret.def', 'agents.regret.title'].sort(),
    )
  })

  it('U+00A0 dans les guillemets « … » et devant le pourcentage, en francais', () => {
    const ordinary = Object.entries(fr)
      .filter(([key]) => key.startsWith('agents.') || key.startsWith('tour.') || key === 'nav.agents')
      .filter(([, value]) => /« | »|\d %/.test(value))
      .map(([key]) => key)
    expect(ordinary).toEqual([])
    expect(Object.entries(fr).filter(([key]) => key.startsWith('agents.') && /«\u00a0.+\u00a0»/.test(fr[key as keyof typeof fr])).length).toBeGreaterThan(5)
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
