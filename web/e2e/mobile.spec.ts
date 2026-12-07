import { expect, test, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'

// WEB-01 : a 390 px de large, la page ne defile jamais horizontalement, a l'ouverture, a chaque ancre et
// dans la situation qui affiche le tableau d'esperance le plus large (Collant, Roi, check).
test.use({ viewport: { width: 390, height: 844 } })

const ANCHORS = ['regles', 'main-jouable', 'reseau', 'calculateur'] as const

async function overflow(page: Page): Promise<{ scrollWidth: number; innerWidth: number }> {
  // Pas de global document/window : le projet de typage des e2e n'a pas la bibliotheque DOM.
  return page.locator('html').evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    innerWidth: el.ownerDocument.defaultView?.innerWidth ?? 0,
  }))
}

async function expectNoHorizontalScroll(page: Page, where: string) {
  const { scrollWidth, innerWidth } = await overflow(page)
  expect(scrollWidth, `defilement horizontal ${where}`).toBeLessThanOrEqual(innerWidth)
}

/** Erreurs de console et reponses >= 400, a verifier en fin de test. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console : ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror : ${e.message}`))
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()} : ${r.url()}`)
  })
  return problems
}

test('390 px : aucun defilement horizontal a l ouverture ni apres chaque ancre', async ({ page }) => {
  const problems = watch(page)
  await page.goto('./')
  await expectNoHorizontalScroll(page, 'a l ouverture')
  for (const id of ANCHORS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `a #${id}`)
  }
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  for (const name of [fr['nav.rules'], fr['nav.hand'], fr['nav.network'], fr['nav.calculator']]) {
    await nav.getByRole('link', { name, exact: true }).click()
    await expectNoHorizontalScroll(page, `apres le lien « ${name} »`)
  }
  expect(problems).toEqual([])
})

test('390 px : la main jouable, son resultat et ses boutons tiennent dans la largeur, boutons de 44 px', async ({
  page,
}) => {
  const problems = watch(page)
  await page.goto('./')
  await page.locator('#main-jouable').scrollIntoViewIfNeeded()
  const buttons = page.locator('#main-jouable [data-testid^="hand-a2-"]')
  await expect(buttons).toHaveCount(2)
  for (let i = 0; i < 2; i++) {
    const box = await buttons.nth(i).boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  }
  await buttons.first().click()
  await expect(page.getByTestId('hand-result')).toHaveAttribute('data-j2', /^-?\d+$/)
  await expectNoHorizontalScroll(page, 'apres une main jouee')
  for (const id of ['hand-analyse', 'hand-new']) {
    const box = await page.getByTestId(id).boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  }
  expect(problems).toEqual([])
})

test('390 px : profil Collant, Roi et check (tableau d esperance le plus large), sans defilement horizontal', async ({
  page,
}) => {
  const problems = watch(page)
  await page.goto('./')
  await page.getByTestId('profile-collant').check()
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  await expect(page.getByTestId('a1-check')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#calculateur').scrollIntoViewIfNeeded()
  await expectNoHorizontalScroll(page, 'avec Collant, Roi, check')
  await page.getByTestId('lang-toggle').click()
  await expectNoHorizontalScroll(page, 'avec Collant, Roi, check, en anglais')
  expect(problems).toEqual([])
})
