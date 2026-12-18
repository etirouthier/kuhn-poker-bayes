import { expect, test, type Locator } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// Module 3, section #jouer-j2 (etape 2) : jouer J2 contre le J1 cache. Les textes viennent des dictionnaires ; aucun nombre du jeu
// n'est ecrit en dur : les gains se lisent dans les attributs data-value, la position dans data-step du lecteur de l'etape 1.
// Le calcul des valeurs d'une main est asynchrone : on attend que les boutons d'action ne soient plus aria-disabled.

const ACTIONS = ['mise', 'check', 'suit', 'couche'] as const

/** Les deux boutons d'action de la main en cours (la page n'en montre jamais plus de deux). */
const actionButtons = (section: Locator): Locator => section.locator('[data-testid^="lv-a2-"]')

/** Attend que les valeurs de la main soient calculees : les deux boutons deviennent actifs. */
async function valuesReady(section: Locator): Promise<void> {
  await expect(actionButtons(section)).toHaveCount(2, { timeout: 60_000 })
  for (const button of await actionButtons(section).all()) {
    await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
  }
}

const gainOf = async (locator: Locator): Promise<number> => Number(await locator.getAttribute('data-value'))

test('la navigation globale mene a #jouer-j2, apres #apprentissage', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['nav.liveplay'], exact: true })
  await expect(link).toHaveAttribute('href', '#jouer-j2')
  await link.click()
  await expect(page).toHaveURL(/#jouer-j2$/)
  await expect(page.locator('#jouer-j2')).toBeVisible()
  await expect(page.locator('#liveplay-title')).toHaveText(fr['live.play.title'])
  const order = await page.locator('main').evaluate((main) => {
    const ids = ['apprentissage', 'jouer-j2']
    return ids.map((id) => {
      const el = main.querySelector(`#${id}`)
      return el === null ? -1 : Array.prototype.indexOf.call(main.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1]!)
})

test('a l\'ouverture : la premiere main est distribuee, deux actions, le siege de J1 est de dos, aucun gain encore', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  await valuesReady(section)
  await expect(section.getByText(fr['live.play.from.none'])).toBeVisible()
  await expect(section.getByTestId('lv-hand-c2')).toHaveAttribute('data-card', /^[VDR]$/)
  await expect(section.getByTestId('lv-hand-a1')).toHaveAttribute('data-action', /^(mise|check)$/)
  await expect(section.getByTestId('lv-hand-c1')).toHaveAttribute('data-face', 'hidden')
  await expect(section.getByTestId('lv-hand-c1')).not.toHaveAttribute('data-card', /.*/)
  // Une carte par action legale : les identifiants viennent de la page, pas du test.
  const cards = await section.locator('[data-testid^="lv-ev-"][data-action]').evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-action')),
  )
  expect(cards).toHaveLength(2)
  for (const action of cards) expect(ACTIONS as readonly (string | null)[]).toContain(action)
  await expect(section.getByTestId('lv-gain-empty')).toBeVisible()
  await expect(section.getByTestId('lv-hand-result')).toHaveCount(0)
  await expect(section.getByTestId('lv-next-hand')).toHaveCount(0)
})

test('CR-B01 : pendant un saut de l\'etape 1, les actions sont refusees (aria-disabled, annonce) et aucune main ne se joue', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  const observe = page.locator('#apprentissage')
  await valuesReady(section)
  await slowCpu(page, 20)
  await observe.getByTestId('lv-jump-100').click({ noWaitAfter: true })
  await expect(observe.getByTestId('lv-busy')).toBeVisible({ timeout: 60_000 })
  const first = actionButtons(section).first()
  await expect(first).toHaveAttribute('aria-disabled', 'true')
  await first.click({ force: true, noWaitAfter: true })
  // Le refus est annonce avec le texte du calcul en cours, et la main n'est pas jouee.
  await expect(observe.getByTestId('lv-status')).toHaveText(fr['live.busy'].replace('{k}', '100'), { timeout: 60_000 })
  await expect(section.getByTestId('lv-hand-result')).toHaveCount(0)
  await observe.getByTestId('lv-cancel').click({ timeout: 60_000, noWaitAfter: true })
  await expect(observe.getByTestId('lv-busy')).toHaveCount(0, { timeout: 60_000 })
})

test('jouer une action : resultat, gain entier, focus sur « Main suivante », le lecteur de l\'etape 1 est fige', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  await valuesReady(section)
  // Avant la decision, le lecteur de l'etape 1 est libre.
  await expect(page.locator('#apprentissage').getByTestId('lv-next')).not.toHaveAttribute('aria-disabled', 'true')
  await actionButtons(section).first().click()
  const result = section.getByTestId('lv-hand-result')
  await expect(result).toBeVisible()
  const gain = Number(await result.getAttribute('data-j2'))
  expect(Number.isInteger(gain)).toBe(true)
  await expect(section.getByTestId('lv-next-hand')).toBeFocused()
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(gain))
  await expect(section.getByTestId('lv-gain-empty')).toHaveCount(0)
  // Aucune carte de J1 hors abattage : soit la carte est montree, soit le texte « carte cachee » est la.
  const face = await section.getByTestId('lv-hand-c1').getAttribute('data-face')
  if (face === 'hidden') await expect(section.getByText(fr['live.hand.c1.hidden'])).toBeVisible()
  // La partie fige le lecteur de l'etape 1 (D-19).
  await expect(page.locator('#apprentissage').getByTestId('lv-next')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('#apprentissage').getByText(fr['live.obs.locked'])).toBeVisible()
  expect(await section.innerText()).not.toContain('NaN')
})

test('tout flottant de la section porte une marque (posterior) et aucun nombre n\'est « NaN »', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  await valuesReady(section)
  const unmarked = await section.evaluate((root) =>
    [...root.querySelectorAll('[data-kind="float"]')].filter((el) => el.closest('[data-source]') === null).map((el) => el.outerHTML),
  )
  expect(unmarked).toEqual([])
  expect(await section.innerText()).not.toContain('NaN')
})

test('aucune action n\'est mise en avant : les deux cartes ont les memes classes et le meme style de bouton', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  await valuesReady(section)
  const shapes = await section.locator('[data-testid^="lv-ev-"][data-action]').evaluateAll((els) =>
    els.map((el) => {
      const view = el.ownerDocument.defaultView
      const button = el.querySelector('button')!
      const style = view?.getComputedStyle(button)
      return {
        tag: el.tagName,
        className: el.className,
        heading: view?.getComputedStyle(el.querySelector('h4')!).fontWeight ?? '',
        button: [button.className, style?.backgroundColor, style?.borderTopColor, style?.fontWeight, style?.borderTopWidth],
        pressed: el.querySelector('[aria-pressed], [aria-current]') !== null,
      }
    }),
  )
  expect(shapes).toHaveLength(2)
  expect(shapes[0]).toEqual(shapes[1])
  expect(shapes[0]!.pressed).toBe(false)
  await expect(section.locator('strong, b')).toHaveCount(0)
})

test('une partie de plusieurs mains : compteur, gains entiers, ecart = vous - Nash, carte de J1 cachee, langue sans effet', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  const count = (d: typeof fr | typeof en, k: number, n: number = k - 1): string =>
    d['live.play.count'].replace('{k}', String(k)).replace('{n}', String(n))
  let cumulative = 0
  let sawHiddenFold = false
  let switched = false
  let revealed = false
  for (let hand = 1; hand <= 40 && (hand <= 12 || !sawHiddenFold); hand++) {
    await valuesReady(section)
    await expect(section.getByTestId('lv-hand-count')).toHaveText(count(fr, hand))
    // Se coucher face a une mise des qu'on le peut : la carte de J1 n'est alors jamais montree.
    const fold = section.getByTestId('lv-a2-couche')
    const folding = (await fold.count()) > 0 && !sawHiddenFold
    await (folding ? fold : actionButtons(section).first()).click()
    const result = section.getByTestId('lv-hand-result')
    await expect(result).toBeVisible()
    const gain = Number(await result.getAttribute('data-j2'))
    expect(Number.isInteger(gain)).toBe(true)
    cumulative += gain
    await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(cumulative))
    if (!revealed) {
      // WR-B02 : avant « Reveler J1 », aucun nombre de Nash dans la section (ni cumul, ni ecart, ni serie).
      await expect(section.getByTestId('lv-gain-cum-nash')).toHaveCount(0)
      await expect(section.getByTestId('lv-gap')).toHaveCount(0)
      await expect(section.locator('[data-series="nash"]')).toHaveCount(0)
      await expect(section.getByTestId('lv-gain-hidden')).toBeVisible()
    }
    if (hand === 3 && !revealed) {
      await section.getByTestId('lv-reveal-play').click()
      revealed = true
    }
    if (revealed) {
      const you = await gainOf(section.getByTestId('lv-gain-cum-you'))
      const nash = await gainOf(section.getByTestId('lv-gain-cum-nash'))
      expect(Number.isInteger(nash)).toBe(true)
      expect(await gainOf(section.getByTestId('lv-gap'))).toBe(you - nash)
    }
    if (folding) {
      sawHiddenFold = true
      await expect(section.getByTestId('lv-hand-c1')).toHaveAttribute('data-face', 'hidden')
      await expect(section.getByTestId('lv-hand-c1')).not.toHaveAttribute('data-card', /.*/)
      await expect(section.getByText(fr['live.hand.c1.hidden'])).toBeVisible()
    }
    if (hand === 5 && !switched) {
      // Basculer la langue en cours de partie : la main et les gains sont inchanges.
      switched = true
      await page.getByTestId('lang-toggle').click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      await expect(section.getByTestId('lv-hand-count')).toHaveText(count(en, hand, hand))
      await expect(section.getByTestId('lv-next-hand')).toHaveText(en['live.play.next'])
      await expect(section.getByTestId('lv-hand-result')).toHaveAttribute('data-j2', String(gain))
      await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(cumulative))
      await page.getByTestId('lang-toggle').click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    }
    const next = section.getByTestId('lv-next-hand')
    await expect(next).not.toHaveAttribute('aria-disabled', 'true')
    await next.click()
  }
  expect(sawHiddenFold).toBe(true)
  await valuesReady(section)
  expect(await section.innerText()).not.toContain('NaN')
})
