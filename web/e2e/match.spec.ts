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

test('la colonne Nash en fractions exactes : « strategie mixte » seulement ou Nash melange, sinon « action pure » (WR-05)', async ({ page }) => {
  await page.goto('./')
  const table = page.locator('#match').getByTestId('mt-br-table')
  let mixed = 0
  for (const c2 of CARDS) {
    for (const a1 of A1S) {
      const cell = table.getByTestId(`mt-br-${c2}-${a1}-nash`)
      await expect(cell.locator('[data-kind="float"]')).toHaveCount(0)
      await expect(cell).not.toContainText('≈')
      // La probabilite affichee se lit dans data-value : strictement entre 0 et 1 pour une cellule mixte, 1 sinon.
      const value = (await cell.locator('[data-kind="exact"]').getAttribute('data-value'))!
      if ((await cell.getAttribute('data-mixed')) === 'true') {
        mixed += 1
        await expect(cell).toContainText(fr['mt.br.mixed'])
        await expect(cell).toHaveAttribute('data-action', a1 === 'mise' ? 'suit' : 'mise')
        expect(value).toMatch(/^\d+\/\d+$/)
      } else {
        await expect(cell).toContainText(fr['mt.br.pure'])
        await expect(cell).not.toContainText(fr['mt.br.mixed'])
        expect(value).toBe('1')
      }
    }
  }
  expect(mixed).toBeGreaterThan(0)
  expect(mixed).toBeLessThan(CARDS.length * A1S.length)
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

// Sous-sections #match-courbe et #match-donnes (EST-08, D-10) : la courbe du gain cumule, le curseur de donne, le parcours
// des donnes et le detail d'une donne. Les textes viennent des dictionnaires ; les valeurs se lisent dans les attributs
// data-*. La donne 30 est sur la page 2 de la liste (25 donnes par page) : on y arrive par « Page suivante ».

test('la courbe du gain cumule est une image nommee ; la legende HTML nomme les quatre series et le mot de leur style', async ({ page }) => {
  await page.goto('./')
  const curve = page.locator('#match-courbe')
  await expect(curve.getByTestId('mt-curve')).toHaveAttribute('role', 'img')
  await expect(curve.locator('#mt-curve-title')).toHaveText(fr['mt.curve.title'])
  const legend = curve.getByTestId('mt-curve-legend')
  await expect(legend.locator('li')).toHaveCount(IDS.length)
  for (const id of IDS) {
    const item = legend.getByTestId(`mt-curve-legend-${id}`)
    await expect(item).toContainText(fr[`mt.s.${id}`])
    await expect(item).toContainText(fr[`mt.style.${id}`])
  }
  // L'alternative textuelle : quatre lignes, une par J2, toujours visibles.
  await expect(curve.getByTestId('mt-curve-table').locator('tbody tr')).toHaveCount(IDS.length)
  for (const id of IDS) await expect(curve.getByTestId(`mt-curve-cum-${id}`)).toBeVisible()
})

test('le curseur de donne au clavier : Debut donne 0 partout, Fin donne le total exact de l\'oracle (moyenne observee x N)', async ({ page }) => {
  await page.goto('./')
  const scrub = page.getByTestId('mt-curve-scrub')
  await expect(scrub).toHaveAttribute('min', '0')
  await expect(scrub).toHaveAttribute('step', '1')
  const max = await scrub.getAttribute('max')
  expect(max).not.toBeNull()
  await scrub.focus()
  await scrub.press('Home')
  await expect(scrub).toHaveValue('0')
  for (const id of IDS) await expect(page.getByTestId(`mt-curve-cum-${id}`)).toHaveAttribute('data-value', '0')
  await scrub.press('End')
  await expect(scrub).toHaveValue(max!)
  const cumulative = Number(await page.getByTestId('mt-curve-cum-oracle').getAttribute('data-value'))
  expect(Number.isInteger(cumulative)).toBe(true)
  const mean = Number(await page.getByTestId('mt-mean-oracle').getAttribute('data-value'))
  // La moyenne observee est la somme des gains divisee par N : le total est son produit par N, a l'arrondi pres.
  expect(cumulative).toBe(Math.round(mean * Number(max)))
})

test('ouvrir la donne 30 : detail sous la table, bouton deplie, curseur sur 30, page 2 ; Echap referme et rend le focus', async ({ page }) => {
  await page.goto('./')
  const donnes = page.locator('#match-donnes')
  await expect(donnes.getByTestId('mt-deals-table')).toHaveAttribute('data-page', '1')
  await expect(donnes.getByTestId('mt-deal-row-30')).toHaveCount(0)
  await donnes.getByTestId('mt-deals-next').click()
  await expect(donnes.getByTestId('mt-deals-table')).toHaveAttribute('data-page', '2')

  const open = donnes.getByTestId('mt-deals-open-30')
  await expect(open).toHaveAttribute('aria-expanded', 'false')
  await open.click()
  const detail = donnes.getByTestId('mt-deal-detail')
  await expect(detail).toBeVisible()
  await expect(open).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('mt-curve-scrub')).toHaveValue('30')
  await expect(page.getByTestId('mt-curve-at')).toHaveAttribute('data-deal', '30')
  await expect(donnes.getByTestId('mt-deals-table')).toHaveAttribute('data-page', '2')
  await expect(donnes.getByTestId('mt-deal-row-30')).toHaveAttribute('aria-current', 'true')
  await expect(detail).toHaveAttribute('data-deal', '30')

  // Une seule donne ouverte : ouvrir la 31 referme la 30.
  await donnes.getByTestId('mt-deals-open-31').click()
  await expect(donnes.getByTestId('mt-deal-detail')).toHaveCount(1)
  await expect(donnes.getByTestId('mt-deal-detail')).toHaveAttribute('data-deal', '31')
  await expect(open).toHaveAttribute('aria-expanded', 'false')

  // Echap referme le detail et rend le focus au bouton qui l'a ouvert.
  await open.click()
  await expect(donnes.getByTestId('mt-deal-detail')).toHaveAttribute('data-deal', '30')
  await page.keyboard.press('Escape')
  await expect(donnes.getByTestId('mt-deal-detail')).toHaveCount(0)
  await expect(open).toBeFocused()
  await expect(open).toHaveAttribute('aria-expanded', 'false')
})

test('dans le detail, les quatre J2 jouent les memes cartes et le meme premier coup de J1, et le resume est dit', async ({ page }) => {
  await page.goto('./')
  const donnes = page.locator('#match-donnes')
  await donnes.getByTestId('mt-deals-open-3').click()
  const detail = donnes.getByTestId('mt-deal-detail')
  await expect(detail).toBeVisible()
  await expect(detail.locator('[data-testid^="mt-deal-line-"]')).toHaveCount(IDS.length)
  const first = await detail.getByTestId('mt-deal-line-em').getAttribute('data-a1')
  expect(['mise', 'check']).toContain(first)
  for (const id of IDS) {
    const line = detail.getByTestId(`mt-deal-line-${id}`)
    await expect(line).toHaveAttribute('data-a1', first!)
    await expect(line).toHaveAttribute('data-moves', new RegExp(`^${first}(,|$)`))
    await expect(line).toContainText(fr[`mt.s.${id}`])
  }
  // Le resume est calcule : « pareil » exactement quand les quatre suites de coups sont identiques.
  const moves = await Promise.all(IDS.map((id) => detail.getByTestId(`mt-deal-line-${id}`).getAttribute('data-moves')))
  const same = new Set(moves).size === 1
  await expect(detail.getByTestId('mt-deal-summary')).toHaveAttribute('data-same', same ? 'true' : 'false')
  await expect(detail.getByTestId('mt-deal-summary')).toHaveText(same ? fr['mt.deal.same'] : fr['mt.deal.differ'])
})

test('avec un detail ouvert, deplacer le curseur ouvre la donne choisie : curseur, ligne marquee et detail restent alignes', async ({ page }) => {
  await page.goto('./')
  const donnes = page.locator('#match-donnes')
  await donnes.getByTestId('mt-deals-open-3').click()
  const scrub = page.getByTestId('mt-curve-scrub')
  await scrub.focus()
  await scrub.press('ArrowRight')
  await expect(scrub).toHaveValue('4')
  await expect(donnes.getByTestId('mt-deal-detail')).toHaveAttribute('data-deal', '4')
  await expect(donnes.getByTestId('mt-deal-row-4')).toHaveAttribute('aria-current', 'true')
  await expect(donnes.getByTestId('mt-deals-open-4')).toHaveAttribute('aria-expanded', 'true')
})

test('« Page precedente » a la page 1 : le bouton reste actif au clavier (aria-disabled), un clic ne change pas de page', async ({ page }) => {
  await page.goto('./')
  const donnes = page.locator('#match-donnes')
  const prev = donnes.getByTestId('mt-deals-prev')
  await expect(prev).toHaveAttribute('aria-disabled', 'true')
  await expect(prev).not.toHaveAttribute('disabled', /.*/)
  await prev.click({ force: true })
  await expect(donnes.getByTestId('mt-deals-table')).toHaveAttribute('data-page', '1')
  await expect(donnes.getByTestId('mt-deal-row-1')).toHaveCount(1)
  await expect(donnes.getByTestId('mt-deal-row-25')).toHaveCount(1)
  await expect(donnes.getByTestId('mt-deal-row-26')).toHaveCount(0)
  await donnes.getByTestId('mt-deals-next').click()
  await expect(donnes.getByTestId('mt-deals-table')).toHaveAttribute('data-page', '2')
  await expect(prev).toHaveAttribute('aria-disabled', 'false')
})

test('changer la taille du match remet le curseur a la fin et referme le detail', async ({ page }) => {
  await page.goto('./')
  const donnes = page.locator('#match-donnes')
  await donnes.getByTestId('mt-deals-open-3').click()
  await expect(donnes.getByTestId('mt-deal-detail')).toBeVisible()
  await page.getByTestId('mt-size-100').check()
  await expect(donnes.getByTestId('mt-deal-detail')).toHaveCount(0)
  const scrub = page.getByTestId('mt-curve-scrub')
  await expect(scrub).toHaveAttribute('max', '100')
  await expect(scrub).toHaveValue('100')
  await expect(donnes.getByTestId('mt-deals-table')).toHaveAttribute('data-page', '1')
})

test('aucun « NaN » ni fond vert ou rouge dans #match-courbe et #match-donnes, a l\'ouverture comme apres un changement de taille ou de donne', async ({ page }) => {
  await page.goto('./')
  const curve = page.locator('#match-courbe')
  const donnes = page.locator('#match-donnes')
  await expect(curve).not.toContainText('NaN')
  await expect(donnes).not.toContainText('NaN')
  await donnes.getByTestId('mt-deals-open-3').click()
  await expect(donnes).not.toContainText('NaN')
  for (const size of [100, 3000]) {
    await page.getByTestId(`mt-size-${size}`).check()
    await expect(page.getByTestId('mt-curve-scrub')).toHaveValue(String(size))
    await expect(curve).not.toContainText('NaN')
    await expect(donnes).not.toContainText('NaN')
  }
  // Les gains ne sont jamais colores : aucun fond vert ou rouge sur les cellules de la table des donnes ni de la table de la courbe.
  await page.getByTestId('mt-size-1000').check()
  await donnes.getByTestId('mt-deals-open-3').click()
  const colored = await page.locator('#match-courbe td, #match-courbe th, #match-donnes td, #match-donnes th, [data-testid="mt-deal-detail"]').evaluateAll((els) =>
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
