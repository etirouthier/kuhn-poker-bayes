import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { est, resetEstimation, setEstJ1Cursor } from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import Estimation from '../src/ui/Estimation.svelte'
import ProfilePicker from '../src/ui/ProfilePicker.svelte'
import SetupPanel from '../src/ui/SetupPanel.svelte'

// Sous-section #est-reglages (EST-01, WEB-05) : rendu serveur du panneau de reglages du module 2, et non-regression du
// selecteur de profil de la phase 1 apres l'extraction de ProfileGrid et CursorGrid.

const CARDS = ['V', 'D', 'R'] as const
/** Ordre du contrat (UI-SPEC) : bluffeur, passif, trop prudent, collant, Nash, libre. */
const PROFILE_ORDER = ['bluffeur', 'passif', 'trop_prudent', 'collant', 'nash', 'libre'] as const

const panel = (): string => render(SetupPanel).body

beforeEach(() => {
  resetEstimation()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  setLocale('fr')
})

/** Balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const testids = (markup: string): string[] => [...markup.matchAll(/data-testid="([^"]*)"/g)].map((m) => m[1]!)

describe('SetupPanel : bloc J1 (EST-01)', () => {
  it('rend la sous-section #est-reglages avec son titre et la phrase de J1', () => {
    const out = panel()
    expect(out).toContain('id="est-reglages"')
    expect(out).toContain(fr['est.setup.title'])
    expect(out).toContain(fr['est.j1.title'])
    expect(out).toContain(fr['est.j1.lead'])
  })

  it('rend six pastilles est-profile-* dans l\'ordre du contrat, trop prudent coche, une seule pastille cochee', () => {
    const out = panel()
    const ids = testids(out).filter((id) => id.startsWith('est-profile-'))
    expect(ids).toEqual(PROFILE_ORDER.map((p) => `est-profile-${p}`))
    for (const profile of PROFILE_ORDER) {
      const tag = tagOf(out, `est-profile-${profile}`)
      expect(tag).toContain('type="radio"')
      expect(tag).toContain('name="est-profile"')
      if (profile === 'trop_prudent') expect(tag).toContain('checked')
      else expect(tag).not.toContain('checked')
    }
    expect(out.match(/checked=""/g)).toHaveLength(1)
  })

  it('Nash porte « rien a exploiter » en texte dans sa pastille, et les autres pastilles rien', () => {
    const out = panel()
    expect(out.match(new RegExp(fr['est.j1.nash.tag'], 'g'))).toHaveLength(1)
    const nashLabel = /<label class="pill[^"]*"><input[^>]*data-testid="est-profile-nash"[^>]*\/>[\s\S]*?<\/label>/.exec(out)
    expect(nashLabel?.[0]).toContain(fr['est.j1.nash.tag'])
    const passifLabel = /<label class="pill[^"]*"><input[^>]*data-testid="est-profile-passif"[^>]*\/>[\s\S]*?<\/label>/.exec(out)
    expect(passifLabel?.[0]).not.toContain(fr['est.j1.nash.tag'])
  })

  it('affiche la phrase du profil actif (trop prudent) sous les pastilles', () => {
    expect(panel()).toContain(fr['profile.trop_prudent.why'])
  })

  it('rend six curseurs est-j1-* de 0 a 12 au pas de 1, aux valeurs du profil trop prudent', () => {
    const out = panel()
    for (const kind of ['bet', 'call'] as const) {
      for (const card of CARDS) {
        const tag = tagOf(out, `est-j1-${kind}-${card}`)
        expect(tag).toContain('type="range"')
        expect(tag).toContain('min="0"')
        expect(tag).toContain('max="12"')
        expect(tag).toContain('step="1"')
        expect(tag).toContain(`value="${est.j1[kind][card]}"`)
        expect(tag).toContain('aria-valuetext=')
      }
    }
    expect(testids(out).filter((id) => id.startsWith('est-j1-')).filter((id) => id !== 'est-j1-block')).toHaveLength(6)
  })

  it('libelle les curseurs avec les cles est.j1.bet et est.j1.call, dans les deux langues', () => {
    expect(panel()).toContain(fr['est.j1.bet'].replace('{name}', fr['card.V.name']))
    expect(panel()).toContain(fr['est.j1.call'].replace('{name}', fr['card.R.name']))
    setLocale('en')
    expect(panel()).toContain(en['est.j1.bet'].replace('{name}', en['card.V.name']))
  })

  it('aucun data-testid du module 2 ne commence par profile-, cursor- ni p2-', () => {
    for (const out of [panel(), render(Estimation).body]) {
      for (const id of testids(out)) {
        expect(id.startsWith('profile-'), id).toBe(false)
        expect(id.startsWith('cursor-'), id).toBe(false)
        expect(id.startsWith('p2-'), id).toBe(false)
      }
    }
  })
})

describe('Estimation : la comparaison suit un reglage de J1 (EST-01)', () => {
  it('lien #est-reglages en premier dans la navigation interne, et le panneau avant la comparaison', () => {
    const out = render(Estimation).body
    expect(out.indexOf('href="#est-reglages"')).toBeGreaterThan(-1)
    expect(out.indexOf('href="#est-reglages"')).toBeLessThan(out.indexOf('href="#est-comparaison"'))
    expect(out.indexOf('id="est-reglages"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="est-reglages"')).toBeLessThan(out.indexOf('id="est-comparaison"'))
  })

  it('toucher un curseur de J1 recalcule la table : theta_V vaut 1/2 et le profil devient libre', () => {
    expect(est.profile).toBe('trop_prudent')
    const before = /data-testid="est-cmp-theta_V-true"[^>]*data-value="([^"]*)"|data-value="([^"]*)"[^>]*data-testid="est-cmp-theta_V-true"/.exec(
      render(Estimation).body,
    )
    expect(before).not.toBeNull()
    setEstJ1Cursor('bet', 'V', 6)
    expect(est.profile).toBe('libre')
    const out = render(Estimation).body
    const tag = tagOf(out, 'est-cmp-theta_V-true')
    expect(tag).toContain('data-value="1/2"')
    // La pastille « Libre » est cochee et la phrase du profil libre est affichee.
    expect(tagOf(out, 'est-profile-libre')).toContain('checked')
    expect(tagOf(out, 'est-profile-trop_prudent')).not.toContain('checked')
    expect(out).toContain(fr['profile.libre.why'])
  })
})

describe('ProfilePicker de la phase 1 : rendu et data-testid inchanges apres l\'extraction (T-03-19)', () => {
  it('garde profile-nash en premier, les six pastilles, alpha et les six curseurs cursor-*', () => {
    const out = render(ProfilePicker).body
    const ids = testids(out)
    expect(ids.filter((id) => id.startsWith('profile-'))).toEqual([
      'profile-nash',
      'profile-bluffeur',
      'profile-passif',
      'profile-trop_prudent',
      'profile-collant',
      'profile-libre',
    ])
    expect(ids).toContain('alpha')
    expect(ids).toContain('hidden-probability')
    expect(ids.filter((id) => id.startsWith('cursor-'))).toEqual([
      'cursor-bet-V',
      'cursor-call-V',
      'cursor-bet-D',
      'cursor-call-D',
      'cursor-bet-R',
      'cursor-call-R',
    ])
    expect(tagOf(out, 'profile-nash')).toContain('name="profile"')
    expect(tagOf(out, 'profile-nash')).toContain('checked')
  })

  it('ne lit pas le store du module 2 : un reglage de J1 du module 2 ne bouge pas le selecteur', () => {
    const before = render(ProfilePicker).body
    setEstJ1Cursor('bet', 'V', 6)
    expect(render(ProfilePicker).body).toBe(before)
  })
})
