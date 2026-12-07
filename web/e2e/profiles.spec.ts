import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

// Profils et curseurs de J1 (D-08, D-09, INF-01). Les valeurs attendues viennent des fixtures exportees
// par la reference Python : le test ne recopie aucun nombre. Un curseur vaut k sur 12 (fraction x 12).

type Card = 'V' | 'D' | 'R'
type Cpd = { bet: Record<Card, string>; call: Record<Card, string> }
type Row = { card: string; prior: string; likelihood: string; product: string; posterior: string }
type Case = {
  profile: string
  c2: Card
  a1: 'mise' | 'check'
  impossible: boolean
  table: { rows: Row[]; total: string } | null
  actions: { action: string; ev: string }[] | null
  best: { actions: string[]; tie: boolean; margin: string } | null
}
const calculator = JSON.parse(
  readFileSync(new URL('../tests/fixtures/calculator.json', import.meta.url), 'utf-8'),
) as { profiles: { name: string; p1: Cpd }[]; cases: Case[] }
const outcomes = JSON.parse(
  readFileSync(new URL('../tests/fixtures/outcomes.json', import.meta.url), 'utf-8'),
) as { cases: { name: string; hidden: string }[] }

const CARDS: readonly Card[] = ['V', 'D', 'R']
const KINDS = ['bet', 'call'] as const
const CARICATURES = ['bluffeur', 'passif', 'trop_prudent', 'collant'] as const

/** « 1/2 » -> 6, « 1 » -> 12 : numerateur sur la grille de 1/12 ; refuse tout ce qui n'est pas sur la grille. */
function toCursor(fraction: string): number {
  const [n, d = '1'] = fraction.split('/')
  const k = (Number(n) * 12) / Number(d)
  if (!Number.isInteger(k)) throw new Error(`${fraction} n'est pas sur la grille de 1/12`)
  return k
}

function profileOf(name: string): Cpd {
  const found = calculator.profiles.find((p) => p.name === name)
  if (found === undefined) throw new Error(`profil ${name} absent de calculator.json`)
  return found.p1
}

function hiddenOf(name: string): string {
  const found = outcomes.cases.find((c) => c.name === name)
  if (found === undefined) throw new Error(`cas ${name} absent de outcomes.json`)
  return found.hidden
}

function caseOf(profile: string, c2: Card, a1: 'mise' | 'check'): Case {
  const found = calculator.cases.find((c) => c.profile === profile && c.c2 === c2 && c.a1 === a1)
  if (found === undefined) throw new Error(`situation ${profile}/${c2}/${a1} absente de la fixture`)
  return found
}

test('les quatre profils caricaturaux de la fixture tombent sur la grille de 1/12', () => {
  for (const name of CARICATURES) {
    const p1 = profileOf(name)
    for (const kind of KINDS) {
      for (const card of CARDS) expect(Number.isInteger(toCursor(p1[kind][card]))).toBe(true)
    }
  }
})

for (const name of CARICATURES) {
  test(`profil ${name} : les six curseurs et la carte cachee suivent la reference Python`, async ({ page }) => {
    await page.goto('./')
    await page.getByTestId(`profile-${name}`).check()
    await expect(page.getByTestId(`profile-${name}`)).toBeChecked()

    const p1 = profileOf(name)
    for (const kind of KINDS) {
      for (const card of CARDS) {
        await expect(page.getByTestId(`cursor-${kind}-${card}`)).toHaveValue(String(toCursor(p1[kind][card])))
      }
    }
    await expect(page.getByTestId('hidden-probability')).toHaveAttribute('data-value', hiddenOf(name))
  })
}

test('le curseur alpha n est visible qu avec le profil Nash', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('profile-nash')).toBeChecked()
  await expect(page.getByTestId('alpha')).toBeVisible()
  for (const name of [...CARICATURES, 'libre'] as const) {
    await page.getByTestId(`profile-${name}`).check()
    await expect(page.getByTestId('alpha')).toHaveCount(0)
  }
  await page.getByTestId('profile-nash').check()
  await expect(page.getByTestId('alpha')).toBeVisible()
})

test('avec « collant », (V, check) : posterior et esperances egaux a la fixture', async ({ page }) => {
  const cas = caseOf('collant', 'V', 'check')
  if (cas.table === null || cas.actions === null) throw new Error('cas collant/V/check sans table ni decision')
  await page.goto('./')
  await page.getByTestId('profile-collant').check()
  await page.getByTestId('c2-V').click()
  await page.getByTestId('a1-check').click()

  for (const row of cas.table.rows) {
    const cells = page.getByTestId(`bayes-row-${row.card}`).locator('[data-value]')
    await expect(cells.nth(3)).toHaveAttribute('data-value', row.posterior)
  }
  await expect(page.getByTestId('bayes-total').locator('[data-value]').nth(0)).toHaveAttribute(
    'data-value',
    cas.table.total,
  )
  for (const a of cas.actions) {
    await expect(page.getByTestId(`ev-value-${a.action}`).locator('[data-value]')).toHaveAttribute('data-value', a.ev)
  }
  if (cas.best !== null) {
    await expect(page.getByTestId('best')).toHaveAttribute('data-actions', cas.best.actions.join(','))
    await expect(page.getByTestId('best')).toHaveAttribute('data-margin', cas.best.margin)
  }
})

test('toucher un curseur bascule en « Libre » sans bouger les cinq autres', async ({ page }) => {
  await page.goto('./')
  // Defaut : Nash alpha = 2/12 ; seul phi_D change.
  const expected = { bet: { V: 2, D: 0, R: 6 }, call: { V: 0, D: 3, R: 12 } }
  await page.getByTestId('cursor-call-D').fill('3')
  await expect(page.getByTestId('profile-libre')).toBeChecked()
  for (const kind of KINDS) {
    for (const card of CARDS) {
      await expect(page.getByTestId(`cursor-${kind}-${card}`)).toHaveValue(String(expected[kind][card]))
    }
  }
})

test('passer de Nash a « Libre » ne deplace aucun curseur', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('profile-nash').check()
  await page.getByTestId('alpha').fill('4')
  const read = async (): Promise<string[]> => {
    const values: string[] = []
    for (const kind of KINDS) {
      for (const card of CARDS) values.push(await page.getByTestId(`cursor-${kind}-${card}`).inputValue())
    }
    return values
  }
  const before = await read()

  await page.getByTestId('profile-libre').check()
  await expect(page.getByTestId('profile-libre')).toBeChecked()
  expect(await read()).toEqual(before)
})
