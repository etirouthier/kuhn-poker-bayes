import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { NASH_P2_CURSORS } from '../src/core/kuhn/presets'
import { HISTORY_SIZES } from '../src/core/learn/history'
import { DEFAULT_SEED } from '../src/core/rng'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  est,
  resetEstimation,
  setEstJ1Cursor,
  setEstP2Cursor,
  setEstSeed,
  setEstSize,
} from '../src/state/estimation.svelte'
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
    // Une seule pastille cochee dans le groupe de profils (le groupe du nombre de donnes a la sienne).
    const checkedProfiles = PROFILE_ORDER.filter((p) => tagOf(out, `est-profile-${p}`).includes('checked'))
    expect(checkedProfiles).toEqual(['trop_prudent'])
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

describe('SetupPanel : bloc J2, nombre de donnes, graine, avertissement (EST-01, WEB-05)', () => {
  it('rend six curseurs est-p2-* de 0 a 12, aux valeurs de Nash, et le bouton est-p2-nash', () => {
    const out = panel()
    for (const kind of ['call', 'bet'] as const) {
      for (const card of CARDS) {
        const tag = tagOf(out, `est-p2-${kind}-${card}`)
        expect(tag).toContain('type="range"')
        expect(tag).toContain('min="0"')
        expect(tag).toContain('max="12"')
        expect(tag).toContain('step="1"')
        expect(tag).toContain(`value="${NASH_P2_CURSORS[kind][card]}"`)
      }
    }
    expect(tagOf(out, 'est-p2-nash')).toContain('<button')
    expect(out).toContain(fr['est.j2.title'])
    expect(out).toContain(fr['est.j2.lead'])
  })

  it('affiche « Strategie de Nash » seulement quand J2 est Nash', () => {
    expect(panel()).toContain(fr['out.p2.isnash'])
    setEstP2Cursor('bet', 'D', 3)
    expect(panel()).not.toContain(fr['out.p2.isnash'])
    expect(tagOf(panel(), 'est-p2-bet-D')).toContain('value="3"')
  })

  it('rend cinq pastilles est-n-* dans l\'ordre de HISTORY_SIZES, 1 000 coche par defaut', () => {
    const out = panel()
    const ids = testids(out).filter((id) => id.startsWith('est-n-'))
    expect(ids).toEqual(HISTORY_SIZES.map((n) => `est-n-${n}`))
    expect(HISTORY_SIZES).toEqual([100, 300, 1000, 3000, 10000])
    for (const n of HISTORY_SIZES) {
      const tag = tagOf(out, `est-n-${n}`)
      expect(tag).toContain('type="radio"')
      expect(tag).toContain('name="est-n"')
      if (n === 1000) expect(tag).toContain('checked')
      else expect(tag).not.toContain('checked')
    }
    expect(out).toContain(fr['est.n.title'])
    setEstSize(10000)
    expect(tagOf(panel(), 'est-n-10000')).toContain('checked')
    expect(tagOf(panel(), 'est-n-1000')).not.toContain('checked')
  })

  it('rend le champ de graine est-seed (texte, numerique, 2026), son aide, et le bouton est-seed-new', () => {
    const out = panel()
    const tag = tagOf(out, 'est-seed')
    expect(tag).toContain('type="text"')
    expect(tag).toContain('inputmode="numeric"')
    expect(tag).toContain('autocomplete="off"')
    expect(tag).toContain('spellcheck="false"')
    expect(tag).toContain(`value="${DEFAULT_SEED}"`)
    expect(tag).toContain('aria-invalid="false"')
    expect(tag).toContain('aria-describedby="est-seed-hint"')
    expect(out).toContain(fr['est.seed.hint'])
    expect(out).toContain(fr['est.seed.new'])
    expect(tagOf(out, 'est-seed-new')).toContain('<button')
    // Le message d'erreur n'existe pas tant que rien n'a ete refuse.
    expect(out).not.toContain('est-seed-error')
  })

  it('l\'instance du module 2 de SeedField garde ses identifiants : id, aide, etiquette, bouton (refactor du plan 04-09)', () => {
    const out = panel()
    expect(tagOf(out, 'est-seed')).toContain('id="est-seed"')
    expect(out).toContain('id="est-seed-hint"')
    expect(out).toContain('for="est-seed"')
    expect(out).toContain(fr['est.seed.label'])
    expect(tagOf(out, 'est-seed-new')).toContain('class="draw')
    // L'instance du module 3 n'apparait pas dans le panneau du module 2, et le champ n'y est pas verrouille.
    expect(out).not.toContain('lv-seed')
    expect(tagOf(out, 'est-seed')).not.toContain('aria-disabled')
  })

  it('le champ de graine affiche la graine active du store', () => {
    setEstSeed(12345)
    expect(tagOf(panel(), 'est-seed')).toContain('value="12345"')
  })

  it('n\'affiche pas l\'avertissement « aucune donnee » au defaut', () => {
    expect(panel()).not.toContain('est-nodata-warn')
  })

  it('affiche l\'avertissement avec phi_V, phi_D, phi_R quand J2 ne mise jamais apres un check, sans couleur d\'alerte', () => {
    for (const card of CARDS) setEstP2Cursor('bet', card, 0)
    const out = panel()
    const tag = tagOf(out, 'est-nodata-warn')
    expect(tag).toContain('data-params="phi_V,phi_D,phi_R"')
    for (const id of ['phi_V', 'phi_D', 'phi_R']) expect(out).toContain(`data-testid="est-nodata-${id}"`)
    expect(out).toContain(fr['est.nodata.warn'].split('{params}')[0])
    expect(out).not.toContain('role="alert"')
    expect(out).not.toContain('est-nodata-theta')
  })

  it('avec J2 qui ne mise jamais apres un check, phi_V de l\'EM est « aucune donnee » et theta_V reste un flottant', () => {
    for (const card of CARDS) setEstP2Cursor('bet', card, 0)
    const out = render(Estimation).body
    expect(tagOf(out, 'est-cmp-phi_V-em')).toContain('data-kind="none"')
    expect(tagOf(out, 'est-cmp-theta_V-em')).toContain('data-kind="float"')
    expect(out).toContain('est-nodata-warn')
  })

  it('l\'avertissement disparait quand J2 redevient Nash', () => {
    for (const card of CARDS) setEstP2Cursor('bet', card, 0)
    expect(panel()).toContain('est-nodata-warn')
    for (const card of CARDS) setEstP2Cursor('bet', card, NASH_P2_CURSORS.bet[card])
    expect(panel()).not.toContain('est-nodata-warn')
  })

  it('suit la langue : textes de l\'anglais, memes data-testid', () => {
    const frIds = testids(panel())
    setLocale('en')
    const out = panel()
    expect(out).toContain(en['est.setup.title'])
    expect(out).toContain(en['est.seed.hint'])
    expect(testids(out)).toEqual(frIds)
  })
})
