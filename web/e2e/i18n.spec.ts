import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

// Textes importes des dictionnaires : le test ne recopie aucune chaine.

test('ouverture en francais (locale fr-FR) : html lang, titre, h1 sous le bandeau, bascule vers English', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page).toHaveTitle(fr['app.title'])
  await expect(page.locator('h1')).toHaveText(fr['app.title'])
  await expect(page.locator('header h1')).toHaveCount(0)

  const toggle = page.getByTestId('lang-toggle')
  await expect(toggle).toHaveText(fr['lang.toggle'])
  await expect(toggle).toHaveAttribute('lang', 'en')
  await expect(toggle).toHaveAttribute('aria-label', fr['lang.toggle.aria'])
})

test('le bandeau garde les deux bascules visibles, meme apres defilement', async ({ page }) => {
  await page.goto('./')
  await page.keyboard.press('End')
  await expect(page.getByTestId('lang-toggle')).toBeInViewport()
  await expect(page.getByTestId('display-fraction')).toBeAttached()
  await expect(page.getByTestId('display-decimal')).toBeAttached()
  const banner = await page.locator('header').boundingBox()
  expect(banner?.height).toBe(60)
})

test('basculer la langue ne perd aucun etat (alpha, affichage, valeur exacte)', async ({ page }) => {
  await page.goto('./')
  const hidden = page.getByTestId('hidden-probability')

  await page.getByTestId('alpha').fill('4')
  await page.getByTestId('display-decimal').check({ force: true })
  await expect(hidden).toHaveText('0,5')

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle(en['app.title'])
  await expect(page.getByTestId('lang-toggle')).toHaveText(en['lang.toggle'])
  await expect(page.getByTestId('alpha')).toHaveValue('4')
  await expect(page.getByTestId('display-decimal')).toBeChecked()
  await expect(hidden).toHaveAttribute('data-value', '1/2')
  await expect(hidden).toHaveText('0.5')

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.getByTestId('alpha')).toHaveValue('4')
  await expect(hidden).toHaveAttribute('data-value', '1/2')
  await expect(hidden).toHaveText('0,5')
})

test('une decimale non exacte porte le marqueur ≈, la fraction reste dans data-value', async ({ page }) => {
  await page.goto('./')
  const hidden = page.getByTestId('hidden-probability')
  const exact = await hidden.getAttribute('data-value')
  await page.getByTestId('display-decimal').check({ force: true })
  // alpha = 1/6 : la probabilite n'est pas une decimale finie a 4 chiffres.
  await expect(hidden).toHaveText(/^≈ 0,\d{4}$/)
  await page.getByTestId('lang-toggle').click()
  await expect(hidden).toHaveText(/^≈ 0\.\d{4}$/)
  await expect(hidden).toHaveAttribute('data-value', exact ?? '')
})

test.describe('navigateur en anglais', () => {
  test.use({ locale: 'en-US' })

  test('la page s ouvre en anglais', async ({ page }) => {
    await page.goto('./')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('h1')).toHaveText(en['app.title'])
    await expect(page.getByTestId('lang-toggle')).toHaveText(en['lang.toggle'])
  })
})
