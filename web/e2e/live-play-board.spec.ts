import { expect, test, type Locator, type Page } from '@playwright/test'
import { handAxisMax } from '../src/core/posterior/constants'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { fr } from '../src/i18n/fr'

// Module 3, section #live-posterior (etape 2) : le posterior compact de toutes les mains vues, l'indicateur LIVE-10 calcule sur
// les seules mains de la partie, les bandes de l'etape 1 prolongees par la partie. Les textes viennent des dictionnaires ; les
// nombres se lisent dans les attributs data-*. Le lecteur de l'etape 1 reste a la position 0 : le posterior de la partie est
// celui des seules mains jouees, donc `{k}` = nombre de mains jouees.

/** Les deux boutons d'action de la main en cours (la page n'en montre jamais plus de deux). */
const actionButtons = (section: Locator): Locator => section.locator('[data-testid^="lv-a2-"]')

/** Attend que les valeurs de la main soient calculees : les deux boutons deviennent actifs. */
async function valuesReady(section: Locator): Promise<void> {
  await expect(actionButtons(section)).toHaveCount(2, { timeout: 60_000 })
  for (const button of await actionButtons(section).all()) {
    await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
  }
}

/** Joue une main sans jamais miser apres un check de J1 : « check » quand il est legal, sinon « couche ». Puis main suivante. */
async function playHandNeverBetting(section: Locator): Promise<void> {
  await valuesReady(section)
  const check = section.getByTestId('lv-a2-check')
  if ((await check.count()) > 0) await check.click()
  else await section.getByTestId('lv-a2-couche').click()
  await expect(section.getByTestId('lv-hand-result')).toBeVisible()
  await section.getByTestId('lv-next-hand').click()
}

const learnStates = (section: Locator): Promise<(string | null)[]> =>
  section.locator('[data-testid^="lv-s2-learn-phi_"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-state')))

async function open(page: Page): Promise<{ section: Locator; post: Locator }> {
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  await valuesReady(section)
  return { section, post: section.locator('#live-posterior') }
}

test('#live-posterior : six cartes compactes, un panneau de methode, la table et l\'indicateur de la partie, sans bande', async ({ page }) => {
  const { section, post } = await open(page)
  await expect(post).toBeVisible()
  await expect(section.locator('nav').getByRole('link', { name: fr['live.nav.post'], exact: true })).toHaveAttribute('href', '#live-posterior')
  for (const param of PARAM_IDS) {
    await expect(post.getByTestId(`lv-s2-card-${param}`)).toBeVisible()
    await expect(post.getByTestId(`lv-s2-density-${param}`)).toBeVisible()
    await expect(post.getByTestId(`lv-s2-band-${param}`)).toHaveCount(0)
    await expect(post.getByTestId(`lv-s2-learn-${param}`)).toHaveAttribute(
      'data-state',
      param.startsWith('theta') ? 'always' : 'pending',
    )
  }
  await expect(post.getByTestId('lv-s2-method-panel')).toBeVisible()
  await expect(post.getByTestId('lv-s2-post-table')).toBeVisible()
  await expect(post.getByText(fr['live.learn.scope.play'])).toBeVisible()
  await expect(post.getByText(fr['live.learn.scope.obs'])).toHaveCount(0)
  await expect(post.getByTestId('lv-play-bands-toggle')).toHaveAttribute('aria-expanded', 'false')
  // L'etape 1 garde ses identifiants : une seule carte par parametre dans la page, deux instances bien distinctes.
  await expect(page.getByTestId('lv-card-theta_V')).toHaveCount(1)
  await expect(page.getByTestId('lv-s2-card-theta_V')).toHaveCount(1)
})

test('jouer sans jamais miser apres un check : un phi « non appris », la phrase nomme la carte, les bandes se prolongent', async ({ page }) => {
  test.setTimeout(240_000)
  const { section, post } = await open(page)
  let played = 0
  let unfed: (string | null)[] = []
  while (played < 20) {
    await playHandNeverBetting(section)
    played += 1
    unfed = await learnStates(section)
    if (unfed.includes('unfed')) break
  }
  expect(unfed, `aucune occasion en ${played} mains`).toContain('unfed')

  // L'etat vient des mains jouees : les phi sans occasion restent « pas encore d'occasion », jamais « non appris ».
  for (const state of unfed) expect(['pending', 'unfed']).toContain(state)
  const sentence = post.locator('[data-testid^="lv-s2-unfed-"]').first()
  await expect(sentence).toBeVisible()
  const testid = (await sentence.getAttribute('data-testid'))!
  const card = testid.slice(-1) as 'V' | 'D' | 'R'
  const tail = fr['live.learn.unfed.long'].split('{name}')[0]!.split('{k}')[1]!
  await expect(sentence).toContainText(`${tail}${fr[`card.${card}.name`]}`)
  await expect(post.getByTestId(`lv-s2-learn-phi_${card}`)).toHaveAttribute('data-state', 'unfed')
  // Chaque theta reste « alimente a chaque main ».
  for (const param of PARAM_IDS.filter((p) => p.startsWith('theta'))) {
    await expect(post.getByTestId(`lv-s2-learn-${param}`)).toHaveAttribute('data-state', 'always')
  }

  // Le panneau de methode nomme le nombre de mains du posterior : celles de la partie, a la suite du lecteur (position 0).
  const line = fr['live.method.exact.line'].replace('{k}', String(played)).split('{m}')[0]!.trim()
  await expect(post.getByTestId('lv-s2-method-line')).toContainText(line, { timeout: 60_000 })

  // Les bandes : repliees par defaut, puis les six, prolongees par les mains de la partie.
  const toggle = post.getByTestId('lv-play-bands-toggle')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  const box = await toggle.boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  for (const param of PARAM_IDS) {
    const band = post.getByTestId(`lv-s2-band-${param}`)
    await expect(band).toBeVisible()
    await expect(band).toHaveAttribute('data-axis-max', String(handAxisMax(played)))
    await expect(post.getByTestId(`lv-s2-band-${param}-stage`)).toHaveCount(1)
    await expect(post.getByTestId(`lv-s2-band-${param}-now`)).toHaveAttribute('data-k', String(played), { timeout: 60_000 })
  }
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(post.getByTestId('lv-s2-band-theta_V')).toHaveCount(0)
})

test('une seule page, un seul jeu d\'identifiants : aucun id en double, tout flottant marque, jamais « NaN »', async ({ page }) => {
  test.setTimeout(240_000)
  const { section, post } = await open(page)
  for (let i = 0; i < 3; i++) await playHandNeverBetting(section)
  await valuesReady(section)
  await post.getByTestId('lv-play-bands-toggle').click()
  await expect(post.getByTestId('lv-s2-band-theta_V')).toBeVisible()
  const duplicated = await page.locator('body').evaluate((body) => {
    const ids = [...body.ownerDocument.querySelectorAll('[id]')].map((el) => el.id)
    return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
  })
  expect(duplicated).toEqual([])
  const testids = await page.locator('body').evaluate((body) => {
    const all = [...body.ownerDocument.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid') ?? '')
    return [...new Set(all.filter((id, i) => all.indexOf(id) !== i))]
  })
  // La pastille de methode est un composant sans prefixe, partage par construction.
  expect(testids.filter((id) => id !== 'lv-method-badge' && !id.startsWith('lv-method-badge'))).toEqual([])
  const unmarked = await section.evaluate((root) =>
    [...root.querySelectorAll('[data-kind="float"]')].filter((el) => el.closest('[data-source]') === null).map((el) => el.outerHTML),
  )
  expect(unmarked).toEqual([])
  expect(await section.innerText()).not.toContain('NaN')
})
