import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

// Valeurs attendues lues dans la fixture exportee par la reference Python, textes importes des
// dictionnaires : le test ne recopie ni nombre ni libelle.

type Row = { card: string; prior: string; likelihood: string; product: string; posterior: string }
type Case = {
  profile: string
  c2: 'V' | 'D' | 'R'
  a1: 'mise' | 'check'
  impossible: boolean
  table: { rows: Row[]; total: string } | null
}
const fixture = JSON.parse(
  readFileSync(new URL('../tests/fixtures/calculator.json', import.meta.url), 'utf-8'),
) as { cases: Case[] }

const PROFILE = 'nash_alpha_1_6'
const situations = fixture.cases.filter((c) => c.profile === PROFILE)

test('ouverture : Dame et mise choisies, carte de J1 de dos, cartes et jetons en groupes nommes', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('c2-D')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('c2-V')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('c2-R')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('a1-mise')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('a1-check')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('j1-card')).toHaveAttribute('data-face', 'hidden')

  const cards = page.getByRole('group', { name: fr['calc.pick.card'], exact: true })
  await expect(cards.getByTestId('c2-V')).toBeVisible()
  await expect(cards.getByTestId('c2-D')).toBeVisible()
  await expect(cards.getByTestId('c2-R')).toBeVisible()
  const actions = page.getByRole('group', { name: fr['calc.pick.action'], exact: true })
  await expect(actions.getByTestId('a1-mise')).toBeVisible()
  await expect(actions.getByTestId('a1-check')).toBeVisible()
})

test('la fixture couvre les six situations de la table de Bayes a alpha = 1/6', () => {
  expect(situations).toHaveLength(6)
  expect(situations.every((c) => !c.impossible && c.table !== null)).toBe(true)
})

for (const cas of situations) {
  test(`table de Bayes (${cas.c2}, ${cas.a1}) a alpha = 1/6 : data-value de la fixture`, async ({ page }) => {
    await page.goto('./')
    await page.getByTestId(`c2-${cas.c2}`).click()
    await page.getByTestId(`a1-${cas.a1}`).click()
    await expect(page.getByTestId(`c2-${cas.c2}`)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId(`a1-${cas.a1}`)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('j1-card')).toHaveAttribute('data-face', 'hidden')

    const table = cas.table
    if (table === null) throw new Error(`cas ${cas.c2}/${cas.a1} sans table dans la fixture`)
    await expect(page.locator('[data-testid^="bayes-row-"]')).toHaveCount(table.rows.length)
    for (const row of table.rows) {
      const cells = page.getByTestId(`bayes-row-${row.card}`).locator('[data-value]')
      await expect(cells).toHaveCount(4)
      await expect(cells.nth(0)).toHaveAttribute('data-value', row.prior)
      await expect(cells.nth(1)).toHaveAttribute('data-value', row.likelihood)
      await expect(cells.nth(2)).toHaveAttribute('data-value', row.product)
      await expect(cells.nth(3)).toHaveAttribute('data-value', row.posterior)
    }

    // Ligne de total : Z de la fixture, puis la somme des posteriors, qui vaut 1.
    const total = page.getByTestId('bayes-total').locator('[data-value]')
    await expect(total).toHaveCount(2)
    await expect(total.nth(0)).toHaveAttribute('data-value', table.total)
    await expect(total.nth(1)).toHaveAttribute('data-value', '1')
    await expect(page.getByTestId('impossible')).toHaveCount(0)
  })
}

test('observation impossible (alpha = 0, mise) : bloc explicite, aucun posterior, aucun NaN', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('alpha').fill('0')
  await page.getByTestId('a1-mise').click()

  const impossible = page.getByTestId('impossible')
  await expect(impossible).toBeVisible()
  await expect(impossible).toContainText(fr['bayes.impossible.title'])

  const rows = page.locator('[data-testid^="bayes-row-"]')
  await expect(rows).toHaveCount(2)
  for (let i = 0; i < 2; i += 1) {
    // prior, vraisemblance, produit : pas de cellule posterior.
    await expect(rows.nth(i).locator('[data-value]')).toHaveCount(3)
  }
  await expect(page.getByTestId('bayes-total').locator('[data-value]')).toHaveCount(1)
  await expect(page.getByRole('columnheader', { name: fr['bayes.posterior'] })).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('NaN')

  // Une autre action observee redonne un posterior : la sortie proposee fonctionne.
  await page.getByTestId('a1-check').click()
  await expect(impossible).toHaveCount(0)
  await expect(page.getByTestId('bayes-row-V').locator('[data-value]')).toHaveCount(4)
})

test('carte et jeton : libelles, J1 de dos, et la bascule de langue garde la selection (D-07)', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()

  await expect(page.getByTestId('c2-R').locator('.glyph')).toHaveText(fr['card.R.short'])
  await expect(page.getByTestId('c2-R')).toHaveAttribute('aria-label', fr['card.R.name'])
  const seat = page.locator('.seat', { has: page.getByTestId('j1-card') })
  await expect(seat.locator('.seat-label')).toHaveText(fr['table.j1'])

  await page.getByTestId('lang-toggle').click()
  await expect(page.getByTestId('c2-R').locator('.glyph')).toHaveText(en['card.R.short'])
  await expect(page.getByTestId('c2-R')).toHaveAttribute('aria-label', en['card.R.name'])
  await expect(seat.locator('.seat-label')).toHaveText(en['table.j1'])
  await expect(page.getByTestId('j1-card')).toHaveAttribute('aria-label', en['table.j1card.aria'])
  await expect(page.getByTestId('j1-card')).toHaveAttribute('data-face', 'hidden')
  await expect(page.getByTestId('c2-R')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('a1-check')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('c2-D')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('a1-mise')).toHaveAttribute('aria-pressed', 'false')
})
