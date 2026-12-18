import { expect, test, type Locator, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'

// Module 3, section #jouer-j2 (etape 2), plan 04-12 : graphique et table des valeurs d'action, courbe et table du gain cumule
// contre Nash, redemarrage confirme en ligne. Les textes viennent du dictionnaire ; aucun nombre du jeu n'est ecrit en dur : les
// gains se lisent dans les attributs data-value, la position du lecteur de l'etape 1 dans data-step.

// 390 px : la largeur la plus etroite de WEB-01 ; le graphique, les tables et la confirmation tiennent sans defilement horizontal.
test.use({ viewport: { width: 390, height: 844 } })

const actionButtons = (section: Locator): Locator => section.locator('[data-testid^="lv-a2-"]')

/** Attend que les valeurs de la main soient calculees : les deux boutons deviennent actifs. */
async function valuesReady(section: Locator): Promise<void> {
  await expect(actionButtons(section)).toHaveCount(2, { timeout: 60_000 })
  for (const button of await actionButtons(section).all()) {
    await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
  }
}

/** Joue la main en cours avec sa premiere action ; rend le gain net de la main (entier lu dans la page). */
async function playOne(section: Locator): Promise<number> {
  await valuesReady(section)
  await actionButtons(section).first().click()
  const result = section.getByTestId('lv-hand-result')
  await expect(result).toBeVisible()
  const gain = Number(await result.getAttribute('data-j2'))
  expect(Number.isInteger(gain)).toBe(true)
  return gain
}

/** Joue `n` mains ; la derniere reste terminee (sans « Main suivante »). Rend les gains de chaque main. */
async function playHands(section: Locator, n: number): Promise<number[]> {
  const gains: number[] = []
  for (let hand = 1; hand <= n; hand++) {
    gains.push(await playOne(section))
    if (hand < n) await section.getByTestId('lv-next-hand').click()
  }
  return gains
}

/** La page ne defile pas horizontalement : un graphique ou une table trop large ferait defiler tout le document. */
async function expectNoHorizontalScroll(page: Page, where: string): Promise<void> {
  // Pas de global document/window : le projet de typage des e2e n'a pas la bibliotheque DOM.
  const { scrollWidth, innerWidth } = await page.locator('html').evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    innerWidth: el.ownerDocument.defaultView?.innerWidth ?? 0,
  }))
  expect(scrollWidth, `defilement horizontal ${where}`).toBeLessThanOrEqual(innerWidth)
}

const valueOf = async (locator: Locator): Promise<number> => Number(await locator.getAttribute('data-value'))
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('pendant une decision : le graphique des valeurs d\'action et sa table, une ligne par action, aucune mise en avant', async ({ page }) => {
  const section = page.locator('#jouer-j2')
  await valuesReady(section)
  const chart = section.getByTestId('lv-ev-chart')
  await expect(chart).toBeVisible()
  await expect(chart).toHaveAttribute('role', 'img')
  // Meme ordre que les cartes, une ligne de table par action, deux lignes de graphique de meme forme.
  const cards = await section.locator('[data-testid^="lv-ev-"][data-action]').evaluateAll((els) => els.map((el) => el.getAttribute('data-action')))
  expect(cards).toHaveLength(2)
  const table = section.getByTestId('lv-ev-table')
  await expect(table).toBeVisible()
  await expect(table.locator('[data-testid^="lv-ev-row-"]')).toHaveCount(2)
  const rows = await table.locator('[data-testid^="lv-ev-row-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
  expect(rows).toEqual(cards.map((action) => `lv-ev-row-${action}`))
  const chartRows = await chart.locator('[data-testid^="lv-ev-chart-row-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
  expect(chartRows).toEqual(cards.map((action) => `lv-ev-chart-row-${action}`))
  // Meme grammaire pour les deux lignes : un nom, une barre a deux capuchons si la valeur est tiree (jamais pour une constante), un disque.
  const shapes = await chart.locator('[data-testid^="lv-ev-chart-row-"]').evaluateAll((els) =>
    els.map((el) => [...el.children].map((child) => child.tagName).join(',')),
  )
  for (const [i, action] of cards.entries()) {
    const drawn = (await section.getByTestId(`lv-ev-${action}-lo`).count()) > 0
    expect(shapes[i], action ?? '').toBe(drawn ? 'text,line,line,line,circle' : 'text,circle')
  }
  const texts = await chart.locator('text').allTextContents()
  for (const text of texts) expect(text).not.toMatch(/≈|[0-9][,.][0-9]/)
  // Chaque valeur de la table est celle de la carte : meme nombre, meme methode.
  for (const action of cards) {
    const mean = section.getByTestId(`lv-evt-${action}-mean`)
    await expect(mean).toHaveAttribute('data-value', /^-?\d/)
    await expect(mean).toHaveAttribute('data-value', (await section.getByTestId(`lv-ev-${action}-mean`).getAttribute('data-value')) ?? '')
  }
  await expectNoHorizontalScroll(page, 'avec le graphique et la table des valeurs')
  expect(await section.innerText()).not.toContain('NaN')
})

test('cinq mains : la courbe de gain, le curseur a la main 3 met a jour l\'ecart et la table', async ({ page }) => {
  test.setTimeout(240_000)
  const section = page.locator('#jouer-j2')
  await expect(section.getByTestId('lv-gain-empty')).toBeVisible()
  await expect(section.getByTestId('lv-gain-curve')).toHaveCount(0)
  const gains = await playHands(section, 5)
  const curve = section.getByTestId('lv-gain-curve')
  await expect(curve).toBeVisible()
  await expect(curve).toHaveAttribute('role', 'img')
  await expect(section.getByTestId('lv-gain-table')).toBeVisible()
  // A l'ouverture de la courbe, le curseur est sur la derniere main : cumul = somme de toutes les mains jouees.
  const scrub = section.getByTestId('lv-gain-scrub')
  await expect(scrub).toHaveAttribute('min', '1')
  await expect(scrub).toHaveAttribute('max', '5')
  await expect(scrub).toHaveValue('5')
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(sum(gains)))
  // WR-B02 (decision de l'utilisateur 2026-12-18) : avant « Reveler J1 », rien de Nash dans #jouer-j2, a aucune main du curseur.
  const nashTraces = section.locator('[data-testid*="nash" i], [data-series="nash"], [data-shape="triangle"], [data-testid="lv-gap"]')
  for (const hand of ['5', '3', '1', '5']) {
    await scrub.fill(hand)
    await expect(section.getByTestId('lv-gain-at')).toHaveAttribute('data-hand', hand)
    await expect(nashTraces).toHaveCount(0)
    await expect(section.locator('polyline')).toHaveCount(1)
    await expect(section.getByTestId('lv-gain-hidden')).toHaveText(fr['live.gain.nash.hidden'])
    await expect(section.getByTestId('lv-gain-cum-you')).toBeVisible()
  }
  const hiddenHtml = (await section.innerHTML()).toLowerCase()
  expect(hiddenHtml).not.toContain('data-series="nash"')
  expect(hiddenHtml).not.toContain('lv-gap')
  // Reveler J1 : la courbe de Nash apparait, avec son nombre, son trait, sa ligne de table et l'ecart.
  await section.getByTestId('lv-reveal-play').click()
  await expect(section.getByTestId('lv-gain-hidden')).toHaveCount(0)
  await expect(section.getByTestId('lv-gain-line-nash')).toHaveCount(1)
  await expect(section.locator('polyline')).toHaveCount(2)
  await expect(section.getByTestId('lv-gain-row-nash')).toBeVisible()
  // Curseur a la main 3 : le cumul de « Vous » est la somme des trois premieres mains, l'ecart est vous - Nash.
  await scrub.fill('3')
  await expect(section.getByTestId('lv-gain-at')).toHaveAttribute('data-hand', '3')
  await expect(curve).toHaveAttribute('data-hand', '3')
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(sum(gains.slice(0, 3))))
  const you = await valueOf(section.getByTestId('lv-gain-cum-you'))
  const nash = await valueOf(section.getByTestId('lv-gain-cum-nash'))
  expect(Number.isInteger(nash)).toBe(true)
  await expect(section.getByTestId('lv-gap')).toHaveAttribute('data-value', String(you - nash))
  // Un seul curseur : le retour a la main 5 redonne le cumul de la partie, sans lecture automatique.
  await scrub.fill('5')
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(sum(gains)))
  await expect(section.getByTestId('lv-gap')).toHaveAttribute('data-value', String((await valueOf(section.getByTestId('lv-gain-cum-you'))) - (await valueOf(section.getByTestId('lv-gain-cum-nash')))))
  // Ni vert ni rouge : l'ecart a la meme couleur que le texte de la page.
  const colors = await section.getByTestId('lv-gap').evaluate((el) => {
    const view = el.ownerDocument.defaultView!
    return [view.getComputedStyle(el.querySelector('.gap-value')!).color, view.getComputedStyle(el.ownerDocument.body).color]
  })
  expect(colors[0]).toBe(colors[1])
  await expectNoHorizontalScroll(page, 'avec la courbe de gain')
  expect(await section.innerText()).not.toContain('NaN')
})

test('recommencer : Echap annule et rend le focus ; confirmer repart de la main 1, l\'etape 1 est gardee', async ({ page }) => {
  test.setTimeout(240_000)
  const apprentissage = page.locator('#apprentissage')
  const section = page.locator('#jouer-j2')
  // Position de l'etape 1 : on avance le lecteur de deux pas avant de jouer.
  await apprentissage.getByTestId('lv-next').click()
  await expect(apprentissage.getByTestId('lv-controls')).toHaveAttribute('data-step', '1')
  await apprentissage.getByTestId('lv-next').click()
  await expect(apprentissage.getByTestId('lv-controls')).toHaveAttribute('data-step', '2', { timeout: 60_000 })

  // Avant toute main terminee : pas de bouton.
  await valuesReady(section)
  await expect(section.getByTestId('lv-restart')).toHaveCount(0)

  const gains = await playHands(section, 2)
  await section.getByTestId('lv-next-hand').click()
  await valuesReady(section)
  const restart = section.getByTestId('lv-restart')
  await expect(restart).toBeVisible()
  await expect(section.getByTestId('lv-restart-confirm')).toHaveCount(0)
  await expect(apprentissage.getByTestId('lv-next')).toHaveAttribute('aria-disabled', 'true')

  // Echap : la confirmation se ferme, la partie est intacte, le focus est sur « Recommencer la partie ».
  await restart.click()
  const confirm = section.getByTestId('lv-restart-confirm')
  const cancel = section.getByTestId('lv-restart-cancel')
  await expect(section.getByText(fr['live.restart.warn'])).toBeVisible()
  await expect(confirm).toHaveText(fr['live.restart.confirm'].replace('{k}', '2'))
  await expect(cancel).toHaveText(fr['live.restart.cancel'])
  await expect(cancel).toBeFocused()
  await expect(page.locator('dialog, [role="dialog"]')).toHaveCount(0)
  await expectNoHorizontalScroll(page, 'avec la confirmation ouverte')
  await page.keyboard.press('Escape')
  await expect(confirm).toHaveCount(0)
  await expect(section.getByTestId('lv-restart')).toBeFocused()
  await expect(section.getByTestId('lv-hand-count')).toHaveText(
    fr['live.play.count'].replace('{k}', '3').replace('{n}', '4'),
  )
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(sum(gains)))

  // « Garder la partie » : meme resultat.
  await section.getByTestId('lv-restart').click()
  await section.getByTestId('lv-restart-cancel').click()
  await expect(section.getByTestId('lv-restart')).toBeFocused()
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(sum(gains)))

  // Confirmer : le bloc vide revient, la main 1 se rejoue, les verrous sont leves, l'etape 1 est gardee.
  await section.getByTestId('lv-restart').click()
  await section.getByTestId('lv-restart-confirm').click()
  await expect(section.getByText(fr['live.gain.empty.title'])).toBeVisible()
  await expect(section.getByTestId('lv-gain-curve')).toHaveCount(0)
  await expect(section.getByTestId('lv-hand-count')).toHaveText(fr['live.play.count'].replace('{k}', '1').replace('{n}', '2'))
  await expect(section.getByTestId('lv-restart')).toHaveCount(0)
  await expect(apprentissage.getByTestId('lv-status')).toHaveText(fr['live.restart.done'])
  await expect(apprentissage.getByTestId('lv-next')).not.toHaveAttribute('aria-disabled', 'true')
  await expect(apprentissage.getByTestId('lv-controls')).toHaveAttribute('data-step', '2')
  await valuesReady(section)
  await expect(actionButtons(section).first()).toBeFocused()
  expect(await page.locator('main').innerText()).not.toContain('NaN')

  // La partie repart : une main jouee donne un cumul egal a son gain.
  const again = await playOne(section)
  await expect(section.getByTestId('lv-gain-cum-you')).toHaveAttribute('data-value', String(again))
  await expect(section.getByTestId('lv-gain-scrub')).toHaveAttribute('max', '1')
})
