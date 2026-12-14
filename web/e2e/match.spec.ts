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
  // Aucun champ de reglage de l'estimation ici ; les seules entrees de #match sont les pastilles de taille du match et le
  // curseur de donne de la courbe.
  await expect(match.locator('input:not([name="mt-size"]):not([data-testid="mt-curve-scrub"]), select, textarea')).toHaveCount(0)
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

// Sous-section #match-partie (EST-08) : le match des quatre J2. Les valeurs exactes de reference viennent de
// `tests/fixtures/calculator.json` (bluffeur : meilleure reponse 1/6, Nash 1/18) ; rien n'est ecrit en dur ailleurs.

const IDS = ['em', 'naive', 'nash', 'oracle'] as const

test('la table du match a quatre lignes dans l\'ordre EM, naif, Nash, oracle', async ({ page }) => {
  await page.goto('./')
  const table = page.locator('#match-partie').getByTestId('mt-table')
  await expect(table).toBeVisible()
  await expect(table.locator('tbody tr')).toHaveCount(IDS.length)
  const rows = await table.locator('tbody tr').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
  expect(rows).toEqual(['mt-row-em', 'mt-row-naive', 'mt-row-nash', 'mt-row-oracle'])
  // Le match est joue par defaut a 1 000 donnes.
  await expect(page.getByTestId('mt-size-1000')).toBeChecked()
})

test('l\'esperance exacte est une fraction, la moyenne observee un flottant, et chaque colonne porte son badge', async ({ page }) => {
  await page.goto('./')
  const match = page.locator('#match-partie')
  for (const id of IDS) {
    const exact = match.getByTestId(`mt-exact-${id}`)
    await expect(exact).toHaveAttribute('data-kind', 'exact')
    await expect(exact).not.toHaveAttribute('data-kind', 'float')
    await expect(exact.locator('[data-kind="float"]')).toHaveCount(0)
    await expect(exact).not.toContainText('≈')
    await expect(match.getByTestId(`mt-mean-${id}`)).toHaveAttribute('data-kind', 'float')
  }
  await expect(match.getByTestId('mt-table').locator('thead')).toContainText(fr['est.kind.exact'])
  await expect(match.getByTestId('mt-table').locator('thead')).toContainText(fr['est.kind.float'])
  await expect(match.getByTestId('mt-exact-note')).toHaveText(fr['mt.exact.note'])
  await expect(match.getByTestId('mt-ci-note')).toHaveText(fr['mt.ci.note'])
  await expect(match.getByTestId('mt-float-note')).toHaveText(fr['est.kind.float.note'])
})

test('profil bluffeur : l\'oracle vaut 1/6 par donne et Nash 1/18 (valeurs de calculator.json)', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('est-profile-bluffeur').check()
  const match = page.locator('#match-partie')
  await expect(match.getByTestId('mt-exact-oracle')).toHaveAttribute('data-value', '1/6')
  await expect(match.getByTestId('mt-exact-nash')).toHaveAttribute('data-value', '1/18')
  // La valeur focale est l'esperance exacte de l'EM moins celle de Nash : un exact, jamais un flottant.
  await expect(match.getByTestId('mt-focal')).toHaveAttribute('data-nothing', 'false')
  await expect(match.getByTestId('mt-focal-value').locator('[data-kind="float"]')).toHaveCount(0)
})

test('profil Nash : rien a exploiter, la valeur focale le dit', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('est-profile-nash').check()
  const focal = page.locator('#match-partie').getByTestId('mt-focal')
  await expect(focal).toContainText(fr['mt.nothing'])
  await expect(focal).toHaveAttribute('data-nothing', 'true')
})

test('changer la taille du match ne change pas l\'historique : l\'estimation EM de theta_V reste la meme', async ({ page }) => {
  await page.goto('./')
  const estimate = page.getByTestId('est-cmp-theta_V-em')
  const before = await estimate.getAttribute('data-value')
  expect(before).not.toBeNull()
  const exactBefore = await page.getByTestId('mt-exact-oracle').getAttribute('data-value')
  await page.getByTestId('mt-size-100').check()
  await expect(page.getByTestId('mt-size-100')).toBeChecked()
  await expect(estimate).toHaveAttribute('data-value', before!)
  await page.getByTestId('mt-size-1000').check()
  await expect(page.getByTestId('mt-size-1000')).toBeChecked()
  await expect(estimate).toHaveAttribute('data-value', before!)
  // L'esperance exacte ne depend pas de la taille du match.
  await expect(page.getByTestId('mt-exact-oracle')).toHaveAttribute('data-value', exactBefore!)
})

test('aucune cellule de #match-partie ne contient NaN ni un fond vert ou rouge', async ({ page }) => {
  await page.goto('./')
  const match = page.locator('#match-partie')
  for (const size of [100, 1000]) {
    await page.getByTestId(`mt-size-${size}`).check()
    await expect(match).not.toContainText('NaN')
  }
  const colored = await match.locator('td, th, [data-testid="mt-focal"]').evaluateAll((els) =>
    els
      .map((el) => {
        const background = el.ownerDocument.defaultView?.getComputedStyle(el).backgroundColor ?? ''
        const m = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(background)
        if (m === null) return null
        const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])]
        const alpha = m[4] === undefined ? 1 : Number(m[4])
        if (alpha === 0) return null
        const green = g > r + 30 && g > b + 30
        const red = r > g + 30 && r > b + 30
        return green || red ? background : null
      })
      .filter((c) => c !== null),
  )
  expect(colored).toEqual([])
})

test('la navigation interne mene au match, et la bascule de langue traduit la table sans changer les valeurs', async ({ page }) => {
  await page.goto('./')
  await page.locator('#match').getByRole('link', { name: fr['mt.nav.play'], exact: true }).click()
  await expect(page).toHaveURL(/#match-partie$/)
  const exact = page.getByTestId('mt-exact-oracle')
  const before = await exact.getAttribute('data-value')
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('#match-partie').getByTestId('mt-table').locator('caption')).toHaveText(en['mt.table.caption'])
  await expect(exact).toHaveAttribute('data-value', before!)
  await expect(page.locator('#match-partie')).not.toContainText('NaN')
})
