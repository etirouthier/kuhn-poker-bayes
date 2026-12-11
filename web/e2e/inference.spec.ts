import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { STEP_DELAY_MS } from '../src/ui/anim/timing'

// Module 1, section #inference : l'elimination de variables pas a pas pour la situation du calculateur.
// Les textes sont importes des dictionnaires ; le test ne recopie aucune phrase. Les fractions viennent des fixtures ;
// seules les tailles de table, l'echelle des curseurs de J2, quelques positions de curseur de Nash et le total 1 de la loi jointe sont ecrits en dur.

// Table de tau_1 (somme de A2) lue dans la fixture exportee par la reference Python, pour la situation par defaut du
// calculateur : Nash, alpha = 1/6, Dame, mise. Ces fractions ne sont pas recopiees.
type TableFixture = { vars: string[]; cells: string[] }
const eliminationFixture = JSON.parse(
  readFileSync(new URL('../tests/fixtures/elimination.json', import.meta.url), 'utf-8'),
) as { cases: { name: string; orders: Record<string, { steps: { eliminate: string; result: TableFixture }[] }> }[] }
const tau1: TableFixture = eliminationFixture.cases
  .find((c) => c.name === 'nash_alpha_1_6_D_mise')!
  .orders['A2,A3']!.steps.find((step) => step.eliminate === 'A2')!.result
const tau1Mass = tau1.cells.reduce((sum, cell) => sum.add(Rational.parse(cell)), Rational.ZERO).toString()
const tau1NonZero = tau1.cells.filter((cell) => !Rational.parse(cell).isZero()).length

// Elimination de A2 puis A3 : depart, evidence, (multiplier, sommer) x 2, combiner, normaliser.
const PRESSES_TO_NORMALISE = 7

async function openAtStart(page: Page) {
  await page.goto('./')
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '0')
}

test('la navigation globale mene a #inference, apres le calculateur', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['nav.inference'], exact: true })
  await expect(link).toHaveAttribute('href', '#inference')
  await link.click()
  await expect(page).toHaveURL(/#inference$/)
  await expect(page.locator('#inference')).toBeVisible()
  const order = await page.locator('main').evaluate((main) => {
    const ids = ['calculateur', 'inference']
    return ids.map((id) => {
      const el = main.querySelector(`#${id}`)
      return el === null ? -1 : Array.prototype.indexOf.call(main.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1])
})

test('le recapitulatif reprend la carte, l\'action et le profil du calculateur', async ({ page }) => {
  await page.goto('./')
  const recap = page.getByTestId('inf-recap')
  await expect(recap).toContainText(fr['card.D.name'])
  await expect(recap).toContainText(fr['action.mise'])
  await expect(recap).toContainText(fr['profile.nash.name'])

  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  await expect(recap).toContainText(fr['card.R.name'])
  await expect(recap).toContainText(fr['action.check'])
  await expect(recap.getByRole('link', { name: fr['inf.recap.change'], exact: true })).toHaveAttribute(
    'href',
    '#calculateur',
  )
})

test('a l\'ouverture : premiere etape, Precedent aria-disabled sans attribut disabled', async ({ page }) => {
  await openAtStart(page)
  await expect(page.getByTestId('ve-caption')).toContainText(fr['ve.s.start.t'])
  const prev = page.getByTestId('ve-prev')
  await expect(prev).toHaveAttribute('aria-disabled', 'true')
  await expect(prev).not.toHaveAttribute('disabled', /.*/)
  await expect(page.getByTestId('ve-next')).not.toHaveAttribute('aria-disabled', /.*/)
})

test('sept appuis sur Suivant mènent à « Normaliser » ; Suivant garde le focus et annonce la fin ; Reinitialiser revient', async ({
  page,
}) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < PRESSES_TO_NORMALISE; i += 1) await next.click()

  const caption = page.getByTestId('ve-caption')
  await expect(caption).toHaveAttribute('data-kind', 'normalise')
  await expect(caption).toContainText(fr['ve.s.normalise.t'])
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(next).not.toHaveAttribute('disabled', /.*/)
  await expect(next).toBeFocused()

  // Playwright tient aria-disabled pour « desactive » : l'appui a la borne est force, comme le ferait un clavier.
  await next.click({ force: true })
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.at.end'])
  await expect(caption).toHaveAttribute('data-kind', 'normalise')
  await expect(next).toBeFocused()

  await page.getByTestId('ve-prev').click()
  await expect(caption).not.toHaveAttribute('data-kind', 'normalise')
  await expect(page.getByTestId('ve-status')).toHaveText('')

  await page.getByTestId('ve-reset').click()
  await expect(caption).toHaveAttribute('data-step', '0')
  await expect(caption).toContainText(fr['ve.s.start.t'])
  await expect(page.getByTestId('ve-prev')).toHaveAttribute('aria-disabled', 'true')

  await page.getByTestId('ve-prev').click({ force: true })
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.at.start'])
})

test('observation impossible : la derniere etape est « Normalisation refusee », sans posterior ni NaN', async ({
  page,
}) => {
  await openAtStart(page)
  // J1 ne mise jamais avec le Valet ni la Dame, J2 a le Roi et voit une mise.
  await page.getByTestId('cursor-bet-V').fill('0')
  await page.getByTestId('cursor-bet-D').fill('0')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-mise').click()

  const next = page.getByTestId('ve-next')
  for (let i = 0; i < PRESSES_TO_NORMALISE; i += 1) await next.click()

  const caption = page.getByTestId('ve-caption')
  await expect(caption).toHaveAttribute('data-kind', 'impossible')
  await expect(caption).toContainText(fr['ve.s.impossible.t'])
  await expect(caption).toContainText(fr['ve.s.impossible.c'])
  await expect(page.locator('#inference')).not.toContainText('NaN')
  await expect(next).toHaveAttribute('aria-disabled', 'true')
})

test('la bascule de langue garde l\'etape courante et traduit son titre', async ({ page }) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < PRESSES_TO_NORMALISE; i += 1) await next.click()
  const caption = page.getByTestId('ve-caption')
  const step = await caption.getAttribute('data-step')
  await expect(caption).toContainText(fr['ve.s.normalise.t'])

  await page.getByTestId('lang-toggle').click()
  await expect(caption).toHaveAttribute('data-step', step ?? '')
  await expect(caption).toContainText(en['ve.s.normalise.t'])
  await expect(page.getByRole('heading', { name: en['inf.title'], exact: true })).toBeVisible()
})

// Lecteur complet (WEB-06) : lecture automatique, pause, vitesse, curseur d'etape, remise a zero automatique.
// Delai maximal d'une lecture de sept etapes a vitesse rapide, marge comprise.
const PLAYBACK_TIMEOUT_MS = 20_000

test('a l\'ouverture, aucune lecture automatique : etape 0 et pause apres un tick de la vitesse normale', async ({
  page,
}) => {
  await openAtStart(page)
  const controls = page.getByTestId('ve-controls')
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(controls).toHaveAttribute('data-speed', 'normal')
  await page.waitForTimeout(STEP_DELAY_MS.normal + 500)
  await expect(controls).toHaveAttribute('data-step', '0')
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ve-play')).toHaveText(fr['ctl.play'])
})

test('lecture rapide : la lecture s\'arrete d\'elle-meme a la derniere etape et le bouton devient « Rejouer »', async ({
  page,
}) => {
  await openAtStart(page)
  await page.getByTestId('ve-speed-fast').check()
  const controls = page.getByTestId('ve-controls')
  await expect(controls).toHaveAttribute('data-speed', 'fast')

  const play = page.getByTestId('ve-play')
  await play.click()
  await expect(controls).toHaveAttribute('data-step', String(PRESSES_TO_NORMALISE), {
    timeout: PLAYBACK_TIMEOUT_MS,
  })
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(play).toHaveText(fr['ctl.replay'])
  await expect(page.getByTestId('ve-next')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByTestId('ve-next')).not.toHaveAttribute('disabled', /.*/)

  // Rejouer : retour a l'etape 0 puis lecture.
  await play.click()
  await expect(controls).toHaveAttribute('data-playing', 'true')
  await expect(controls).toHaveAttribute('data-step', String(PRESSES_TO_NORMALISE), {
    timeout: PLAYBACK_TIMEOUT_MS,
  })
})

test('Pause arrete la lecture ; Suivant pendant la lecture la met en pause', async ({ page }) => {
  await openAtStart(page)
  const controls = page.getByTestId('ve-controls')
  const play = page.getByTestId('ve-play')

  await play.click()
  await expect(controls).toHaveAttribute('data-playing', 'true')
  await expect(play).toHaveText(fr['ctl.pause'])
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('aria-live', 'off')
  await play.click()
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.state.paused'])
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('aria-live', 'polite')

  await play.click()
  await expect(controls).toHaveAttribute('data-playing', 'true')
  await page.getByTestId('ve-next').click()
  await expect(controls).toHaveAttribute('data-playing', 'false')
})

test('la touche Fin sur le curseur d\'etape mene a la derniere etape', async ({ page }) => {
  await openAtStart(page)
  const scrub = page.getByTestId('ve-scrub')
  await scrub.focus()
  await page.keyboard.press('End')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', String(PRESSES_TO_NORMALISE))
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-kind', 'normalise')
  await page.keyboard.press('Home')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '0')
})

test('deux appuis clavier (Entree) sur Suivant focalise donnent l\'etape 2', async ({ page }) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  await next.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '2')
  await expect(next).toBeFocused()
})

test('changer la carte de J2 apres deux pas remet l\'animation a l\'etape 0 et l\'annonce', async ({ page }) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  await next.click()
  await next.click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '2')

  await page.getByTestId('c2-R').click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.reset.auto'])
})

// Mouvement (WEB-08) : sans reduction, la mention est absente ; avec reduction systeme, elle s'affiche une fois
// et tous les controles, lecture automatique comprise, restent disponibles.
test('sans reduction du mouvement : data-motion="full" et aucune mention', async ({ page }) => {
  await openAtStart(page)
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-motion', 'full')
  await expect(page.locator('#inf-elimination')).toHaveAttribute('data-motion', 'full')
  await expect(page.locator('#inf-elimination').getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(0)
})

test.describe('mouvement reduit', () => {
  test.use({ reducedMotion: 'reduce' })

  test('data-motion="reduced", mention affichee une fois, lecture rapide jusqu\'a la derniere etape', async ({
    page,
  }) => {
    await openAtStart(page)
    const controls = page.getByTestId('ve-controls')
    await expect(controls).toHaveAttribute('data-motion', 'reduced')
    await expect(page.locator('#inf-elimination')).toHaveAttribute('data-motion', 'reduced')
    await expect(page.locator('#inf-elimination').getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(1)

    await page.getByTestId('ve-speed-fast').check()
    await page.getByTestId('ve-play').click()
    await expect(controls).toHaveAttribute('data-step', String(PRESSES_TO_NORMALISE), {
      timeout: PLAYBACK_TIMEOUT_MS,
    })
    await expect(controls).toHaveAttribute('data-playing', 'false')
    await expect(page.getByTestId('ve-play')).toHaveText(fr['ctl.replay'])
    await expect(page.locator('#inf-elimination').getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(1)
  })
})

test('la bascule de langue garde l\'etape, la vitesse et l\'etat de lecture', async ({ page }) => {
  await openAtStart(page)
  await page.getByTestId('ve-speed-slow').check()
  const next = page.getByTestId('ve-next')
  await next.click()
  await next.click()
  await next.click()
  const controls = page.getByTestId('ve-controls')
  await expect(controls).toHaveAttribute('data-step', '3')

  await page.getByTestId('lang-toggle').click()
  await expect(controls).toHaveAttribute('data-step', '3')
  await expect(controls).toHaveAttribute('data-speed', 'slow')
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ve-play')).toHaveText(en['ctl.play'])
})

// Figure animee du reseau (INF-04, WEB-08) : l'etat de chaque noeud vient du frame de l'etape courante.
test('la figure animee montre l\'etat de chaque noeud : A2 en cours a la somme, puis elimine', async ({ page }) => {
  await openAtStart(page)
  await expect(page.getByTestId('ve-figure')).toBeVisible()
  await expect(page.getByTestId('ve-figure')).toHaveAttribute('role', 'img')
  for (const v of ['C1', 'C2', 'A1', 'A2', 'A3']) await expect(page.getByTestId(`ve-node-${v}`)).toBeVisible()

  // Etape 0 : rien n'est observe, C1 est la requete.
  await expect(page.getByTestId('ve-node-C1')).toHaveAttribute('data-state', 'query')
  await expect(page.getByTestId('ve-node-A2')).toHaveAttribute('data-state', 'idle')

  // Trois appuis : etape « Sommer (eliminer A2) » (ordre topologique A2, A3).
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < 3; i += 1) await next.click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-kind', 'sum')
  await expect(page.getByTestId('ve-node-A2')).toHaveAttribute('data-state', 'active')
  await expect(page.getByTestId('ve-node-C2')).toHaveAttribute('data-state', 'observed')
  await expect(page.getByTestId('ve-node-A1')).toHaveAttribute('data-state', 'observed')
  await expect(page.getByTestId('ve-legend-active')).toContainText(fr['fig.state.active'])

  // Une etape plus loin : A2 est elimine, A3 prend la main.
  await next.click()
  await expect(page.getByTestId('ve-node-A2')).toHaveAttribute('data-state', 'eliminated')
  await expect(page.getByTestId('ve-node-A3')).toHaveAttribute('data-state', 'active')
  await expect(page.getByTestId('ve-legend-eliminated')).toContainText(fr['fig.state.eliminated'])
})

test('la figure animee suit la langue et son nom accessible vient de la legende d\'etape', async ({ page }) => {
  await openAtStart(page)
  await expect(page.getByTestId('ve-figure')).toHaveAttribute('aria-labelledby', 've-caption-title')
  await expect(page.locator('#ve-caption-title')).toHaveText(fr['ve.s.start.t'])
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('#ve-caption-title')).toHaveText(en['ve.s.start.t'])
  await expect(page.getByTestId('ve-legend')).toContainText(en['fig.legend.title'])
})

test('les deux figures cohabitent : marqueurs et data-testid uniques, lien de #reseau vers #inference', async ({
  page,
}) => {
  await page.goto('./')
  await expect(page.locator('#ve-arrow')).toHaveCount(1)
  await expect(page.locator('#net-arrow')).toHaveCount(1)
  await expect(page.getByTestId('network-figure')).toHaveCount(1)
  await expect(page.getByTestId('ve-figure')).toHaveCount(1)
  await expect(page.getByTestId('node-A2')).toHaveCount(1)
  await expect(page.getByTestId('ve-node-A2')).toHaveCount(1)

  const link = page.locator('#reseau').getByRole('link', { name: fr['net.more'], exact: true })
  await expect(link).toHaveAttribute('href', '#inference')
  await link.click()
  await expect(page).toHaveURL(/#inference$/)
})

// Flux sur les arcs (INF-04, WEB-08) : l'arc A2-A3 circule a la somme de A2, puis revient au repos.
test('l\'arc A2-A3 est en flux a la somme de A2 puis revient au repos ; le marqueur de flux est unique', async ({
  page,
}) => {
  await openAtStart(page)
  const edge = page.getByTestId('ve-figure').locator('[data-edge="A2-A3"]')
  await expect(edge).toHaveAttribute('data-state', 'idle')

  const next = page.getByTestId('ve-next')
  for (let i = 0; i < 3; i += 1) await next.click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-kind', 'sum')
  await expect(edge).toHaveAttribute('data-state', 'flow')
  await expect(page.getByTestId('ve-figure').locator('[data-edge="A2-A3"][data-state="flow"]')).toHaveCount(1)
  await expect(edge).toHaveAttribute('data-flow', 'forward')
  await expect(page.getByTestId('ve-legend-arc-flow')).toContainText(fr['fig.arc.flow'])

  // Une etape plus loin (gather de A3, un seul facteur) : A2-A3 n'est plus dans le calcul.
  await next.click()
  await expect(edge).toHaveAttribute('data-state', 'idle')
  await expect(page.locator('#ve-arrow-flow')).toHaveCount(1)
})

// Etagere des facteurs (INF-04) : les facteurs vivants de chaque etape, avec leur type et leur role en texte.
test('l\'etagere des facteurs suit la trace : tau_1 est cree a la somme de A2 puis disparait', async ({ page }) => {
  await openAtStart(page)
  await expect(page.getByTestId('ve-shelf')).toBeVisible()
  await expect(page.getByTestId('ve-chip-f_C1')).toBeVisible()
  await expect(page.getByTestId('ve-chip-f_C1')).toHaveAttribute('data-kind', 'cpd')

  // Trois appuis : etape « Sommer (eliminer A2) », tau_1 vient d'etre cree.
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < 3; i += 1) await next.click()
  await expect(page.getByTestId('ve-chip-tau_1')).toContainText(fr['fac.role.created'])
  await expect(page.getByTestId('ve-chip-tau_1')).toHaveAttribute('data-kind', 'raw')

  // Deux appuis plus loin (somme de A3) : tau_1 est consomme, il n'est plus sur l'etagere.
  for (let i = 0; i < 2; i += 1) await next.click()
  await expect(page.getByTestId('ve-chip-tau_1')).toHaveCount(0)
})

// Bulle d'un facteur (INF-04, « chaque facteur consultable au clic ») : table de la trace, type, fermeture.
const SUM_A2_PRESSES = 3

async function openTau1(page: Page) {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < SUM_A2_PRESSES; i += 1) await next.click()
  const chip = page.getByTestId('ve-chip-tau_1')
  await chip.click()
  return { next, chip, bubble: page.getByTestId('ve-bubble') }
}

test('un clic sur tau_1 ouvre sa bulle : masse brute, masse totale de la reference, cases non nulles puis toutes', async ({
  page,
}) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < SUM_A2_PRESSES; i += 1) await next.click()
  const chip = page.getByTestId('ve-chip-tau_1')
  await expect(chip).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)

  await chip.click()
  const bubble = page.getByTestId('ve-bubble')
  await expect(bubble).toBeVisible()
  await expect(chip).toHaveAttribute('aria-expanded', 'true')
  await expect(bubble).toContainText(fr['fac.kind.raw'])
  await expect(bubble).toContainText(fr['fac.kind.raw.note'])
  await expect(bubble).not.toContainText(fr['fac.kind.dist'])
  await expect(bubble.getByTestId('ve-bubble-total').locator('[data-value]')).toHaveAttribute('data-value', tau1Mass)

  const rows = bubble.locator('tbody tr')
  await expect(rows).toHaveCount(tau1NonZero)
  await bubble.getByRole('button', { name: fr['fac.bubble.showzeros'], exact: true }).click()
  await expect(rows).toHaveCount(tau1.cells.length)
  await expect(bubble.getByRole('button', { name: fr['fac.bubble.hidezeros'], exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(page.locator('#inference')).not.toContainText('NaN')
})

test('un clic sur un autre facteur remplace la bulle, un clic sur le facteur ouvert la ferme', async ({ page }) => {
  const { chip, bubble } = await openTau1(page)
  await expect(bubble).toHaveAttribute('data-factor', 'tau_1')
  await page.getByTestId('ve-chip-f_C1').click()
  await expect(bubble).toHaveAttribute('data-factor', 'f_C1')
  await expect(bubble).toContainText(fr['fac.kind.cpd.note'])
  await expect(bubble).toContainText(fr['fac.bubble.constant'])
  await expect(page.getByTestId('ve-bubble')).toHaveCount(1)

  await page.getByTestId('ve-chip-f_C1').click()
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(page.getByTestId('ve-chip-f_C1')).toBeFocused()
  await expect(chip).toHaveAttribute('aria-expanded', 'false')
})

test('Echap ferme la bulle depuis la bulle et rend le focus au bouton du facteur', async ({ page }) => {
  const { chip, bubble } = await openTau1(page)
  await bubble.getByRole('button', { name: fr['fac.bubble.showzeros'], exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(chip).toBeFocused()
  await expect(chip).toHaveAttribute('aria-expanded', 'false')
})

test('le bouton Fermer ferme la bulle et rend le focus au bouton du facteur', async ({ page }) => {
  const { chip, bubble } = await openTau1(page)
  await bubble.getByRole('button', { name: fr['fac.bubble.close'], exact: true }).click()
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(chip).toBeFocused()
})

test('la bulle reste ouverte tant que tau_1 existe, puis se ferme quand il est consomme et l\'annonce', async ({ page }) => {
  const { next, bubble } = await openTau1(page)
  // Multiplication de A3 : tau_1 est encore sur l'etagere.
  await next.click()
  await expect(page.getByTestId('ve-chip-tau_1')).toHaveCount(1)
  await expect(bubble).toBeVisible()
  await expect(page.getByTestId('ve-bubble-status')).toHaveText('')

  // Somme de A3 : tau_1 est consomme.
  await next.click()
  await expect(page.getByTestId('ve-chip-tau_1')).toHaveCount(0)
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(page.getByTestId('ve-bubble-status')).toHaveText(fr['fac.bubble.gone'])
})

test('au clavier seul : Tab jusqu\'a un facteur, Entree ouvre la bulle, Echap la ferme', async ({ page }) => {
  await openAtStart(page)
  await page.getByTestId('ve-next').focus()
  let focused = ''
  for (let i = 0; i < 40 && !focused.startsWith('ve-chip-'); i += 1) {
    await page.keyboard.press('Tab')
    focused = (await page.locator(':focus').getAttribute('data-testid')) ?? ''
  }
  expect(focused).toMatch(/^ve-chip-/)
  const chip = page.getByTestId(focused)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('ve-bubble')).toBeVisible()
  await expect(chip).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(chip).toBeFocused()
})

test('survoler un facteur met sa portee en evidence sur la figure, la sortie l\'efface', async ({ page }) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < SUM_A2_PRESSES; i += 1) await next.click()
  const marks = page.getByTestId('ve-figure').locator('[data-highlight="true"]')
  await expect(marks).toHaveCount(0)

  await page.getByTestId('ve-chip-tau_1').hover()
  await expect(marks).toHaveCount(tau1.vars.length)
  for (const v of tau1.vars) {
    await expect(page.getByTestId(`ve-node-${v}`).locator('[data-highlight="true"]')).toHaveCount(1)
  }

  await page.mouse.move(0, 0)
  await expect(marks).toHaveCount(0)
})

test('changer la situation ferme la bulle', async ({ page }) => {
  const { bubble } = await openTau1(page)
  await expect(bubble).toBeVisible()
  await page.getByTestId('c2-R').click()
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '0')
})

// Ordre d'elimination et tailles (INF-05). Les tailles entieres sont fixees par les domaines et l'evidence, donc
// identiques pour la situation par defaut : (36, 48) pour A2 puis A3, (36, 27) pour A3 puis A2 (testees aussi par
// tests/order.test.ts sur les 66 situations). Les textes viennent des dictionnaires.
const cells = (size: number): string => fr['ve.sizes.cells'].replace('{size}', String(size))
const fill = (text: string, params: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole)

test('la comparaison des ordres : « plus econome » sur l\'ordre inverse seulement, avec les tailles du moteur', async ({
  page,
}) => {
  await openAtStart(page)
  const sizes = page.getByTestId('ve-sizes')
  await expect(sizes).toBeVisible()
  const topo = sizes.getByTestId('ve-sizes-row-topo')
  const inverse = sizes.getByTestId('ve-sizes-row-inverse')
  await expect(inverse).toContainText(fr['ve.sizes.best'])
  await expect(topo).not.toContainText(fr['ve.sizes.best'])
  await expect(topo).toContainText(cells(36))
  await expect(topo).toContainText(cells(48))
  await expect(inverse).toContainText(cells(36))
  await expect(inverse).toContainText(cells(27))
  await expect(topo).toContainText(fr['ve.sizes.current'])
  await expect(sizes.getByTestId('ve-sizes-tie')).toHaveCount(0)
  await expect(sizes.locator('[data-testid^="ve-sizes-row-"]')).toHaveCount(2)
})

test('choisir l\'ordre inverse remet l\'animation a l\'etape 0, en pause, et l\'annonce', async ({ page }) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  await next.click()
  await next.click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '2')

  await page.getByTestId('ve-order-inverse').check()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.reset.auto'])
  await expect(page.getByTestId('ve-order-current')).toContainText('A3 → A2')
  await expect(page.getByTestId('ve-sizes-row-inverse')).toContainText(fr['ve.sizes.current'])
  // A3 est elimine en premier : un seul facteur le contient, donc aucun produit, et le facteur somme est celui de 36 cases.
  const first = page.getByTestId('ve-sizes-product-A3')
  await expect(first).toContainText(fr['ve.sizes.none'])
  await expect(first).toContainText(cells(36))
})

test('avec l\'ordre inverse, la somme de A2 (cinq appuis) n\'a aucun arc en flux', async ({ page }) => {
  await openAtStart(page)
  await page.getByTestId('ve-order-inverse').check()
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < 5; i += 1) await next.click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '5')
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-kind', 'sum')
  await expect(page.getByTestId('ve-sizes-step-A2')).toHaveAttribute('aria-current', 'step')
  await expect(page.getByTestId('ve-figure').locator('[data-state="flow"]')).toHaveCount(0)
})

test('l\'ordre libre part de l\'ordre actif ; monter en tete et descendre en queue annoncent la borne', async ({
  page,
}) => {
  await openAtStart(page)
  await page.getByTestId('ve-order-inverse').check()
  await page.getByTestId('ve-order-libre').check()
  const items = page.getByTestId('ve-order-list').locator('.var')
  await expect(items).toHaveText(['A3', 'A2'])

  const up = page.getByTestId('ve-order-up-A3')
  await expect(up).toHaveAttribute('aria-disabled', 'true')
  await expect(up).not.toHaveAttribute('disabled', /.*/)
  await up.click({ force: true }) // aria-disabled : Playwright attendrait un etat actif
  await expect(page.getByTestId('ve-order-status')).toHaveText(fill(fr['ve.order.at.top'], { v: 'A3' }))
  await expect(items).toHaveText(['A3', 'A2'])

  const bottom = page.getByTestId('ve-order-down-A2')
  await expect(bottom).toHaveAttribute('aria-disabled', 'true')
  await bottom.click({ force: true })
  await expect(page.getByTestId('ve-order-status')).toHaveText(fill(fr['ve.order.at.bottom'], { v: 'A2' }))
})

test('descendre A3 donne A2 puis A3, annonce la position, remet l\'animation a zero et garde deux lignes de comparaison', async ({
  page,
}) => {
  await openAtStart(page)
  await page.getByTestId('ve-order-inverse').check()
  await page.getByTestId('ve-order-libre').check()
  const next = page.getByTestId('ve-next')
  await next.click()
  await next.click()
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '2')

  await page.getByTestId('ve-order-down-A3').click()
  await expect(page.getByTestId('ve-order-list').locator('.var')).toHaveText(['A2', 'A3'])
  await expect(page.getByTestId('ve-order-status')).toHaveText(fill(fr['ve.order.moved'], { v: 'A3', rank: '2' }))
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ve-order-current')).toContainText('A2 → A3')
  await expect(page.getByTestId('ve-sizes').locator('[data-testid^="ve-sizes-row-"]')).toHaveCount(2)
  await expect(page.getByTestId('ve-sizes-row-topo')).toContainText(fr['ve.sizes.current'])
})

test('un changement d\'ordre ferme la bulle ouverte', async ({ page }) => {
  const { bubble } = await openTau1(page)
  await expect(bubble).toBeVisible()
  await page.getByTestId('ve-order-inverse').check()
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
})

// ---- Arbre de cliques (INF-06, WEB-06) ------------------------------------------------------------------------
// Messages bruts de la fixture de la reference Python : mu_{2->1} de la situation par defaut, 24 cases a 1, masse 24.
const mu21 = (
  eliminationFixture as unknown as { cases: { name: string; cliques: Record<string, TableFixture> }[] }
).cases
  .find((c) => c.name === 'nash_alpha_1_6_D_mise')!
  .cliques['mu_2_1']!
const mu21Mass = mu21.cells.reduce((sum, cell) => sum.add(Rational.parse(cell)), Rational.ZERO).toString()

// Depart, message 1 -> 2, absorption par 2, message 2 -> 1, absorption par 1 (coherence), lecture, normalisation.
const CT_PRESSES_TO_FLOW_1_2 = 1
const CT_PRESSES_TO_CALIBRATED = 4
const CT_PRESSES_TO_END = 6

async function openCliquesAtStart(page: Page) {
  await page.goto('./')
  await expect(page.getByTestId('ct-caption')).toHaveAttribute('data-step', '0')
}

async function pressCt(page: Page, times: number) {
  const next = page.getByTestId('ct-next')
  for (let i = 0; i < times; i += 1) await next.click()
}

test('le lien « Cliques » de la navigation du module mene a #inf-cliques', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['inf.nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['inf.nav.cliques'], exact: true })
  await expect(link).toHaveAttribute('href', '#inf-cliques')
  await link.click()
  await expect(page).toHaveURL(/#inf-cliques$/)
  await expect(page.locator('#inf-cliques')).toBeVisible()
  await expect(page.getByRole('heading', { name: fr['ct.title'], exact: true })).toBeVisible()
})

test('a l\'ouverture : arbre de cliques a l\'etape 0, en pause, figure nommee par la legende d\'etape', async ({ page }) => {
  await openCliquesAtStart(page)
  await expect(page.getByTestId('ct-caption')).toContainText(fr['ct.s.start.t'])
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ct-prev')).toHaveAttribute('aria-disabled', 'true')
  const figure = page.getByTestId('ct-figure')
  await expect(figure).toHaveAttribute('role', 'img')
  await expect(figure).toHaveAttribute('aria-labelledby', 'ct-caption-title')
  for (const id of ['ct-clique-1', 'ct-clique-2', 'ct-separator', 'ct-msg-1-2', 'ct-msg-2-1']) {
    await expect(page.getByTestId(id)).toBeVisible()
  }
  await expect(page.locator('#ct-arrow')).toHaveCount(1)
  await expect(page.locator('#ct-arrow-flow')).toHaveCount(1)
})

test('un appui sur Suivant envoie le message 1-2 ; l\'elimination n\'a pas bouge', async ({ page }) => {
  await openCliquesAtStart(page)
  await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'idle')
  await pressCt(page, CT_PRESSES_TO_FLOW_1_2)
  await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'flow')
  await expect(page.getByTestId('ct-msg-2-1')).toHaveAttribute('data-state', 'idle')
  await expect(page.getByTestId('ct-clique-1')).toHaveAttribute('data-state', 'send')
  await expect(page.getByTestId('ct-clique-1')).toContainText(fr['ct.box.send'])
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '0')
})

test('a l\'absorption par la clique 1, les cliques sont coherentes : mention, boites et mots, calcules par le moteur', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await pressCt(page, CT_PRESSES_TO_CALIBRATED - 1)
  await expect(page.getByTestId('ct-caption')).not.toContainText(fr['ct.s.calibrated'])
  await expect(page.getByTestId('ct-clique-1')).not.toHaveAttribute('data-state', 'calibrated')

  await pressCt(page, 1)
  await expect(page.getByTestId('ct-caption')).toHaveAttribute('data-kind', 'absorb')
  await expect(page.getByTestId('ct-caption')).toContainText(fr['ct.s.calibrated'])
  for (const id of ['ct-clique-1', 'ct-clique-2']) {
    await expect(page.getByTestId(id)).toHaveAttribute('data-state', 'calibrated')
    await expect(page.getByTestId(id)).toContainText(fr['ct.box.calibrated'])
  }
  await expect(page.getByTestId('ct-separator')).toHaveAttribute('data-state', 'calibrated')
  await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'done')
  await expect(page.getByTestId('ct-msg-2-1')).toHaveAttribute('data-state', 'done')
})

test('un message est une table brute : sa bulle montre « non normalise », la note et la masse totale de la reference', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await pressCt(page, CT_PRESSES_TO_CALIBRATED)
  const chip = page.getByTestId('ct-chip-mu_2_1')
  await expect(chip).toHaveAttribute('data-kind', 'raw')
  await chip.click()

  const bubble = page.getByTestId('ct-bubble')
  await expect(bubble).toBeVisible()
  await expect(bubble).toHaveAttribute('data-factor', 'mu_2_1')
  await expect(bubble).toContainText(fr['fac.kind.raw'])
  await expect(bubble).toContainText(fr['fac.kind.raw.note'])
  await expect(bubble).not.toContainText(fr['fac.kind.dist'])
  await expect(bubble.getByTestId('ct-bubble-total').locator('[data-value]')).toHaveAttribute('data-value', mu21Mass)
  // La bulle de l'elimination n'est pas touchee.
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)

  await page.keyboard.press('Escape')
  await expect(page.getByTestId('ct-bubble')).toHaveCount(0)
  await expect(chip).toBeFocused()
  await expect(page.locator('#inference')).not.toContainText('NaN')
})

test('la bulle d\'un message se ferme et l\'annonce quand le message n\'est plus sur l\'etagere', async ({ page }) => {
  await openCliquesAtStart(page)
  await pressCt(page, CT_PRESSES_TO_FLOW_1_2)
  await page.getByTestId('ct-chip-mu_1_2').click()
  await expect(page.getByTestId('ct-bubble')).toBeVisible()
  await expect(page.getByTestId('ct-bubble-status')).toHaveText('')

  // Lecture de C1 : il ne reste que la croyance et la masse sur l'etagere.
  await pressCt(page, CT_PRESSES_TO_END - CT_PRESSES_TO_FLOW_1_2 - 1)
  await expect(page.getByTestId('ct-chip-mu_1_2')).toHaveCount(0)
  await expect(page.getByTestId('ct-bubble')).toHaveCount(0)
  await expect(page.getByTestId('ct-bubble-status')).toHaveText(fr['fac.bubble.gone'])
})

test('lecture rapide : l\'arbre s\'arrete de lui-meme a la derniere etape et le bouton devient « Rejouer »', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await page.getByTestId('ct-speed-fast').check()
  const controls = page.getByTestId('ct-controls')
  await expect(controls).toHaveAttribute('data-speed', 'fast')
  await page.getByTestId('ct-play').click()
  await expect(controls).toHaveAttribute('data-step', String(CT_PRESSES_TO_END), { timeout: PLAYBACK_TIMEOUT_MS })
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ct-play')).toHaveText(fr['ctl.replay'])
  await expect(page.getByTestId('ct-caption')).toHaveAttribute('data-kind', 'normalise')
  await expect(page.getByTestId('ct-next')).toHaveAttribute('aria-disabled', 'true')
  // Le lecteur de l'elimination n'a pas bouge.
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-speed', 'normal')
})

test('observation impossible : l\'arbre se termine par « Normalisation refusee », sans posterior ni NaN', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await page.getByTestId('cursor-bet-V').fill('0')
  await page.getByTestId('cursor-bet-D').fill('0')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-mise').click()

  await pressCt(page, CT_PRESSES_TO_END)
  const caption = page.getByTestId('ct-caption')
  await expect(caption).toHaveAttribute('data-kind', 'impossible')
  await expect(caption).toContainText(fr['ve.s.impossible.t'])
  await expect(caption).toContainText(fr['ct.s.impossible.c'])
  await expect(page.getByTestId('ct-next')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('#inf-cliques')).not.toContainText('NaN')
  await expect(page.locator('#inf-cliques')).not.toContainText(fr['ct.s.normalise.t'])
})

test('changer la carte de J2 remet l\'arbre a l\'etape 0, en pause, et l\'annonce', async ({ page }) => {
  await openCliquesAtStart(page)
  await pressCt(page, 2)
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '2')
  await page.getByTestId('c2-R').click()
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ct-status')).toHaveText(fr['ctl.reset.auto'])
})

test('les deux lecteurs sont independants : changer l\'ordre d\'elimination ne remet pas l\'arbre a zero', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await page.getByTestId('ve-next').click()
  await page.getByTestId('ve-next').click()
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '2')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '0')

  await pressCt(page, 3)
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '3')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '2')

  await page.getByTestId('ve-order-inverse').check()
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '3')
})

test('la bascule de langue garde l\'etape de l\'arbre et traduit sa legende et ses mots d\'etat', async ({ page }) => {
  await openCliquesAtStart(page)
  await pressCt(page, CT_PRESSES_TO_FLOW_1_2)
  await expect(page.locator('#ct-caption-title')).toContainText(
    fr['ct.s.send.t'].replace('{from}', '1').replace('{to}', '2'),
  )
  await page.getByTestId('lang-toggle').click()
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', String(CT_PRESSES_TO_FLOW_1_2))
  await expect(page.locator('#ct-caption-title')).toContainText(
    en['ct.s.send.t'].replace('{from}', '1').replace('{to}', '2'),
  )
  await expect(page.getByTestId('ct-clique-1')).toContainText(en['ct.box.send'])
})

test.describe('mouvement reduit, arbre de cliques', () => {
  test.use({ reducedMotion: 'reduce' })

  test('data-motion="reduced" sur la figure et la sous-section, mention affichee une fois, lecture rapide jusqu\'a la fin', async ({
    page,
  }) => {
    await openCliquesAtStart(page)
    await expect(page.getByTestId('ct-figure')).toHaveAttribute('data-motion', 'reduced')
    await expect(page.locator('#inf-cliques')).toHaveAttribute('data-motion', 'reduced')
    await expect(page.locator('#inf-cliques').getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(1)

    await page.getByTestId('ct-speed-fast').check()
    await page.getByTestId('ct-play').click()
    await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', String(CT_PRESSES_TO_END), {
      timeout: PLAYBACK_TIMEOUT_MS,
    })
    // La voie d'un message en flux (etape 1 : 1 vers 2) ne porte aucune animation. Un message `done` n'en aurait de toute
    // facon pas ; le jumeau en mouvement complet juste en dessous prouve que ce meme etat de flux en porte une.
    await page.getByTestId('ct-scrub').fill(String(CT_PRESSES_TO_FLOW_1_2))
    await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', String(CT_PRESSES_TO_FLOW_1_2))
    await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'flow')
    await expect(page.getByTestId('ct-msg-1-2').locator('.lane')).toHaveCSS('animation-name', 'none')
  })
})

test('mouvement complet, arbre de cliques : la voie d\'un message en flux porte une animation CSS (jumeau du test reduit)', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await pressCt(page, CT_PRESSES_TO_FLOW_1_2)
  await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'flow')
  await expect(page.getByTestId('ct-msg-1-2').locator('.lane')).not.toHaveCSS('animation-name', 'none')
})

// ---- Concordance (INF-07) : #inf-concord ----
// Le posterior de V attendu vient de la fixture exportee par la reference Python (Nash, alpha = 1/6, Dame, mise).
type SituationFixture = { profile: string; c2: string; a1: string; posterior: Record<string, string> | null }
const situations = (
  JSON.parse(readFileSync(new URL('../tests/fixtures/elimination.json', import.meta.url), 'utf-8')) as {
    situations: SituationFixture[]
  }
).situations
const defaultPosterior = situations.find((s) => s.profile === 'nash_alpha_1_6' && s.c2 === 'D' && s.a1 === 'mise')?.posterior
if (defaultPosterior === null || defaultPosterior === undefined) throw new Error('situation par defaut absente de la fixture')

test('le lien de concordance de la navigation interne mene a #inf-concord', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['inf.nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['inf.nav.concord'], exact: true })
  await expect(link).toHaveAttribute('href', '#inf-concord')
  await link.click()
  await expect(page).toHaveURL(/#inf-concord$/)
  await expect(page.locator('#inf-concord')).toBeVisible()
})

test('situation par defaut : verdict « identiques », trois methodes egales entre elles et a la fixture, aucun ecart', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#inf-concord')
  await expect(section.getByTestId('concord-verdict')).toContainText(fr['cc.verdict.yes'])
  await expect(section.getByTestId('concord-equal-z')).toHaveAttribute('data-equal', 'true')
  const values = await section
    .getByTestId('concord-row-V')
    .locator('[data-value]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-value')))
  expect(values).toHaveLength(3)
  expect(new Set(values).size).toBe(1)
  expect(Rational.parse(values[0] ?? '').toString()).toBe(Rational.parse(defaultPosterior.V).toString())
  // Les tailles lues dans les traces : une par methode.
  for (const size of ['36', '72', '216']) {
    await expect(section.getByTestId('concord')).toContainText(fr['cc.maxsize'].replace('{size}', size))
  }
  // Aucun ecart ni alerte sur une situation reelle.
  await expect(section.locator('[data-equal="false"]')).toHaveCount(0)
  await expect(section.locator('[role="alert"]')).toHaveCount(0)
  await expect(section.getByTestId('concord-row-D')).toHaveCount(0)
})

test('observation impossible : le bloc de concordance remplace les lignes de carte, le bloc du calculateur garde son texte', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByTestId('cursor-bet-V').fill('0')
  await page.getByTestId('cursor-bet-D').fill('0')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-mise').click()

  const section = page.locator('#inf-concord')
  await expect(section.getByTestId('concord-impossible')).toBeVisible()
  await expect(section.getByTestId('concord-impossible')).toContainText(fr['cc.impossible.body'])
  await expect(section.getByTestId('concord-row-z')).toBeVisible()
  await expect(section.getByTestId('concord-row-V')).toHaveCount(0)
  await expect(section.getByTestId('concord-row-R')).toHaveCount(0)
  await expect(section.locator('[role="alert"]')).toHaveCount(0)
  await expect(section).not.toContainText('NaN')

  // Le bloc extrait garde son rendu et son texte de la phase 1.
  const calculatorBlock = page.getByTestId('impossible')
  await expect(calculatorBlock).toHaveCount(1)
  await expect(calculatorBlock).toContainText(fr['bayes.impossible.title'])
  await expect(calculatorBlock).toContainText(fr['bayes.impossible'].replace('{action}', fr['action.mise']))
})

// ---- Loi jointe (INF-08) : #inf-joint ----
// Les genres de cases et les masses attendus viennent de la fixture exportee par la reference Python : le test ne
// recopie aucun nombre. Le niveau « tout » est le niveau par defaut de la table.
type JointCellKind = 'same' | 'out' | 'live' | 'impossible'
type JointLevelFixture = {
  cells: Record<string, Record<string, string | null>>
  kinds: Record<string, Record<string, JointCellKind>>
  impossible: boolean
}
type CountFixture = { exact: string; rounded: number; approx: boolean }
type JointSituation = {
  profile: string
  c2: string
  a1: string
  levels: { none: JointLevelFixture; a1: JointLevelFixture; all: JointLevelFixture }
  frequencies: {
    c2: CountFixture
    c1: Record<string, CountFixture>
    a1: Record<string, CountFixture>
    posterior: Record<string, string> | null
  }
}
const jointSituations = (
  JSON.parse(readFileSync(new URL('../tests/fixtures/joint.json', import.meta.url), 'utf-8')) as {
    situations: JointSituation[]
  }
).situations
const jointSituation = (c2: string, a1: string): JointSituation => {
  const found = jointSituations.find((s) => s.profile === 'nash_alpha_1_6' && s.c2 === c2 && s.a1 === a1)
  if (found === undefined) throw new Error(`situation ${c2}/${a1} absente de joint.json`)
  return found
}
const CARDS_ORDER = ['V', 'D', 'R'] as const

/** Somme exacte des cases d'une ligne de la fixture. */
const rowTotal = (level: JointLevelFixture, c1: string): string =>
  CARDS_ORDER.reduce((sum, c2) => sum.add(Rational.parse(level.cells[c1]![c2] ?? '0')), Rational.ZERO).toString()

async function expectJointAll(page: Page, situation: JointSituation) {
  const section = page.locator('#inf-joint')
  const level = situation.levels.all
  for (const c1 of CARDS_ORDER) {
    for (const c2 of CARDS_ORDER) {
      await expect(section.getByTestId(`jt-cell-${c1}-${c2}`)).toHaveAttribute('data-kind', level.kinds[c1]![c2]!)
    }
    await expect(section.getByTestId(`jt-total-row-${c1}`).locator('[data-value]').first()).toHaveAttribute(
      'data-value',
      rowTotal(level, c1),
    )
  }
}

test('le lien « Loi jointe » de la navigation du module mene a #inf-joint', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['inf.nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['inf.nav.joint'], exact: true })
  await expect(link).toHaveAttribute('href', '#inf-joint')
  await link.click()
  await expect(page).toHaveURL(/#inf-joint$/)
  await expect(page.locator('#inf-joint')).toBeVisible()
  await expect(page.getByRole('heading', { name: fr['jt.title'], exact: true })).toBeVisible()
})

test('niveau par defaut : les genres de cases et les totaux de ligne sont ceux de la fixture, les totaux sont les posteriors', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#inf-joint')
  await expect(section.getByTestId('jt-stage-all')).toBeChecked()
  await expectJointAll(page, jointSituation('D', 'mise'))
  // Le total de la ligne V est le posterior de V, et le dit.
  const posterior = jointSituation('D', 'mise').frequencies.posterior
  expect(posterior).not.toBeNull()
  await expect(section.getByTestId('jt-total-row-V').locator('[data-value]').first()).toHaveAttribute(
    'data-value',
    Rational.parse(posterior!['V']!).toString(),
  )
  await expect(section.getByTestId('jt-total-row-V')).toContainText(fr['cc.equal.yes'])
  await expect(section.locator('[data-equal="false"]')).toHaveCount(0)
  await expect(section).not.toContainText('NaN')
})

test('niveau « aucune » : neuf cases dont trois « meme carte » ; niveau « action de J1 » : les genres de la fixture', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#inf-joint')
  await section.getByTestId('jt-stage-none').check()
  await expect(section.locator('[data-testid^="jt-cell-"]')).toHaveCount(9)
  await expect(section.locator('[data-testid^="jt-cell-"][data-kind="same"]')).toHaveCount(3)
  await expect(section.locator('[data-testid^="jt-cell-"][data-kind="out"]')).toHaveCount(0)
  await expect(section.getByTestId('jt-total').locator('[data-value]').first()).toHaveAttribute('data-value', '1')

  await section.getByTestId('jt-stage-a1').check()
  const a1Level = jointSituation('D', 'mise').levels.a1
  for (const c1 of CARDS_ORDER) {
    for (const c2 of CARDS_ORDER) {
      await expect(section.getByTestId(`jt-cell-${c1}-${c2}`)).toHaveAttribute('data-kind', a1Level.kinds[c1]![c2]!)
    }
  }
})

test('changer la carte de J2 ou l\'action de J1 dans le calculateur met la table a jour', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('c2-R').click()
  await expectJointAll(page, jointSituation('R', 'mise'))
  await page.getByTestId('a1-check').click()
  await expectJointAll(page, jointSituation('R', 'check'))
})

test('observation impossible : le bloc remplace les totaux, chaque case a 0 garde son texte', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('cursor-bet-V').fill('0')
  await page.getByTestId('cursor-bet-D').fill('0')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-mise').click()

  const section = page.locator('#inf-joint')
  await expect(section.getByTestId('jt-impossible')).toBeVisible()
  await expect(section.getByTestId('jt-impossible')).toContainText(fr['fq.impossible'])
  await expect(section.locator('[data-testid^="jt-total"]')).toHaveCount(0)
  await expect(section.locator('[data-testid^="jt-cell-"]')).toHaveCount(9)
  await expect(section.getByTestId('jt-cell-V-D')).toContainText(fr['jt.cell.out.short'])
  await expect(section.getByTestId('jt-cell-R-R')).toContainText(fr['jt.cell.same.short'])
  await expect(section).not.toContainText('NaN')
})

// ---- Frequences naturelles (INF-09) : #inf-freq ----
// Effectifs, arrondis et posterior attendus : la fixture de la reference Python (joint.json), situation par defaut.

test('le lien « Frequences » de la navigation du module mene a #inf-freq', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['inf.nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['inf.nav.freq'], exact: true })
  await expect(link).toHaveAttribute('href', '#inf-freq')
  await link.click()
  await expect(page).toHaveURL(/#inf-freq$/)
  await expect(page.locator('#inf-freq')).toBeVisible()
  await expect(page.locator('#inf-freq-title')).toBeVisible()
})

test('un effectif non entier est un bouton « ≈ » ; un clic montre la fraction exacte de la fixture, un second revient', async ({
  page,
}) => {
  await page.goto('./')
  const situation = jointSituation('D', 'mise')
  const valet = situation.frequencies.a1['V']!
  expect(valet.approx).toBe(true)

  const section = page.locator('#inf-freq')
  const button = section.getByTestId('fq-count-a1-V')
  await expect(button).toHaveText(new RegExp(`≈\\s*${valet.rounded}`))
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toHaveAttribute('data-value', Rational.parse(valet.exact).toString())

  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(button.getByRole('math')).toHaveAttribute('data-value', Rational.parse(valet.exact).toString())

  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toHaveText(new RegExp(`≈\\s*${valet.rounded}`))
  await expect(section.getByTestId('fq-approx-note')).toContainText(fr['fq.approx.note'])
})

test('la conclusion est le posterior exact de la fixture, pas la proportion des effectifs arrondis', async ({ page }) => {
  await page.goto('./')
  const posterior = jointSituation('D', 'mise').frequencies.posterior
  expect(posterior).not.toBeNull()
  const section = page.locator('#inf-freq')
  for (const card of ['V', 'R'] as const) {
    const conclusion = section.getByTestId(`fq-conclusion-${card}`)
    await expect(conclusion).toHaveAttribute('data-value', Rational.parse(posterior![card]!).toString())
    await expect(conclusion).toContainText(fr['fq.same'])
  }
  await expect(section.getByTestId('fq-conclusion-D')).toHaveCount(0)
  await expect(section.locator('[data-same="false"]')).toHaveCount(0)
  await expect(section).not.toContainText('NaN')
})

test('un effectif entier n\'a pas de bouton : la Dame du Valet (mise) vaut 0', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('c2-V').click()
  const zero = jointSituation('V', 'mise').frequencies.a1['D']!
  expect(zero.approx).toBe(false)
  const count = page.locator('#inf-freq').getByTestId('fq-count-a1-D')
  await expect(count).toHaveAttribute('data-value', Rational.parse(zero.exact).toString())
  expect(await count.evaluate((el) => el.tagName)).toBe('SPAN')
  await expect(count).not.toContainText('≈')
})

test('observation impossible : l\'arbre s\'arrete a l\'effectif nul, bloc d\'impossibilite, aucune conclusion', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByTestId('cursor-bet-V').fill('0')
  await page.getByTestId('cursor-bet-D').fill('0')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-mise').click()

  const section = page.locator('#inf-freq')
  await expect(section.getByTestId('fq-impossible')).toBeVisible()
  await expect(section.getByTestId('fq-impossible')).toContainText(fr['fq.impossible'])
  await expect(section.locator('[data-testid^="fq-conclusion-"]')).toHaveCount(0)
  await expect(section.getByTestId('fq-count-a1-V')).toHaveAttribute('data-value', '0')
  await expect(section.getByTestId('fq-approx-note')).toBeVisible()
  await expect(section).not.toContainText('NaN')
})

test('la bascule de langue traduit le titre et formate la base selon la langue', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#inf-freq-title')).toHaveText(
    fr['fq.title'].replace('{n}', new Intl.NumberFormat('fr').format(1000)),
  )
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('#inf-freq-title')).toHaveText(en['fq.title'].replace('{n}', '1,000'))
})

// ---- Point de vue exterieur (INF-03, WEB-06) : #inf-exterieur ----
// Les probabilites attendues viennent de la fixture exportee par la reference Python (profil Nash, alpha = 1/6, J2 Nash) :
// le test ne recopie aucun nombre. Une valeur « null » de la fixture est une sequence impossible, jamais lue ici.
type OutsideCase = { profile: string; p2: string; a1: string; a2: string; a3: string | null; p_win: string | null }
const outsideCases = (
  JSON.parse(readFileSync(new URL('../tests/fixtures/outside.json', import.meta.url), 'utf-8')) as {
    cases: OutsideCase[]
  }
).cases

function outsideWin(a1: string, a2: string, a3: string | null): string {
  const found = outsideCases.find(
    (c) => c.profile === 'nash_alpha_1_6' && c.p2 === 'nash' && c.a1 === a1 && c.a2 === a2 && c.a3 === a3,
  )
  if (found === undefined || found.p_win === null) throw new Error(`cas ${a1}/${a2}/${String(a3)} absent de outside.json`)
  return Rational.parse(found.p_win).toString()
}

test('le lien « Point de vue exterieur » de la navigation du module mene a #inf-exterieur', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['inf.nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['inf.nav.outside'], exact: true })
  await expect(link).toHaveAttribute('href', '#inf-exterieur')
  await link.click()
  await expect(page).toHaveURL(/#inf-exterieur$/)
  await expect(page.locator('#inf-exterieur')).toBeVisible()
  await expect(page.getByRole('heading', { name: fr['out.title'], exact: true })).toBeVisible()
})

test('mise puis « suit » donne la probabilite de la fixture ; « couche » donne 0 et le dit', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#inf-exterieur')
  await expect(section.getByTestId('out-a2-suit')).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('mise', 'suit', null))
  await expect(section.getByText(fr['out.fold.note'], { exact: true })).toHaveCount(0)

  await section.getByTestId('out-a2-couche').click()
  await expect(section.getByTestId('out-a2-couche')).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('mise', 'couche', null))
  await expect(section.getByText(fr['out.fold.note'], { exact: true })).toBeVisible()
  await expect(section).not.toContainText('NaN')
})

test('check puis mise de J2 : les jetons de A3 apparaissent, « pas encore joue » est le choix par defaut', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#inf-exterieur')
  await expect(section.locator('[data-testid^="out-a3-"]')).toHaveCount(0)

  await page.getByTestId('a1-check').click()
  // Changer l'action de J1 remet A2 au premier coup legal (check) ; A3 n'est pas encore legale.
  await expect(section.getByTestId('out-a2-check')).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('check', 'check', null))
  await expect(section.locator('[data-testid^="out-a3-"]')).toHaveCount(0)

  await section.getByTestId('out-a2-mise').click()
  await expect(section.locator('[data-testid^="out-a3-"]')).toHaveCount(3)
  await expect(section.getByTestId('out-a3-none')).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('check', 'mise', null))

  await section.getByTestId('out-a3-suit').click()
  await expect(section.getByTestId('out-a3-suit')).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByTestId('out-a3-none')).toHaveAttribute('aria-pressed', 'false')
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('check', 'mise', 'suit'))
  await section.getByTestId('out-a3-couche').click()
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('check', 'mise', 'couche'))
})

test('la carte de J2 du calculateur est sans effet sur le resultat du point de vue exterieur', async ({ page }) => {
  await page.goto('./')
  const win = page.locator('#inf-exterieur').getByTestId('out-win')
  const expected = outsideWin('mise', 'suit', null)
  for (const card of ['V', 'D', 'R'] as const) {
    await page.getByTestId(`c2-${card}`).click()
    await expect(page.getByTestId(`c2-${card}`)).toHaveAttribute('aria-pressed', 'true')
    await expect(win).toHaveAttribute('data-value', expected)
  }
  await expect(page.locator('#inf-exterieur')).toContainText(fr['out.note.c2'])
})

test('observation impossible : bloc d\'impossibilite sans NaN, curseurs et jetons actifs ; Nash rend le resultat', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#inf-exterieur')
  // J2 suit toujours : un coucher apres une mise est une sequence de probabilite nulle.
  for (const card of ['V', 'D', 'R'] as const) await section.getByTestId(`p2-call-${card}`).fill('12')
  await section.getByTestId('out-a2-couche').click()

  await expect(section.getByTestId('out-impossible')).toBeVisible()
  await expect(section.getByTestId('out-impossible')).toContainText(fr['out.impossible'])
  await expect(section.getByTestId('out-win')).toHaveCount(0)
  await expect(section.getByTestId('out-table')).toHaveCount(0)
  await expect(section).not.toContainText('NaN')
  await expect(section.getByTestId('p2-call-V')).toBeEnabled()
  await expect(section.getByTestId('out-a2-suit')).toBeEnabled()
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toHaveCount(0)

  // Un jeton legal rend un resultat : la strategie de J2 est celle choisie, pas une valeur de repli.
  await section.getByTestId('out-a2-suit').click()
  await expect(section.getByTestId('out-impossible')).toHaveCount(0)
  await expect(section.getByTestId('out-win')).toBeVisible()
  await expect(section).not.toContainText('NaN')

  await section.getByTestId('out-p2-nash').click()
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toBeVisible()
  await expect(section.getByTestId('p2-call-V')).toHaveValue('0')
  await expect(section.getByTestId('p2-bet-V')).toHaveValue('4')
  await expect(section.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('mise', 'suit', null))
})

test('« Strategie de Nash » n\'est affiche que pour la strategie de Nash de J2 ; le bouton la restaure', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#inf-exterieur')
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toBeVisible()
  await section.getByTestId('p2-bet-V').fill('6')
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toHaveCount(0)
  await section.getByTestId('out-p2-nash').click()
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toBeVisible()
  await expect(section.getByTestId('p2-bet-V')).toHaveValue('4')
})

test('changer un curseur de J2 remet les deux animations a l\'etape 0 et l\'annonce (WEB-06)', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('ve-next').click()
  await page.getByTestId('ve-next').click()
  await page.getByTestId('ct-next').click()
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '2')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '1')

  await page.locator('#inf-exterieur').getByTestId('p2-bet-V').fill('6')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '0')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.reset.auto'])
  await expect(page.getByTestId('ct-status')).toHaveText(fr['ctl.reset.auto'])
})

test('la bascule de langue traduit le point de vue exterieur et garde les coups observes', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#inf-exterieur')
  await section.getByTestId('out-a2-couche').click()
  await page.getByTestId('lang-toggle').click()
  await expect(section.getByRole('heading', { name: en['out.title'], exact: true })).toBeVisible()
  await expect(section.getByTestId('out-a2-couche')).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByText(en['out.fold.note'], { exact: true })).toBeVisible()
})

// ---- Cloture WEB-08 sur la page entiere : clavier seul, mouvement reduit, aucun etat porte par la couleur seule ----

/** data-testid de l'element qui a le focus, '' sans identifiant. Lu sans attendre : le focus peut etre sur le corps. */
async function focusedId(page: Page): Promise<string> {
  return page.locator('html').evaluate((el) => el.ownerDocument.activeElement?.getAttribute('data-testid') ?? '')
}

/** Appuie sur Tab jusqu'a ce que le focus arrive sur le data-testid voulu (texte exact ou motif). */
async function tabTo(page: Page, wanted: string | RegExp, max = 90): Promise<string> {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab')
    const id = await focusedId(page)
    if (typeof wanted === 'string' ? id === wanted : wanted.test(id)) return id
  }
  throw new Error(`Tab n'a pas atteint ${String(wanted)} en ${max} appuis`)
}

/**
 * Le focus est visible : l'element porte :focus-visible et un anneau (contour non nul), soit sur lui-meme, soit, pour une
 * pastille radio dont l'entree est transparente, sur son etiquette.
 */
async function expectFocusRing(page: Page, testid: string): Promise<void> {
  const target = page.getByTestId(testid)
  await expect(target).toBeFocused()
  const state = await target.evaluate((el) => {
    const view = el.ownerDocument.defaultView
    const ring = (node: typeof el): boolean => {
      const style = view?.getComputedStyle(node)
      return style !== undefined && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
    }
    const transparent = view?.getComputedStyle(el).opacity === '0'
    const holder = el.closest('label')
    return {
      focusVisible: el.matches(':focus-visible'),
      ring: (!transparent && ring(el)) || (holder !== null && holder.matches(':has(:focus-visible)') && ring(holder)),
    }
  })
  expect(state.focusVisible, `${testid} : :focus-visible`).toBe(true)
  expect(state.ring, `${testid} : anneau de focus`).toBe(true)
}

test('WEB-08 clavier seul : de la navigation du module au curseur de J2, focus visible et effet a chaque etape', async ({
  page,
}) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['inf.nav.aria'], exact: true })
  await nav.getByRole('link', { name: fr['inf.nav.elim'], exact: true }).focus()

  // Elimination : Suivant (Entree) fait avancer l'etape.
  await tabTo(page, 've-next')
  await expectFocusRing(page, 've-next')
  for (let i = 0; i < SUM_A2_PRESSES; i += 1) await page.keyboard.press('Enter')
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', String(SUM_A2_PRESSES))

  // Facteur de l'etagere : Entree ouvre la bulle.
  const chip = await tabTo(page, /^ve-chip-/)
  await expectFocusRing(page, chip)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('ve-bubble')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('ve-bubble')).toHaveCount(0)
  await expect(page.getByTestId(chip)).toBeFocused()

  // Arbre de cliques : Espace lance la lecture, un second Espace la met en pause.
  await tabTo(page, 'ct-play')
  await expectFocusRing(page, 'ct-play')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-playing', 'true')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-playing', 'false')

  // Loi jointe : Tab arrive sur la pastille cochee, les fleches changent de niveau (Aucune est deux crans avant).
  await tabTo(page, 'jt-stage-all')
  await expectFocusRing(page, 'jt-stage-all')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('jt-stage-none')).toBeChecked()
  await expect(page.getByTestId('jt')).toHaveAttribute('data-stage', 'none')
  await expectFocusRing(page, 'jt-stage-none')

  // Frequences naturelles : Espace sur un effectif « ≈ » montre la fraction exacte.
  await tabTo(page, 'fq-count-a1-V')
  await expectFocusRing(page, 'fq-count-a1-V')
  await expect(page.getByTestId('fq-count-a1-V')).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('fq-count-a1-V')).toHaveAttribute('aria-expanded', 'true')

  // Point de vue exterieur : Entree choisit « couche », une fleche deplace le curseur de J2.
  await tabTo(page, 'out-a2-couche')
  await expectFocusRing(page, 'out-a2-couche')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('out-a2-couche')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('out-win')).toHaveAttribute('data-value', outsideWin('mise', 'couche', null))

  await tabTo(page, 'p2-call-V')
  await expectFocusRing(page, 'p2-call-V')
  await expect(page.getByTestId('p2-call-V')).toHaveValue('0')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('p2-call-V')).toHaveValue('1')
  await expect(page.locator('#inf-exterieur').getByText(fr['out.p2.isnash'], { exact: true })).toHaveCount(0)
})

/** Nombre d'animations (CSS ou transitions) en cours ou en pause dans #inference. */
async function runningAnimations(page: Page): Promise<number> {
  return page.locator('#inference').evaluate(
    (el) => (el as unknown as { getAnimations(o: { subtree: boolean }): unknown[] }).getAnimations({ subtree: true }).length,
  )
}

/** Etape de la figure d'elimination ou l'arc A2-A3 est en flux (somme de A2) : la seule ou `ve` anime un arc. */
const VE_STEP_FLOW_A2_A3 = 3

/**
 * Echantillonne `runningAnimations` a chaque image pendant toute une lecture automatique de `prefix` (jusqu'a l'etape
 * `last`) et note si un etat `flow` a ete vu sur la figure. Lance la lecture rapide depuis l'etape 0. Un etat de flux vu
 * sans animation, ou une animation vue avec le mouvement complet, rend la mesure non vacante.
 */
async function sampleAnimationsDuringPlayback(page: Page, prefix: 've' | 'ct', last: number) {
  await page.getByTestId(`${prefix}-speed-fast`).check()
  // Pas de types DOM dans ce projet (tsconfig.node) : le strict necessaire est decrit ici.
  type Node_ = { getAttribute(name: string): string | null; querySelector(selector: string): unknown }
  type Host = {
    getAnimations(o: { subtree: boolean }): unknown[]
    ownerDocument: {
      querySelector(selector: string): Node_ | null
      defaultView: { requestAnimationFrame(callback: () => void): number }
    }
  }
  const sampling = page.locator('#inference').evaluate(
    (el, args) =>
      new Promise<{ max: number; sawFlow: boolean }>((resolve, reject) => {
        const host = el as unknown as Host
        const controls = host.ownerDocument.querySelector(`[data-testid="${args.prefix}-controls"]`)!
        const figure = host.ownerDocument.querySelector(`[data-testid="${args.prefix}-figure"]`)!
        const view = host.ownerDocument.defaultView
        let max = 0
        let sawFlow = false
        const deadline = performance.now() + args.timeout
        const frame = () => {
          max = Math.max(max, host.getAnimations({ subtree: true }).length)
          if (figure.querySelector('[data-state="flow"]') !== null) sawFlow = true
          if (controls.getAttribute('data-step') === String(args.last)) return resolve({ max, sawFlow })
          if (performance.now() > deadline) return reject(new Error('lecture trop longue'))
          view.requestAnimationFrame(frame)
        }
        view.requestAnimationFrame(frame)
      }),
    { prefix, last, timeout: PLAYBACK_TIMEOUT_MS - 2000 },
  )
  await page.getByTestId(`${prefix}-play`).click()
  return sampling
}

test('WEB-08 sans reduction du mouvement : un message en flux porte une animation CSS (la mesure voit les animations)', async ({
  page,
}) => {
  await openCliquesAtStart(page)
  await pressCt(page, CT_PRESSES_TO_FLOW_1_2)
  await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'flow')
  expect(await runningAnimations(page)).toBeGreaterThan(0)
})

test('WEB-08 sans reduction du mouvement : un arc de la figure d\'elimination en flux porte une animation CSS (jumeau, figure ve)', async ({
  page,
}) => {
  await openAtStart(page)
  await page.getByTestId('ve-scrub').fill(String(VE_STEP_FLOW_A2_A3))
  await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', String(VE_STEP_FLOW_A2_A3))
  await expect(page.getByTestId('ve-figure').locator('[data-edge="A2-A3"]')).toHaveAttribute('data-state', 'flow')
  expect(await runningAnimations(page)).toBeGreaterThan(0)
})

test('WEB-08 sans reduction du mouvement : pendant la lecture, la mesure voit des animations et des etats de flux (jumeau)', async ({
  page,
}) => {
  await openAtStart(page)
  for (const [prefix, last] of [
    ['ve', PRESSES_TO_NORMALISE],
    ['ct', CT_PRESSES_TO_END],
  ] as const) {
    const seen = await sampleAnimationsDuringPlayback(page, prefix, last)
    expect(seen.sawFlow, `${prefix} : un etat de flux est passe a l'ecran`).toBe(true)
    expect(seen.max, `${prefix} : des animations ont ete vues pendant la lecture`).toBeGreaterThan(0)
    await page.getByTestId(`${prefix}-reset`).click()
  }
})

test.describe('WEB-08 mouvement reduit sur la page entiere', () => {
  test.use({ reducedMotion: 'reduce' })

  test('les deux lecteurs sont en mouvement reduit et aucune animation CSS ne tourne dans #inference', async ({
    page,
  }) => {
    await openCliquesAtStart(page)
    for (const prefix of ['ve', 'ct']) {
      await expect(page.getByTestId(`${prefix}-controls`)).toHaveAttribute('data-motion', 'reduced')
    }
    await expect(page.getByTestId('ve-figure')).toHaveAttribute('data-motion', 'reduced')
    await expect(page.getByTestId('ct-figure')).toHaveAttribute('data-motion', 'reduced')

    // Un message en flux : meme etat que le test sans reduction, mais aucune animation.
    await pressCt(page, CT_PRESSES_TO_FLOW_1_2)
    await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'flow')
    expect(await runningAnimations(page)).toBe(0)
    await page.getByTestId('ct-reset').click()
    await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', '0')

    // Un arc en flux dans la figure d'elimination (somme de A2) : meme etat que le jumeau en mouvement complet.
    await page.getByTestId('ve-scrub').fill(String(VE_STEP_FLOW_A2_A3))
    await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', String(VE_STEP_FLOW_A2_A3))
    await expect(page.getByTestId('ve-figure').locator('[data-edge="A2-A3"]')).toHaveAttribute('data-state', 'flow')
    expect(await runningAnimations(page)).toBe(0)
    await page.getByTestId('ve-reset').click()
    await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', '0')

    // Lecture rapide jusqu'a la fin des deux lecteurs, echantillonnee a chaque image : des etats de flux passent a l'ecran
    // (donc la mesure est non vacante, voir le jumeau en mouvement complet) mais aucune animation ne tourne jamais.
    for (const [prefix, last] of [
      ['ve', PRESSES_TO_NORMALISE],
      ['ct', CT_PRESSES_TO_END],
    ] as const) {
      const seen = await sampleAnimationsDuringPlayback(page, prefix, last)
      expect(seen.sawFlow, `${prefix} : un etat de flux est passe a l'ecran`).toBe(true)
      expect(seen.max, `${prefix} : aucune animation pendant la lecture`).toBe(0)
      await expect(page.getByTestId(`${prefix}-controls`)).toHaveAttribute('data-playing', 'false')
    }
    expect(await runningAnimations(page)).toBe(0)
    await expect(page.locator('#inference')).not.toContainText('NaN')
  })
})

// Pas de couleur seule : a chaque etape de chaque animation, chaque etat visible a un mot, un pictogramme ou une forme
// (tirets et pointe), et les etats de la figure de l'elimination sont nommes par sa legende.
test('WEB-08 couleur : chaque etat des deux figures a un texte, un pictogramme, une forme ou une legende', async ({
  page,
}) => {
  await page.goto('./')

  const ve = page.getByTestId('ve-figure')
  for (let k = 0; k <= PRESSES_TO_NORMALISE; k += 1) {
    await page.getByTestId('ve-scrub').fill(String(k))
    await expect(page.getByTestId('ve-controls')).toHaveAttribute('data-step', String(k))

    const nodes = await ve.locator('[data-testid^="ve-node-"]').evaluateAll((els) =>
      els.map((el) => ({
        state: el.getAttribute('data-state') ?? '',
        text: (el.querySelector('text.step')?.textContent ?? '').trim(),
        picto: el.querySelectorAll('path.icon, circle.icon').length,
      })),
    )
    expect(nodes).toHaveLength(5)
    const states = new Set<string>()
    for (const node of nodes) {
      states.add(node.state)
      expect(node.state, `etape ${k} : etat de noeud`).not.toBe('')
      expect(node.text, `etape ${k} : texte d'etat de ${node.state}`).not.toBe('')
      if (node.state !== 'idle') expect(node.picto, `etape ${k} : pictogramme de ${node.state}`).toBeGreaterThan(0)
    }
    for (const state of states) {
      await expect(page.getByTestId(`ve-legend-${state}`), `etape ${k} : legende de ${state}`).toContainText(
        fr[`fig.state.${state}` as 'fig.state.idle'],
      )
    }
    const arcs = await ve
      .locator('path.arc[data-state]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-state') ?? ''))
    for (const arc of new Set(arcs.filter((s) => s !== 'idle'))) {
      await expect(page.getByTestId(`ve-legend-arc-${arc}`), `etape ${k} : legende de l'arc ${arc}`).toContainText(
        fr[`fig.arc.${arc}` as 'fig.arc.flow'],
      )
    }
  }

  const ct = page.getByTestId('ct-figure')
  for (let k = 0; k <= CT_PRESSES_TO_END; k += 1) {
    await page.getByTestId('ct-scrub').fill(String(k))
    await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', String(k))

    // Boites de cliques : un mot et un pictogramme des qu'elles ne sont plus au repos.
    for (const id of ['1', '2']) {
      const box = page.getByTestId(`ct-clique-${id}`)
      const state = (await box.getAttribute('data-state')) ?? ''
      if (state === 'idle') continue
      await expect(box, `etape ${k} : mot d'etat de la clique ${id}`).toContainText(
        fr[`ct.box.${state}` as 'ct.box.send'],
      )
      await expect(box.locator('path.icon'), `etape ${k} : pictogramme de la clique ${id}`).not.toHaveCount(0)
    }
    // Le separateur n'est « coherent » que si les deux cliques le disent en toutes lettres.
    if ((await page.getByTestId('ct-separator').getAttribute('data-state')) === 'calibrated') {
      for (const id of ['1', '2']) {
        await expect(page.getByTestId(`ct-clique-${id}`)).toContainText(fr['ct.box.calibrated'])
      }
      await expect(page.getByTestId('ct-separator').locator('path.icon')).not.toHaveCount(0)
    }
    // Messages : en flux, tirets et pointe de flux ; arrives, une coche.
    for (const key of ['1-2', '2-1']) {
      const msg = ct.getByTestId(`ct-msg-${key}`)
      const state = (await msg.getAttribute('data-state')) ?? ''
      if (state === 'flow') {
        await expect(msg.locator('.lane'), `etape ${k} : tirets du message ${key}`).toHaveCSS('stroke-dasharray', /\d/)
        await expect(msg.locator('.lane')).toHaveAttribute('marker-end', 'url(#ct-arrow-flow)')
      } else if (state === 'done') {
        await expect(msg.locator('.done-mark'), `etape ${k} : coche du message ${key}`).toHaveCount(1)
      }
    }
  }

  // Aucun autre element de la page ne porte un etat par data-state : ni figure, ni legende, ni autre composant.
  await expect(page.locator('#inference [data-state]:not(svg *):not([data-testid^="ve-legend-"])')).toHaveCount(0)
})
