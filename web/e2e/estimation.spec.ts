import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

// Les six parametres, dans l'ordre de la table. Liste locale : le store du module est un fichier a runes Svelte,
// que Playwright (Node) ne compile pas.
const PARAM_IDS = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'] as const

// Module 2, section #estimation : la table de comparaison vraie valeur / naif / EM a l'ouverture (profil trop prudent,
// J2 Nash, 1 000 donnes, graine par defaut). Les textes viennent des dictionnaires ; aucun nombre estime n'est ecrit en
// dur (l'historique est rejoue a l'identique par la graine, les valeurs sont lues dans data-value).

test('la navigation globale mene a #estimation, apres #inference', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['nav.estimation'], exact: true })
  await expect(link).toHaveAttribute('href', '#estimation')
  await link.click()
  await expect(page).toHaveURL(/#estimation$/)
  await expect(page.locator('#estimation')).toBeVisible()
  await expect(page.locator('#est-title')).toHaveText(fr['est.title'])
  const order = await page.locator('main').evaluate((main) => {
    const ids = ['inference', 'estimation']
    return ids.map((id) => {
      const el = main.querySelector(`#${id}`)
      return el === null ? -1 : Array.prototype.indexOf.call(main.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1])
})

test('la table de comparaison a six lignes, et la colonne EM est en flottants « ≈ »', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  await expect(section.getByTestId('est-cmp-table').locator('tbody tr')).toHaveCount(PARAM_IDS.length)
  for (const id of PARAM_IDS) {
    const exact = section.getByTestId(`est-cmp-${id}-true`)
    await expect(exact).toHaveAttribute('data-kind', 'exact')
    const em = section.getByTestId(`est-cmp-${id}-em`)
    await expect(em).toHaveAttribute('data-kind', /^(float|none)$/)
  }
  const emTheta = section.getByTestId('est-cmp-theta_V-em')
  await expect(emTheta).toHaveAttribute('data-kind', 'float')
  await expect(emTheta).toHaveText(/^≈/)
  // Le naif de phi_V n'a aucune main informative : « aucune donnee », jamais un nombre.
  const naiveNoData = section.getByTestId('est-cmp-phi_V-naive')
  await expect(naiveNoData).toHaveAttribute('data-kind', 'none')
  await expect(naiveNoData).toContainText(fr['est.nodata'])
  await expect(section).not.toContainText('NaN')
})

test('la bascule de langue garde les valeurs et traduit la section', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const em = section.getByTestId('est-cmp-theta_V-em')
  const value = await em.getAttribute('data-value')
  expect(value).not.toBeNull()

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('#est-title')).toHaveText(en['est.title'])
  await expect(em).toHaveAttribute('data-value', value!)
  await expect(section.getByTestId('est-cmp-phi_V-naive')).toContainText(en['est.nodata'])
  await expect(section).not.toContainText('NaN')
})
