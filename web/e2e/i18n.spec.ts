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

test('basculer la langue conserve l etat complet : profil, curseurs, cartes, action, affichage (WEB-02, D-06)', async ({ page }) => {
  // Releve tout l'etat visible : les valeurs exactes sont lues dans data-value, jamais dans le texte.
  const attrs = (sel: string, name: string) =>
    page.locator(sel).evaluateAll((els, n) => els.map((e) => e.getAttribute(n)), name)
  const snapshot = async () => {
    const values = async (sel: string, read: 'value' | 'checked') => {
      const out: (string | boolean)[] = []
      for (const input of await page.locator(sel).all()) {
        out.push(read === 'value' ? await input.inputValue() : await input.isChecked())
      }
      return out
    }
    return {
      c2: await attrs('[data-testid^="c2-"]', 'aria-pressed'),
      a1: await attrs('[data-testid^="a1-"]', 'aria-pressed'),
      profile: await values('[data-testid^="profile-"]', 'checked'),
      display: await values('[data-testid^="display-"]', 'checked'),
      alpha: await values('[data-testid="alpha"]', 'value'),
      cursors: await values('[data-testid^="cursor-"]', 'value'),
      bayes: await attrs('[data-testid^="bayes-row-"] [data-value]', 'data-value'),
      ev: await attrs('[data-testid^="ev-value-"] [data-value]', 'data-value'),
      hidden: await attrs('[data-testid="hidden-probability"]', 'data-value'),
    }
  }
  const label = (id: string) => page.locator('label', { has: page.getByTestId(id) })

  await page.goto('./')
  await page.getByTestId('c2-D').click()
  await page.getByTestId('a1-mise').click()
  await page.getByTestId('profile-bluffeur').check()
  await page.getByTestId('display-decimal').check({ force: true })
  await expect(page.getByTestId('profile-bluffeur')).toBeChecked()
  const before = await snapshot()
  expect(before.cursors).toHaveLength(6)

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(label('profile-bluffeur')).toHaveText(en['profile.bluffeur.name'])
  await expect(label('cursor-bet-V')).toContainText('θ_J')
  expect(await snapshot()).toEqual(before)

  // Reglage libre : toucher un curseur bascule en « Libre », et la bascule de langue le conserve.
  await page.getByTestId('cursor-call-D').fill('3')
  await expect(page.getByTestId('profile-libre')).toBeChecked()
  const free = await snapshot()
  expect(free.cursors[3]).toBe('3')

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(label('profile-libre')).toHaveText(fr['profile.libre.name'])
  await expect(label('cursor-bet-V')).toContainText('θ_V')
  expect(await snapshot()).toEqual(free)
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
