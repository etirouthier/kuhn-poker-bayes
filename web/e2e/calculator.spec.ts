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
  actions: { action: string; ev: string }[] | null
  best: { actions: string[]; tie: boolean; margin: string } | null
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
  await expect(page.locator('#calculateur').getByRole('columnheader', { name: fr['bayes.posterior'] })).toHaveCount(0)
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

// --- Esperance de gain et verdict (plan 01-07 : INF-02, D-12, D-13, D-14) ---

const caseOf = (c2: Case['c2'], a1: Case['a1']): Case => {
  const found = situations.find((c) => c.c2 === c2 && c.a1 === a1)
  if (found === undefined) throw new Error(`situation ${c2}/${a1} absente de la fixture`)
  return found
}
const TIE_WORD_FR = /indiff\p{L}+/u.exec(fr['ev.tie'])?.[0]
const TIE_WORD_EN = /indiff\p{L}+/u.exec(en['ev.tie'])?.[0]

test('esperance : la fixture donne deux egalites exactes a alpha = 1/6, (D, mise) et (V, check)', () => {
  const ties = situations.filter((c) => c.best?.tie === true).map((c) => `${c.c2}/${c.a1}`)
  expect(ties.sort()).toEqual(['D/mise', 'V/check'])
  expect(TIE_WORD_FR).toBeDefined()
  expect(TIE_WORD_EN).toBeDefined()
})

test('ouverture (D, mise) a alpha = 1/6 : « indifferent », sans meilleure action', async ({ page }) => {
  await page.goto('./')
  const best = page.getByTestId('best')
  await expect(best).toHaveAttribute('data-tie', 'true')
  await expect(best).toContainText(TIE_WORD_FR ?? '')
  await expect(best).toHaveAttribute('data-margin', '0')
  await expect(best).toHaveAttribute('data-actions', 'suit,couche')
  // Aucun tableau n'est mis en avant en cas d'egalite.
  await expect(page.getByTestId('ev-suit').locator('svg')).toHaveCount(0)
  await expect(page.getByTestId('ev-couche').locator('svg')).toHaveCount(0)

  await page.getByTestId('lang-toggle').click()
  await expect(best).toContainText(TIE_WORD_EN ?? '')
})

test('(R, check) a alpha = 1/6 : « mise », ecart de la fixture, coche dans le titre du tableau', async ({ page }) => {
  const cas = caseOf('R', 'check')
  await page.goto('./')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  const best = page.getByTestId('best')
  await expect(best).toHaveAttribute('data-actions', 'mise')
  await expect(best).toHaveAttribute('data-tie', 'false')
  await expect(best).toHaveAttribute('data-margin', cas.best?.margin ?? '')
  await expect(best.locator('[data-value]')).toHaveAttribute('data-value', cas.best?.margin ?? '')
  await expect(page.getByTestId('ev-mise').getByRole('heading').locator('svg')).toHaveCount(1)
  await expect(page.getByTestId('ev-check').getByRole('heading').locator('svg')).toHaveCount(0)
})

test('le verdict precede les deux tableaux d\'esperance dans l\'ordre du document', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  const order = await page.locator('#calculateur').evaluate((root) => {
    const ids = ['best', 'ev-check', 'ev-mise']
    return ids.map((id) => {
      const el = root.querySelector(`[data-testid="${id}"]`)
      return el === null ? -1 : Array.prototype.indexOf.call(root.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1])
  expect(order[0]).toBeLessThan(order[2])
})

for (const cas of situations) {
  test(`esperance (${cas.c2}, ${cas.a1}) a alpha = 1/6 : ev de chaque action egal a la fixture`, async ({ page }) => {
    await page.goto('./')
    await page.getByTestId(`c2-${cas.c2}`).click()
    await page.getByTestId(`a1-${cas.a1}`).click()
    if (cas.actions === null || cas.best === null) throw new Error(`cas ${cas.c2}/${cas.a1} sans decision`)
    await expect(page.locator('[data-testid^="ev-value-"]')).toHaveCount(cas.actions.length)
    for (const a of cas.actions) {
      await expect(page.getByTestId(`ev-value-${a.action}`).locator('[data-value]')).toHaveAttribute(
        'data-value',
        a.ev,
      )
    }
    await expect(page.getByTestId('best')).toHaveAttribute('data-tie', cas.best.tie ? 'true' : 'false')
    await expect(page.getByTestId('best')).toHaveAttribute('data-actions', cas.best.actions.join(','))
    await expect(page.getByTestId('best')).toHaveAttribute('data-margin', cas.best.margin)
  })
}

test('« mise » apres check : la ligne de la Dame montre ses deux branches J1 avec leur probabilite', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  const row = page.getByTestId('ev-row-mise-D')
  await expect(row.locator('.branch')).toHaveCount(2)
  await expect(row).toContainText(fr['ev.branch.suit'])
  await expect(row).toContainText(fr['ev.branch.couche'])
  // Gain net signe : « +1 » est lu avec le signe, jamais un nombre nu.
  await expect(row.locator('.branch [data-value]').first()).toBeVisible()
  // Les deux lignes du tableau d'esperance suivent la table de Bayes : meme ordre, memes cartes.
  const bayes = await page.locator('[data-testid^="bayes-row-"]').evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-testid')?.replace('bayes-row-', '')),
  )
  const ev = await page.locator('[data-testid^="ev-row-mise-"]').evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-testid')?.replace('ev-row-mise-', '')),
  )
  expect(ev).toEqual(bayes)
})

test('observation impossible (alpha = 0, mise) : ni verdict ni tableau d\'esperance', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('alpha').fill('0')
  await page.getByTestId('a1-mise').click()
  await expect(page.getByTestId('impossible')).toBeVisible()
  await expect(page.getByTestId('best')).toHaveCount(0)
  await expect(page.locator('[data-testid^="ev-"]')).toHaveCount(0)
})

// D-14 : la section ne montre que la decision courante, aucune valeur de toute la partie. Liste exacte
// des data-testid de #calculateur ; elle admet deja ceux du selecteur de profil du plan 01-08 et ceux de la visite guidee
// du module 1 (plan 05-04, elle ouvre la section : aucun nombre de la partie, seulement l'encart et sa devinette).
const ALLOWED_TESTIDS =
  /^(c2-[VDR]|a1-(mise|check)|j1-card|bayes-row-[VDR]|bayes-total|impossible|ev-(suit|couche|check|mise)|ev-row-(suit|couche|check|mise)-[VDR]|ev-value-(suit|couche|check|mise)|best|alpha|profile-(nash|bluffeur|passif|trop_prudent|collant|libre)|cursor-(bet|call)-[VDR]|hidden-probability|tour-m1|tour-(toggle|step|step-title|text|goto|prev|next|status|restore|prep-notice|guess|check|retry|guess-result|guess-answer|locked|locked-top)-m1|tour-(option|yours|right)-m1-(same|up|down|sure))$/

for (const [c2, a1] of [
  ['D', 'mise'],
  ['R', 'check'],
] as const) {
  test(`D-14 : #calculateur (${c2}, ${a1}) n'expose que des data-testid de la liste exacte`, async ({ page }) => {
    await page.goto('./')
    await page.getByTestId(`c2-${c2}`).click()
    await page.getByTestId(`a1-${a1}`).click()
    const ids = await page
      .locator('#calculateur [data-testid]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''))
    expect(ids.length).toBeGreaterThan(0)
    const unknown = ids.filter((id) => !ALLOWED_TESTIDS.test(id))
    expect(unknown).toEqual([])
  })
}

test('D-14 : la liste exacte refuse une ligne de valeur de partie', () => {
  expect(ALLOWED_TESTIDS.test('game-value')).toBe(false)
  expect(ALLOWED_TESTIDS.test('ev-game')).toBe(false)
  expect(ALLOWED_TESTIDS.test('hidden-probability')).toBe(true)
})
