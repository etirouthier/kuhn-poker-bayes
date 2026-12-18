import { expect, test, type Locator, type Page } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// Module 3, partie longue (LIVE-04, LIVE-05, T-04-32) : l'apprenant observe 400 mains (la bascule vers Gibbs a lieu autour de la
// main 364 a 397 sous Nash), puis joue 60 mains de l'etape 2 au-dela de la bascule. Chaque clic sur une action affiche son resultat
// sans gel de la page ; la bascule de langue pendant le calcul des valeurs de la main suivante ne perd ni la position, ni la main
// en cours, ni les gains. Les textes viennent des dictionnaires ; aucun nombre du jeu n'est ecrit en dur : les gains se lisent
// dans les attributs data-value, la position dans data-step du lecteur de l'etape 1.

const JUMPS_TO_GIBBS = 4
const HANDS_PLAYED = 60
/** Delai maximal entre le clic sur une action et l'affichage de son resultat : le resultat ne depend d'aucun calcul. */
const RESULT_MS = 10_000
/** Calcul des valeurs d'une main au-dela de la bascule (Gibbs) : le test attend, le clic n'est pas chronometre. */
const VALUES_MS = 90_000
const ACTION = '[data-testid^="lv-a2-"]'

/** Erreurs de console et reponses >= 400, a verifier en fin de test. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console : ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror : ${e.message}`))
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()} : ${r.url()}`)
  })
  return problems
}

const actionButtons = (section: Locator): Locator => section.locator(ACTION)

/** Attend que les valeurs de la main soient calculees : les deux boutons d'action deviennent actifs. */
async function valuesReady(section: Locator): Promise<void> {
  await expect(actionButtons(section)).toHaveCount(2, { timeout: VALUES_MS })
  for (const button of await actionButtons(section).all()) {
    await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: VALUES_MS })
  }
}

const count = (d: typeof fr | typeof en, k: number, n: number): string =>
  d['live.play.count'].replace('{k}', String(k)).replace('{n}', String(n))

test('partie longue : 400 mains observees (Gibbs), 60 mains jouees sans gel, bascule de langue pendant un calcul sans perte', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const problems = watch(page)
  await page.goto('./')
  const observe = page.locator('#apprentissage')
  const play = page.locator('#jouer-j2')
  const controls = observe.getByTestId('lv-controls')

  // 1. Quatre sauts de 100 : main 400, au-dela de la bascule, le badge de methode dit « gibbs ».
  for (let jump = 1; jump <= JUMPS_TO_GIBBS; jump += 1) {
    await observe.getByTestId('lv-jump-100').click()
    await expect(controls).toHaveAttribute('data-step', String(jump * 100), { timeout: 150_000 })
    await expect(observe.getByTestId('lv-busy')).toHaveCount(0)
  }
  const position = Number(await controls.getAttribute('data-step'))
  expect(position).toBe(JUMPS_TO_GIBBS * 100)
  await expect(observe.getByTestId('lv-post-theta_V-mean')).toHaveAttribute('data-method', 'gibbs')
  await expect(observe.getByTestId('lv-method-badge').first()).toHaveAttribute('data-method', 'gibbs')

  // 2. 60 mains de l'etape 2 : le premier bouton, puis « Main suivante » ; chaque resultat apparait vite, la page ne gele pas.
  let cumulative = 0
  for (let hand = 1; hand <= HANDS_PLAYED; hand += 1) {
    await valuesReady(play)
    await expect(play.getByTestId('lv-hand-count')).toHaveText(count(fr, hand, position + hand - 1))
    await actionButtons(play).first().click()
    const result = play.getByTestId('lv-hand-result')
    await expect(result).toBeVisible({ timeout: RESULT_MS })
    const gain = Number(await result.getAttribute('data-j2'))
    expect(Number.isInteger(gain)).toBe(true)
    cumulative += gain
    await expect(play.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(cumulative))
    if (hand < HANDS_PLAYED) await play.getByTestId('lv-next-hand').click()
  }
  // Le lecteur de l'etape 1 est fige et reste a la main 400 : la partie ne l'a pas deplace.
  await expect(controls).toHaveAttribute('data-step', String(position))
  await expect(observe.getByText(fr['live.obs.locked'])).toBeVisible()

  // 3. Processeur ralenti : un saut n'est plus possible (verrou) ; la bascule de langue pendant le calcul des valeurs de la main
  // suivante garde la position, la main en cours et les gains.
  await slowCpu(page, 4)
  const jump = observe.getByTestId('lv-jump-100')
  await expect(jump).toHaveAttribute('aria-disabled', 'true')
  await jump.click({ force: true, noWaitAfter: true })
  await expect(controls).toHaveAttribute('data-step', String(position))
  await expect(observe.getByTestId('lv-busy')).toHaveCount(0)

  // « Main suivante » puis la bascule de langue dans la meme tache : le calcul des valeurs de la nouvelle main est differe
  // (setTimeout 0), donc la bascule tombe pendant ce calcul, a coup sur, sans dependre de la vitesse de la machine. L'etat
  // occupe et la main en cours sont relus entre les deux clics, apres le rendu de Svelte (une micro-tache).
  // Nash n'est montre qu'apres « Reveler J1 » (WR-B02) : la revelation tient pendant la bascule de langue.
  await play.getByTestId('lv-reveal-play').click({ noWaitAfter: true })
  await expect(play.getByTestId('lv-gain-cum-nash')).toBeVisible()
  const before = {
    you: await play.getByTestId('lv-gain-cum-you').getAttribute('data-value'),
    nash: await play.getByTestId('lv-gain-cum-nash').getAttribute('data-value'),
  }
  expect(before.you).toBe(String(cumulative))
  const during = await page.locator('html').evaluate(async (html) => {
    type Node_ = { click(): void; getAttribute(name: string): string | null }
    const doc = html.ownerDocument
    const find = (id: string): Node_ => doc.querySelector(`[data-testid="${id}"]`) as unknown as Node_
    find('lv-next-hand').click()
    await Promise.resolve()
    const seen = {
      busy: find('lv-ev-cards').getAttribute('aria-busy'),
      c2: find('lv-hand-c2').getAttribute('data-card'),
      a1: find('lv-hand-a1').getAttribute('data-action'),
    }
    find('lang-toggle').click()
    return seen
  })
  expect(during.busy, 'la bascule tombe pendant le calcul des valeurs de la main suivante').toBe('true')
  expect(during.c2).toMatch(/^[VDR]$/)
  expect(during.a1).toMatch(/^(mise|check)$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(play.getByTestId('lv-hand-count')).toHaveText(count(en, HANDS_PLAYED + 1, position + HANDS_PLAYED))
  await expect(play.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(before.you))
  await expect(play.getByTestId('lv-gain-cum-nash')).toHaveAttribute('data-value', String(before.nash))
  await expect(play.getByTestId('lv-hand-c2')).toHaveAttribute('data-card', String(during.c2))
  await expect(play.getByTestId('lv-hand-a1')).toHaveAttribute('data-action', String(during.a1))
  await expect(controls).toHaveAttribute('data-step', String(position))

  await page.getByTestId('lang-toggle').click({ noWaitAfter: true, timeout: 60_000 })
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(play.getByTestId('lv-hand-count')).toHaveText(count(fr, HANDS_PLAYED + 1, position + HANDS_PLAYED))
  await expect(play.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(before.you))
  await expect(play.getByTestId('lv-gain-cum-nash')).toHaveAttribute('data-value', String(before.nash))
  await expect(play.getByTestId('lv-hand-c2')).toHaveAttribute('data-card', String(during.c2))
  await expect(play.getByTestId('lv-hand-a1')).toHaveAttribute('data-action', String(during.a1))

  // 4. Meme processeur ralenti, un clic sur une action reste traite des que les valeurs sont la ; aucun « NaN ».
  await valuesReady(play)
  await actionButtons(play).first().click({ noWaitAfter: true })
  await expect(play.getByTestId('lv-hand-result')).toBeVisible({ timeout: RESULT_MS * 3 })
  expect(await play.innerText()).not.toContain('NaN')
  expect(await observe.innerText()).not.toContain('NaN')
  expect(problems).toEqual([])
})
