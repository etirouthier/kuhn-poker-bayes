import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

// Module 2, section #match : la table de meilleure reponse des quatre J2 (EST-07). Les textes viennent des dictionnaires ;
// aucune decision ni aucun nombre n'est ecrit en dur : les situations sont les six de J2 (V, D, R puis mise, check) et les
// valeurs se lisent dans les attributs data-*. Les controles de reglage (profil, curseurs de J2) sont ceux de #est-reglages.

const CARDS = ['V', 'D', 'R'] as const
const A1S = ['mise', 'check'] as const
const KINDS = ['em', 'naive', 'nash', 'oracle'] as const

test('la navigation globale mene a #match, apres #estimation, et la table a six lignes et quatre colonnes de J2', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['nav.match'], exact: true })
  await expect(link).toHaveAttribute('href', '#match')
  await link.click()
  await expect(page).toHaveURL(/#match$/)
  await expect(page.locator('#match')).toBeVisible()
  await expect(page.locator('#mt-title')).toHaveText(fr['mt.title'])
  const order = await page.locator('main').evaluate((main) => {
    const ids = ['estimation', 'match']
    return ids.map((id) => {
      const el = main.querySelector(`#${id}`)
      return el === null ? -1 : Array.prototype.indexOf.call(main.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1]!)

  const table = page.locator('#match').getByTestId('mt-br-table')
  await expect(table.locator('tbody tr')).toHaveCount(CARDS.length * A1S.length)
  // Quatre colonnes de J2 : une cellule de decision par colonne, dans l'ordre EM, naif, Nash, oracle.
  await expect(table.locator('tbody tr').first().locator('td')).toHaveCount(KINDS.length)
  await expect(table.locator('thead th')).toHaveText([
    fr['mt.br.col.c2'],
    fr['mt.br.col.a1'],
    fr['mt.br.col.em'],
    fr['mt.br.col.naive'],
    fr['mt.br.col.nash'],
    fr['mt.br.col.oracle'],
  ])
  for (const c2 of CARDS) {
    for (const a1 of A1S) {
      for (const kind of KINDS) await expect(table.getByTestId(`mt-br-${c2}-${a1}-${kind}`)).toHaveCount(1)
    }
  }
})

test('le rappel de graine est un texte avec un lien vers les reglages, sans champ dans #match', async ({ page }) => {
  await page.goto('./')
  const match = page.locator('#match')
  await expect(match.getByTestId('mt-recap')).toBeVisible()
  await expect(match.locator('input, select, textarea')).toHaveCount(0)
  const change = match.getByRole('link', { name: fr['mt.recap.change'], exact: true })
  await expect(change).toHaveAttribute('href', '#est-reglages')
  await change.click()
  await expect(page).toHaveURL(/#est-reglages$/)
  await expect(page.locator('#est-reglages')).toBeVisible()
})

test('profil bluffeur : l\'oracle est indifferent en (V, check), avec « indifferent » et le tirage', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('est-profile-bluffeur').check()
  const cell = page.locator('#match').getByTestId('mt-br-V-check-oracle')
  await expect(cell).toHaveAttribute('data-tie', 'true')
  await expect(cell).toContainText(fr['mt.br.tie'])
  await expect(cell).toContainText(fr['mt.br.tie.draw'].replace('{actions}', '').trim())
  // Chaque action du tirage porte sa probabilite 1/2 par Frac : la valeur exacte est lue dans data-value.
  await expect(cell.locator('[data-value="1/2"]')).toHaveCount(2)
})

test('la colonne Nash est une strategie mixte en fractions exactes : « strategie mixte », jamais un flottant', async ({ page }) => {
  await page.goto('./')
  const table = page.locator('#match').getByTestId('mt-br-table')
  for (const c2 of CARDS) {
    for (const a1 of A1S) {
      const cell = table.getByTestId(`mt-br-${c2}-${a1}-nash`)
      await expect(cell).toContainText(fr['mt.br.mixed'])
      await expect(cell.locator('[data-kind="float"]')).toHaveCount(0)
      await expect(cell).not.toContainText('≈')
      await expect(cell).toHaveAttribute('data-action', a1 === 'mise' ? 'suit' : 'mise')
    }
  }
})

test('J2 ne mise jamais apres un check : « † » sur les decisions qui dependent d\'un phi sans donnee, note une seule fois', async ({ page }) => {
  await page.goto('./')
  const match = page.locator('#match')
  // Au defaut, aucune decision ne depend d'un parametre sans donnee : ni marque ni note.
  await expect(match.locator('[data-start="true"]')).toHaveCount(0)
  await expect(match.getByTestId('mt-br-start-note')).toHaveCount(0)

  for (const card of CARDS) await page.getByTestId(`est-p2-bet-${card}`).fill('0')

  const marked = match.locator('#match-reponse td[data-start="true"]')
  await expect.poll(() => marked.count()).toBeGreaterThan(0)
  for (const cell of await marked.all()) {
    await expect(cell).toContainText('†')
    await expect(cell).toContainText(fr['mt.br.start'])
  }
  // Une decision qui ne depend pas du parametre sans donnee n'est pas marquee.
  const unmarked = match.locator('#match-reponse td[data-start="false"]')
  await expect.poll(() => unmarked.count()).toBeGreaterThan(0)
  for (const cell of await unmarked.all()) await expect(cell).not.toContainText('†')
  // La note longue est affichee une fois, sous la table.
  await expect(match.getByTestId('mt-br-start-note')).toHaveCount(1)
  await expect(match.getByTestId('mt-br-start-note')).toHaveText(fr['mt.br.start.note'])
  // L'oracle connait la vraie CPD : il n'a jamais de valeur de depart.
  for (const c2 of CARDS) {
    for (const a1 of A1S) await expect(match.getByTestId(`mt-br-${c2}-${a1}-oracle`)).toHaveAttribute('data-start', 'false')
  }
})

test('aucun « NaN » dans #match, a l\'ouverture comme apres un reglage qui change les decisions', async ({ page }) => {
  await page.goto('./')
  const match = page.locator('#match')
  await expect(match).not.toContainText('NaN')
  await page.getByTestId('est-profile-bluffeur').check()
  await expect(match).not.toContainText('NaN')
  for (const card of CARDS) await page.getByTestId(`est-p2-bet-${card}`).fill('0')
  await expect(match).not.toContainText('NaN')
})

test('la bascule de langue garde les decisions (data-action) et traduit la section', async ({ page }) => {
  await page.goto('./')
  const cells = page.locator('#match-reponse td[data-testid]')
  await expect(cells).toHaveCount(CARDS.length * A1S.length * KINDS.length)
  const read = (): Promise<string[]> =>
    cells.evaluateAll((els) => els.map((el) => `${el.getAttribute('data-testid')}=${el.getAttribute('data-action')}|${el.getAttribute('data-tie')}`))
  const before = await read()

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('#mt-title')).toHaveText(en['mt.title'])
  await expect(page.getByTestId('mt-br-D-mise-nash')).toContainText(en['mt.br.mixed'])
  expect(await read()).toEqual(before)
  await expect(page.locator('#match')).not.toContainText('NaN')
})
