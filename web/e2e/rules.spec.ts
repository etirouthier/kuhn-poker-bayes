import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { PARENTS } from '../src/core/kuhn/network'

// Les gains attendus viennent de la fixture exportee par la reference Python et les arcs attendus de
// PARENTS, les textes des dictionnaires : le test ne recopie ni nombre, ni arc, ni libelle.

type Leaf = { a1: string; a2: string; a3: string | null; j2: number }
const fixture = JSON.parse(readFileSync(new URL('../tests/fixtures/payoffs.json', import.meta.url), 'utf-8')) as {
  leaves: Leaf[]
}

// Pour chaque chemin de feuille (« mise-suit », « check-mise-couche »...), l'ensemble trie des gains de J2.
const expectedGains = new Map<string, string>()
{
  const byPath = new Map<string, Set<number>>()
  for (const leaf of fixture.leaves) {
    const key = [leaf.a1, leaf.a2, ...(leaf.a3 === null ? [] : [leaf.a3])].join('-')
    const gains = byPath.get(key) ?? new Set<number>()
    gains.add(leaf.j2)
    byPath.set(key, gains)
  }
  for (const [key, gains] of byPath) expectedGains.set(key, [...gains].sort((a, b) => a - b).join(','))
}

const expectedEdges = Object.entries(PARENTS).flatMap(([child, parents]) =>
  (parents as readonly string[]).map((parent) => `${parent}-${child}`),
)

test('ordre de lecture (D-03) : #regles, puis #reseau, puis #calculateur', async ({ page }) => {
  await page.goto('./')
  const top = (id: string) =>
    page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top + el.ownerDocument.documentElement.scrollTop)
  const regles = await top('regles')
  const reseau = await top('reseau')
  const calculateur = await top('calculateur')
  expect(regles).toBeLessThan(reseau)
  expect(reseau).toBeLessThan(calculateur)
})

test('la fixture donne cinq feuilles, et sept arcs dans PARENTS', () => {
  expect(expectedGains.size).toBe(5)
  expect(expectedEdges).toHaveLength(7)
})

test('l arbre de jeu a cinq feuilles, dont data-gains egale les gains de J2 de la fixture', async ({ page }) => {
  await page.goto('./')
  const leaves = page.locator('#regles [data-testid^="leaf-"]')
  await expect(leaves).toHaveCount(expectedGains.size)
  for (const [path, gains] of expectedGains) {
    await expect(page.getByTestId(`leaf-${path}`)).toHaveAttribute('data-gains', gains)
  }
})

test('le reseau a cinq noeuds et un arc par couple de PARENTS ; C1 est en pointille', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#reseau [data-testid^="node-"]')).toHaveCount(Object.keys(PARENTS).length)
  for (const variable of Object.keys(PARENTS)) {
    await expect(page.getByTestId(`node-${variable}`)).toBeVisible()
  }
  await expect(page.locator('#reseau [data-edge]')).toHaveCount(expectedEdges.length)
  for (const edge of expectedEdges) {
    await expect(page.locator(`#reseau [data-edge="${edge}"]`)).toHaveCount(1)
  }
  await expect(page.getByTestId('node-C1').locator('rect')).toHaveAttribute('stroke-dasharray', /\d/)
  for (const variable of Object.keys(PARENTS).filter((v) => v !== 'C1')) {
    await expect(page.getByTestId(`node-${variable}`).locator('rect')).not.toHaveAttribute('stroke-dasharray', /.*/)
  }
  await expect(page.getByText(fr['net.legend.hidden'], { exact: true })).toBeVisible()
})

test('les deux figures ont un viewBox de 360 de large et un titre pour les lecteurs d ecran', async ({ page }) => {
  await page.goto('./')
  for (const id of ['game-tree', 'network-figure']) {
    const svg = page.getByTestId(id)
    await expect(svg).toHaveAttribute('viewBox', /^0 0 360 \d+$/)
    await expect(svg.locator('title')).toHaveCount(1)
  }
  await expect(page.getByTestId('game-tree').locator('title')).toHaveText(fr['tree.alt'])
  await expect(page.getByTestId('network-figure').locator('title')).toHaveText(fr['net.alt'])
})

test('la phrase d information cachee est visible, en francais puis en anglais (P1 / P2 dans l arbre)', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByText(fr['rules.hidden'], { exact: true })).toBeVisible()
  await expect(page.getByTestId('game-tree').getByText(fr['tree.j1'], { exact: true }).first()).toBeVisible()

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByText(en['rules.hidden'], { exact: true })).toBeVisible()
  await expect(page.getByTestId('game-tree').getByText(en['tree.j1'], { exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('game-tree').getByText(en['tree.j2'], { exact: true }).first()).toBeVisible()
})

test('le lien de navigation vers #reseau fait defiler jusqu a la section, sous le bandeau', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  await nav.getByRole('link', { name: fr['nav.network'], exact: true }).click()
  await expect(page).toHaveURL(/#reseau$/)
  await expect(page.locator('#reseau')).toBeInViewport()
  const banner = await page.locator('header').boundingBox()
  const title = await page.locator('#reseau-title').boundingBox()
  expect(title?.y).toBeGreaterThanOrEqual(banner?.height ?? 0)
})

test('les trois liens de navigation menent aux trois sections', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  await expect(nav.getByRole('link', { name: fr['nav.rules'], exact: true })).toHaveAttribute('href', '#regles')
  await expect(nav.getByRole('link', { name: fr['nav.network'], exact: true })).toHaveAttribute('href', '#reseau')
  await expect(nav.getByRole('link', { name: fr['nav.calculator'], exact: true })).toHaveAttribute('href', '#calculateur')
})

test('la page ne defile pas horizontalement avec les regles, l arbre et le reseau', async ({ page }) => {
  await page.goto('./')
  const overflow = await page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
