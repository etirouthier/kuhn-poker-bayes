import { expect, test, type Page } from '@playwright/test'
import { DEFAULT_SEED, SEED_MAX } from '../src/core/rng'
import { fr } from '../src/i18n/fr'

// Module 3, sous-section #live-reglages : choix du prior parmi trois et graine du J1 cache. Les textes viennent des
// dictionnaires ; aucun nombre du jeu n'est ecrit en dur : la position se lit dans data-step du lecteur, les valeurs dans
// les attributs data-*. Le champ de graine du module 2 (est-seed) est le meme composant : il doit rester intact.

const PARAMS = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'] as const
const PRIORS = ['spec', 'flat', 'wrong'] as const

type Section = ReturnType<Page['locator']>

/** Attend que le lecteur soit a la position `k` (le calcul peut prendre du temps). */
async function atPosition(section: Section, k: number, timeout = 60_000): Promise<void> {
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', String(k), { timeout })
}

/** Moyennes a posteriori des six parametres a la position affichee (chaines `data-value` du moteur). */
async function means(section: Section): Promise<string[]> {
  const out: string[] = []
  for (const id of PARAMS) out.push((await section.getByTestId(`lv-post-${id}-mean`).getAttribute('data-value')) ?? 'absent')
  return out
}

/** Va a la main 10 et attend que le posterior de cette main soit affiche. */
async function atTen(section: Section): Promise<void> {
  await section.getByTestId('lv-jump-10').click()
  await atPosition(section, 10)
}

test('a l\'ouverture : trois pastilles dans l\'ordre spec, flat, wrong, la loi de generation cochee, la table du moteur', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const setup = section.locator('#live-reglages')
  await expect(setup).toBeVisible()
  await expect(setup.getByRole('heading', { name: fr['live.setup.title'] })).toBeVisible()
  const radios = setup.locator('input[type="radio"][name="lv-prior"]')
  await expect(radios).toHaveCount(3)
  const order = await radios.evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
  expect(order).toEqual(PRIORS.map((id) => `lv-prior-${id}`))
  await expect(setup.getByTestId('lv-prior-spec')).toBeChecked()
  await expect(setup.getByTestId('lv-prior-flat')).not.toBeChecked()
  await expect(setup.getByTestId('lv-prior-wrong')).not.toBeChecked()
  // Pas de prior libre : aucun curseur dans les reglages.
  await expect(setup.locator('input[type="range"]')).toHaveCount(0)
  // La table lit les lois du moteur : six lignes, moyenne exacte.
  await expect(setup.getByTestId('lv-prior-table').locator('tbody tr')).toHaveCount(6)
  for (const id of PARAMS) await expect(setup.getByTestId(`lv-prior-law-${id}-mean`)).toHaveAttribute('data-kind', 'exact')
  await expect(setup.getByTestId('lv-prior-why')).toHaveText(fr['live.prior.spec.why'])
  // Le lien de navigation interne mene aux reglages.
  await expect(section.getByRole('navigation', { name: fr['live.nav.aria'] }).getByRole('link', { name: fr['live.nav.setup'] })).toHaveAttribute(
    'href',
    '#live-reglages',
  )
})

test('« Trop confiant et decale » ramene a la main 0 : moyenne a posteriori de theta_R = 19/20, memes mains ensuite', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await atTen(section)
  const hand = await section.getByTestId('lv-obs-hand').innerText()
  const before = await means(section)

  await section.getByTestId('lv-prior-wrong').check()
  // Retour a la main 0, en pause : le prior seul.
  await atPosition(section, 0)
  await expect(section.getByText(fr['live.obs.pos.zero'])).toBeVisible()
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-playing', 'false')
  await expect(section.getByTestId('lv-obs-hand')).toHaveCount(0)
  await expect(section.getByTestId('lv-status')).toHaveText(
    fr['live.prior.changed'].replace('{prior}', fr['live.prior.wrong']),
  )
  await expect(section.getByText(fr['ctl.reset.auto'])).toBeAttached()
  await expect(section.getByTestId('lv-prior-wrong')).toBeChecked()
  await expect(section.getByTestId('lv-prior-why')).toHaveText(fr['live.prior.wrong.why'])
  // A la main 0, le posterior est le prior : Beta(19, 1) pour theta_R, soit 19/20.
  const mean = Number(await section.getByTestId('lv-post-theta_R-mean').getAttribute('data-value'))
  expect(Math.abs(mean - 19 / 20)).toBeLessThan(1e-12)
  const low = Number(await section.getByTestId('lv-post-theta_V-mean').getAttribute('data-value'))
  expect(Math.abs(low - 1 / 20)).toBeLessThan(1e-12)
  // La table des lois a priori suit le prior choisi.
  await expect(section.getByTestId('lv-prior-law-theta_V-mean')).toHaveAttribute('data-value', '1/20')
  await expect(section.getByTestId('lv-prior-law-theta_R-mean')).toHaveAttribute('data-value', '19/20')

  // Meme J1, memes mains : la main 10 est celle d'avant ; seul le posterior differe.
  await atTen(section)
  expect(await section.getByTestId('lv-obs-hand').innerText()).toBe(hand)
  expect(await means(section)).not.toEqual(before)
})

test('« Uniforme » : la moyenne a priori de theta_R vaut 1/2 a la main 0 et la phrase nomme la Bêta du moteur', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await atTen(section)
  await section.getByTestId('lv-prior-flat').check()
  await atPosition(section, 0)
  const mean = Number(await section.getByTestId('lv-post-theta_R-mean').getAttribute('data-value'))
  expect(Math.abs(mean - 1 / 2)).toBeLessThan(1e-12)
  const why = await section.getByTestId('lv-prior-why').innerText()
  expect(why).not.toContain('{')
  expect(why).toContain('Bêta(1, 1)')
})

test('graine invalide : la graine active est gardee, aria-invalid, message et annonce', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const seed = section.getByTestId('lv-seed')
  await expect(seed).toHaveValue(String(DEFAULT_SEED))
  await expect(section.getByTestId('lv-seed-new')).toHaveText(fr['live.seed.new'])
  await expect(section.locator('#lv-seed-hint')).toHaveText(fr['live.seed.hint'])
  const invalid = fr['est.seed.invalid'].replace('{max}', String(SEED_MAX))
  for (const typed of ['abc', '', '-5', '4294967296']) {
    await seed.fill(typed)
    await seed.press('Tab')
    await expect(seed, `« ${typed} »`).toHaveAttribute('aria-invalid', 'true')
    await expect(seed).toHaveValue(String(DEFAULT_SEED))
    await expect(section.getByTestId('lv-seed-error')).toContainText(invalid)
    await expect(section.getByTestId('lv-status')).toHaveText(invalid)
  }
  await seed.fill('0')
  await seed.press('Enter')
  await expect(seed).toHaveValue('0')
  await expect(seed).toHaveAttribute('aria-invalid', 'false')
  await expect(section.getByTestId('lv-seed-error')).toHaveCount(0)
})

test('la meme graine rejoue le meme J1 : 7 change le posterior de la main 10, 2026 le rend', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const seed = section.getByTestId('lv-seed')
  await atTen(section)
  const original = await means(section)
  const hand = await section.getByTestId('lv-obs-hand').innerText()

  await seed.fill('7')
  await seed.press('Enter')
  await expect(seed).toHaveValue('7')
  await expect(seed).toHaveAttribute('aria-invalid', 'false')
  await atPosition(section, 0)
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.seed.changed'].replace('{seed}', '7'))
  await atTen(section)
  expect(await means(section)).not.toEqual(original)

  await seed.fill(String(DEFAULT_SEED))
  await seed.press('Enter')
  await expect(seed).toHaveValue(String(DEFAULT_SEED))
  await atPosition(section, 0)
  await atTen(section)
  expect(await means(section)).toEqual(original)
  expect(await section.getByTestId('lv-obs-hand').innerText()).toBe(hand)
})

test('« Nouveau J1 » ecrit une graine visible, annonce le changement et ramene a la main 0', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const seed = section.getByTestId('lv-seed')
  await atTen(section)
  await section.getByTestId('lv-seed-new').click()
  await expect(seed).not.toHaveValue(String(DEFAULT_SEED))
  const drawn = await seed.inputValue()
  expect(drawn).toMatch(/^\d{1,10}$/)
  expect(Number(drawn)).toBeLessThanOrEqual(SEED_MAX)
  await expect(seed).toHaveAttribute('aria-invalid', 'false')
  await atPosition(section, 0)
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.seed.changed'].replace('{seed}', drawn))
})

test('le champ de graine du module 2 est intact et independant : est-seed change l\'estimation, pas lv-seed', async ({ page }) => {
  await page.goto('./')
  const live = page.locator('#apprentissage')
  const estimation = page.locator('#estimation')
  const estSeed = estimation.getByTestId('est-seed')
  const em = estimation.getByTestId('est-cmp-theta_V-em')
  await expect(estSeed).toHaveValue(String(DEFAULT_SEED))
  await expect(estimation.locator('#est-seed-hint')).toHaveText(fr['est.seed.hint'])
  await expect(estimation.getByTestId('est-seed-new')).toHaveText(fr['est.seed.new'])
  const originalEm = await em.getAttribute('data-value')
  await atTen(live)
  const originalMeans = await means(live)

  await estSeed.fill('5')
  await estSeed.press('Enter')
  await expect(estSeed).toHaveValue('5')
  await expect(em).not.toHaveAttribute('data-value', originalEm!)
  await expect(estimation.getByTestId('est-status')).toHaveText(fr['est.seed.changed'].replace('{seed}', '5'))
  // Le module 3 n'a pas bouge : sa graine, sa position et ses nombres.
  await expect(live.getByTestId('lv-seed')).toHaveValue(String(DEFAULT_SEED))
  await atPosition(live, 10)
  expect(await means(live)).toEqual(originalMeans)

  // Et inversement : changer la graine du module 3 laisse celle du module 2.
  await live.getByTestId('lv-seed').fill('9')
  await live.getByTestId('lv-seed').press('Enter')
  await atPosition(live, 0)
  await expect(estSeed).toHaveValue('5')
})

test('pas de defilement horizontal de la page avec les reglages', async ({ page }) => {
  await page.goto('./')
  await page.locator('#live-reglages').scrollIntoViewIfNeeded()
  const overflow = await page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
