import { expect, test, type Page } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { legalA2, type Card } from '../src/core/kuhn/network'
import { payoffs, type A2, type A3 } from '../src/core/kuhn/payoff'
import { leafSummaries } from '../src/core/kuhn/tree'
import type { A1 } from '../src/core/kuhn/calculator'

// La main est tiree au hasard dans le navigateur (graine par crypto) : le test ne suppose aucune donne.
// Les gains attendus sont recalcules par le moteur (payoffs, leafSummaries) a partir de ce qui est affiche,
// jamais recopies ; les libelles viennent des dictionnaires.

const MAX_HANDS = 80

type Dealt = { a1: A1; c2: Card }

async function dealt(page: Page): Promise<Dealt> {
  const a1 = (await page.getByTestId('hand-a1').getAttribute('data-action')) as A1
  const c2 = (await page.getByTestId('hand-c2').getAttribute('data-card')) as Card
  return { a1, c2 }
}

/** Joue la main en cours avec le coup donne et renvoie ce que la page affiche une fois la main finie. */
async function play(page: Page, a2: A2) {
  const { a1, c2 } = await dealt(page)
  await expect(page.getByTestId('hand-c1')).toHaveAttribute('data-face', 'hidden')
  await page.getByTestId(`hand-a2-${a2}`).click()
  const result = page.getByTestId('hand-result')
  await expect(result).toHaveAttribute('data-j2', /^-?\d+$/)
  const folder = Number(await result.getAttribute('data-folder'))
  const j2 = Number(await result.getAttribute('data-j2'))
  return { a1, c2, a2, folder, j2 }
}

test('ordre de lecture (D-03) : #regles, #main-jouable, #reseau, puis #calculateur', async ({ page }) => {
  await page.goto('./')
  const top = (id: string) =>
    page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top + el.ownerDocument.documentElement.scrollTop)
  const [regles, main, reseau, calculateur] = [
    await top('regles'),
    await top('main-jouable'),
    await top('reseau'),
    await top('calculateur'),
  ]
  expect(regles).toBeLessThan(main)
  expect(main).toBeLessThan(reseau)
  expect(reseau).toBeLessThan(calculateur)

  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  await expect(nav.getByRole('link', { name: fr['nav.hand'], exact: true })).toHaveAttribute('href', '#main-jouable')
})

test('ouverture : carte de J1 de dos et absente du DOM, deux coups legaux, aucun presselectionne', async ({ page }) => {
  await page.goto('./')
  const c1 = page.getByTestId('hand-c1')
  await expect(c1).toHaveAttribute('data-face', 'hidden')
  await expect(c1).not.toHaveAttribute('data-card', /.*/)
  await expect(c1).toHaveAttribute('aria-label', fr['hand.j1card.hidden'])

  const { a1 } = await dealt(page)
  const buttons = page.locator('#main-jouable [data-testid^="hand-a2-"]')
  await expect(buttons).toHaveCount(2)
  for (const action of legalA2(a1)) {
    await expect(page.getByTestId(`hand-a2-${action}`)).toHaveAttribute('aria-pressed', 'false')
  }
  await expect(page.getByTestId('hand-result')).toHaveAttribute('role', 'status')
  await expect(page.getByTestId('hand-result')).not.toHaveAttribute('data-j2', /.*/)
  await expect(page.getByTestId('hand-analyse')).toHaveCount(0)
  await expect(page.getByTestId('hand-new')).toHaveCount(0)
})

test('jusqu a 80 mains : un abandon garde la carte de J1 cachee, un abattage la montre, gains du moteur', async ({
  page,
}) => {
  await page.goto('./')
  const leaves = leafSummaries()
  let sawFold = false
  let sawShowdown = false
  let sawPositive = false

  for (let i = 0; i < MAX_HANDS && !(sawFold && sawShowdown && sawPositive); i++) {
    const { a1 } = await dealt(page)
    // Apres une mise : se coucher la premiere fois, suivre ensuite ; apres un check : checker.
    const a2: A2 = a1 === 'mise' ? (sawFold ? 'suit' : 'couche') : 'check'
    expect(legalA2(a1) as readonly string[]).toContain(a2)
    const hand = await play(page, a2)
    const c1 = page.getByTestId('hand-c1')
    const result = page.getByTestId('hand-result')

    if (hand.folder !== 0) {
      sawFold = true
      await expect(c1).toHaveAttribute('data-face', 'hidden')
      await expect(c1).not.toHaveAttribute('data-card', /.*/)
      await expect(result).toContainText(fr['hand.hidden'])
      const path = hand.folder === 2 ? [hand.a1, hand.a2] : [hand.a1, hand.a2, 'couche']
      const leaf = leaves.find((l) => l.path.join('-') === path.join('-'))
      expect(leaf, `feuille ${path.join('-')}`).toBeDefined()
      expect(leaf!.gains).toHaveLength(1)
      expect(hand.j2).toBe(leaf!.gains[0])
    } else {
      sawShowdown = true
      await expect(c1).toHaveAttribute('data-face', 'shown')
      const shown = (await c1.getAttribute('data-card')) as Card
      expect(['V', 'D', 'R']).toContain(shown)
      expect(shown).not.toBe(hand.c2)
      // Apres check puis mise de J2, un abattage veut dire que J1 a suivi.
      const a3: A3 = hand.a1 === 'check' && hand.a2 === 'mise' ? 'suit' : 'aucun'
      expect(hand.j2).toBe(payoffs(shown, hand.c2, hand.a1, hand.a2, a3).j2)
      await expect(result).not.toContainText(fr['hand.hidden'])
    }

    await expect(result).toContainText(fr['hand.gain'])
    if (hand.j2 > 0) {
      sawPositive = true
      await expect(result).toContainText('+')
    }
    await page.getByTestId('hand-new').click()
    await expect(page.getByTestId('hand-c1')).toHaveAttribute('data-face', 'hidden')
    await expect(page.getByTestId('hand-result')).not.toHaveAttribute('data-j2', /.*/)
  }

  expect(sawFold, 'aucun abandon observe').toBe(true)
  expect(sawShowdown, 'aucun abattage observe').toBe(true)
  expect(sawPositive, 'aucun gain positif observe').toBe(true)
})

test('« Analyser cette situation » reporte la carte de J2 et l action de J1 dans le calculateur', async ({ page }) => {
  await page.goto('./')
  // Prefere une donne differente de l ouverture du calculateur (Dame, mise) pour que le test prouve la copie.
  for (let i = 0; i < MAX_HANDS; i++) {
    const { a1, c2 } = await dealt(page)
    if (c2 !== 'D' || a1 !== 'mise') break
    await play(page, 'couche') // a1 est « mise » ici : se coucher est legal
    await page.getByTestId('hand-new').click()
  }
  const { a1, c2 } = await dealt(page)
  await play(page, a1 === 'mise' ? 'couche' : 'check')

  await page.getByTestId('hand-analyse').click()
  await expect(page).toHaveURL(/#calculateur$/)
  await expect(page.locator('#calculateur')).toBeInViewport()
  await expect(page.getByTestId(`c2-${c2}`)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId(`a1-${a1}`)).toHaveAttribute('aria-pressed', 'true')
})

test('le texte de la main est traduit et suit la langue (P1 / P2 en anglais)', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: fr['hand.title'], exact: true })).toBeVisible()
  await expect(page.getByText(fr['hand.intro'], { exact: true })).toBeVisible()
  await page.getByTestId('lang-toggle').click()
  await expect(page.getByRole('heading', { name: en['hand.title'], exact: true })).toBeVisible()
  await expect(page.getByText(en['hand.intro'], { exact: true })).toBeVisible()
  // Le module 3 (#jouer-j2) reprend la meme consigne : on vise la main du module 1.
  await expect(page.locator('#hand-choose')).toHaveText(en['hand.choose'])
  await expect(page.getByTestId('hand-c1')).toHaveAttribute('aria-label', en['hand.j1card.hidden'])
})
