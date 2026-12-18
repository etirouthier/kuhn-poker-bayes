import { expect, test, type Locator, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'

// Module 3, plan 04-13 : « Reveler J1 » depuis l'etape 1 et depuis l'etape 2. Avant le clic, rien de la vraie CPD n'est dans la
// page (aucun [data-source="truth"], aucune marque, aucune colonne) ; apres, six marques de verite, la table a deux colonnes de
// plus, le rapport selon le prior. Les textes viennent du dictionnaire ; aucun nombre du jeu n'est ecrit en dur.

const PARAMS = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'] as const

const actionButtons = (section: Locator): Locator => section.locator('[data-testid^="lv-a2-"]')

/** Attend que les valeurs de la main soient calculees : les deux boutons d'action deviennent actifs. */
async function valuesReady(section: Locator): Promise<void> {
  await expect(actionButtons(section)).toHaveCount(2, { timeout: 60_000 })
  for (const button of await actionButtons(section).all()) {
    await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
  }
}

/** Joue la main en cours avec sa premiere action et attend son resultat. */
async function playOne(section: Locator): Promise<void> {
  await valuesReady(section)
  await actionButtons(section).first().click()
  await expect(section.getByTestId('lv-hand-result')).toBeVisible()
}

/** Joue `n` mains ; la derniere reste terminee. */
async function playHands(section: Locator, n: number): Promise<void> {
  for (let hand = 1; hand <= n; hand++) {
    await playOne(section)
    if (hand < n) await section.getByTestId('lv-next-hand').click()
  }
}

/** Espace vertical entre le bas de `above` et le haut de `below` (negatif si elles se chevauchent). */
async function gapBetween(above: Locator, below: Locator): Promise<number> {
  const a = await above.boundingBox()
  const b = await below.boundingBox()
  expect(a, 'boite du haut').not.toBeNull()
  expect(b, 'boite du bas').not.toBeNull()
  return b!.y - (a!.y + a!.height)
}

/** Aucune valeur de la vraie CPD dans la page : ni marque de source « truth », ni marque de graphique, ni colonne, ni rapport. */
async function expectNoTruth(page: Page): Promise<void> {
  await expect(page.locator('[data-source="truth"]')).toHaveCount(0)
  await expect(page.locator('[data-testid^="lv-truth-mark-"]')).toHaveCount(0)
  await expect(page.locator('[data-testid^="lv-truth-line-"]')).toHaveCount(0)
  await expect(page.getByTestId('lv-reveal-report')).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: fr['live.col.truth'], exact: true })).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: fr['live.col.inside'], exact: true })).toHaveCount(0)
}

test('avant la revelation : aucune vraie valeur dans la page, bouton neutre a 24 px au moins des controles de lecture', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await expect(section.getByTestId('lv-board')).toBeVisible()
  await expectNoTruth(page)

  const button = section.getByTestId('lv-reveal-obs')
  await expect(button).toBeVisible()
  await expect(button).toHaveText(fr['live.reveal.run'])
  expect(await button.evaluate((el) => el.tagName)).toBe('BUTTON')
  expect(await gapBetween(section.getByTestId('lv-controls'), button)).toBeGreaterThanOrEqual(24)
  // Le bouton de l'etape 2 existe aussi, dans #live-main.
  await expect(page.locator('#live-main').getByTestId('lv-reveal-play')).toHaveText(fr['live.reveal.run'])
})

test('reveler a la main 0 : rapport, marques sur les six graphiques, table a deux colonnes de plus, les deux boutons disent « revele »', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await expect(section.getByTestId('lv-board')).toBeVisible()

  await section.getByTestId('lv-reveal-obs').click()

  // Le bouton cede la place au texte, sous le meme identifiant, a l'etape 1 comme a l'etape 2.
  const done = section.getByTestId('lv-reveal-obs')
  await expect(done).toHaveText(fr['live.reveal.done'])
  await expect(done).not.toHaveAttribute('role', 'status')
  await expect(page.locator('#live-main').getByTestId('lv-reveal-play')).toHaveText(fr['live.reveal.done'])
  await expect(page.locator('#live-main').getByTestId('lv-reveal-play')).not.toHaveAttribute('role', 'status')
  // WR-B03 : la revelation est annoncee une seule fois, par la zone de statut du module.
  await expect(page.locator('[role="status"]').filter({ hasText: fr['live.reveal.done'] })).toHaveCount(1)
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.reveal.done'])

  const report = section.getByTestId('lv-reveal-report')
  await expect(report).toBeVisible()
  await expect(report).toHaveAttribute('role', 'region')
  await expect(report.getByTestId('lv-reveal-at')).toHaveText(fr['live.reveal.at'].replace('{n}', '0'))
  await expect(report.locator('[data-testid^="lv-reveal-sentence-"]')).toHaveCount(6)
  await expect(report.getByTestId('lv-reveal-count')).toBeVisible()
  await expect(report.getByTestId('lv-reveal-edge')).toHaveText(fr['live.reveal.edge'])
  await expect(report.getByTestId('lv-reveal-kind-note')).toHaveText(fr['live.truth.kind.note'])

  // Une marque sur chaque densite (losange + trait) et sur chaque bande (ligne + losange).
  await expect(section.locator('[data-testid^="lv-truth-mark-"]')).toHaveCount(6)
  await expect(section.locator('[data-testid^="lv-truth-line-"]')).toHaveCount(6)
  for (const id of PARAMS) {
    await expect(section.getByTestId(`lv-density-${id}`).getByTestId(`lv-truth-mark-${id}`)).toHaveCount(1)
    await expect(section.getByTestId(`lv-band-${id}`).getByTestId(`lv-truth-line-${id}`)).toHaveCount(1)
    // Aucun texte de graphique ne porte la valeur : seules les graduations (constantes) restent.
    for (const testid of [`lv-density-${id}`, `lv-band-${id}`]) {
      for (const text of await section.getByTestId(testid).locator('text').allTextContents()) expect(text).not.toContain('≈')
    }
  }

  // La table : deux colonnes de plus, six vraies valeurs et six verdicts avec coche ou croix et oui / non.
  const table = section.getByTestId('lv-post-table')
  await expect(table.getByRole('columnheader', { name: fr['live.col.truth'], exact: true })).toHaveCount(1)
  await expect(table.getByRole('columnheader', { name: fr['live.col.inside'], exact: true })).toHaveCount(1)
  for (const id of PARAMS) {
    await expect(table.getByTestId(`lv-post-${id}-truth`)).toHaveAttribute('data-source', 'truth')
    const inside = table.getByTestId(`lv-post-${id}-inside`)
    await expect(inside).toHaveAttribute('data-inside', /^(true|false)$/)
    await expect(inside.locator('svg')).toHaveCount(1)
    await expect(inside).toContainText(new RegExp(`^\\s*(${fr['live.inside.yes']}|${fr['live.inside.no']})\\s*$`))
  }

  // Aucun flottant sans marque de source, aucun « NaN ».
  const unmarked = await section.evaluate((root) =>
    [...root.querySelectorAll('[data-kind="float"]')].filter((el) => el.closest('[data-source]') === null).length,
  )
  expect(unmarked).toBe(0)
  expect(await section.innerText()).not.toContain('NaN')
})

test('le texte d\'attente suit le prior : « Uniforme » dit expect.other, la loi de generation dit expect.spec', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await expect(section.getByTestId('lv-board')).toBeVisible()
  await section.getByTestId('lv-reveal-obs').click()

  const report = section.getByTestId('lv-reveal-report')
  await expect(report.getByTestId('lv-reveal-expect-spec')).toContainText(fr['live.reveal.expect.spec'].split('{level}')[0]!.trim())
  await expect(report.getByTestId('lv-reveal-expect-spec')).toContainText('en moyenne sur les J1 tirés de la loi de génération')
  await expect(report.getByTestId('lv-reveal-expect-other')).toHaveCount(0)

  // Changer le prior garde la revelation et change le texte d'attente.
  await section.getByTestId('lv-prior-flat').check()
  await expect(section.getByTestId('lv-prior-flat')).toBeChecked()
  await expect(report).toBeVisible()
  await expect(report.getByTestId('lv-reveal-expect-other')).toContainText(fr['live.reveal.expect.other'].split('{level}')[0]!.trim())
  await expect(report.getByTestId('lv-reveal-expect-spec')).toHaveCount(0)
  expect(await report.innerText()).not.toContain('en moyenne sur les J1')
  await expect(section.locator('[data-testid^="lv-truth-mark-"]')).toHaveCount(6)

  await section.getByTestId('lv-prior-wrong').check()
  await expect(report.getByTestId('lv-reveal-expect-other')).toBeVisible()
  await expect(report.getByTestId('lv-reveal-expect-spec')).toHaveCount(0)
})

test('depuis l\'etape 2 : le reglage est verrouille, la revelation arrive apres trois mains, survit au redemarrage et tombe avec une nouvelle graine', async ({ page }) => {
  test.setTimeout(300_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const play = page.locator('#jouer-j2')
  await expect(section.getByTestId('lv-board')).toBeVisible()
  await expectNoTruth(page)

  // Premiere decision : le prior, la graine et « Nouveau J1 » sont verrouilles (D-19) ; un clic ne change rien.
  await playOne(play)
  const seed = section.getByTestId('lv-seed')
  const seedBefore = await seed.inputValue()
  await expect(section.getByTestId('lv-prior-flat')).toHaveAttribute('aria-disabled', 'true')
  await expect(seed).toHaveAttribute('aria-disabled', 'true')
  await expect(section.getByTestId('lv-seed-new')).toHaveAttribute('aria-disabled', 'true')
  await section.getByTestId('lv-prior-flat').click({ force: true })
  await expect(section.getByTestId('lv-prior-spec')).toBeChecked()
  // aria-disabled compte pour « desactive » chez Playwright : `force` envoie quand meme le geste, et la page doit le refuser.
  await section.getByTestId('lv-seed-new').click({ force: true })
  await expect(seed).toHaveValue(seedBefore)
  await seed.fill(String(Number(seedBefore) + 1), { force: true })
  await seed.press('Tab')
  await expect(seed).toHaveValue(seedBefore)
  await expectNoTruth(page)

  // Trois mains, puis la revelation depuis l'etape 2 : « Recommencer » est la, a 24 px au moins du bouton.
  await play.getByTestId('lv-next-hand').click()
  await playHands(play, 2)
  const reveal = play.getByTestId('lv-reveal-play')
  await expect(reveal).toHaveText(fr['live.reveal.run'])
  expect(await gapBetween(reveal, play.getByTestId('lv-restart'))).toBeGreaterThanOrEqual(24)
  await reveal.click()

  await expect(play.getByTestId('lv-reveal-play')).toHaveText(fr['live.reveal.done'])
  await expect(section.getByTestId('lv-reveal-obs')).toHaveText(fr['live.reveal.done'])
  await expect(section.getByTestId('lv-reveal-report')).toBeVisible()
  await expect(section.locator('[data-testid^="lv-truth-mark-"]')).toHaveCount(6)
  expect(await page.locator('main').innerText()).not.toContain('NaN')

  // Un redemarrage confirme garde la revelation (D-14) et leve les verrous.
  await play.getByTestId('lv-restart').click()
  await play.getByTestId('lv-restart-confirm').click()
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.restart.done'])
  await expect(section.getByTestId('lv-reveal-report')).toBeVisible()
  await expect(section.locator('[data-testid^="lv-truth-mark-"]')).toHaveCount(6)
  await expect(play.getByTestId('lv-reveal-play')).toHaveText(fr['live.reveal.done'])
  await expect(section.getByTestId('lv-prior-flat')).not.toHaveAttribute('aria-disabled', 'true')

  // Une nouvelle graine saisie : un autre J1, la revelation tombe et la page ne contient plus rien de la verite.
  const next = String(Number(seedBefore) + 1)
  await seed.fill(next)
  await seed.press('Tab')
  await expect(seed).toHaveValue(next)
  await expectNoTruth(page)
  await expect(section.getByTestId('lv-reveal-obs')).toHaveText(fr['live.reveal.run'])
  await expect(play.getByTestId('lv-reveal-play')).toHaveText(fr['live.reveal.run'])
})

test.describe('390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('apres la revelation : la table a deux colonnes de plus et le rapport tiennent sans defilement horizontal de la page', async ({ page }) => {
    await page.goto('./')
    const section = page.locator('#apprentissage')
    await expect(section.getByTestId('lv-board')).toBeVisible()
    await section.getByTestId('lv-reveal-obs').click()
    await expect(section.getByTestId('lv-reveal-report')).toBeVisible()
    const { scrollWidth, innerWidth } = await page.locator('html').evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      innerWidth: el.ownerDocument.defaultView?.innerWidth ?? 0,
    }))
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
    expect(await gapBetween(section.getByTestId('lv-controls'), section.getByTestId('lv-reveal-report'))).toBeGreaterThan(0)
  })
})
