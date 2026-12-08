import { expect, test, type Page } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

// Module 1, section #inference : l'elimination de variables pas a pas pour la situation du calculateur.
// Les textes sont importes des dictionnaires ; le test ne recopie aucune phrase.

// Elimination de A2 puis A3 : depart, evidence, (multiplier, sommer) x 2, combiner, normaliser.
const PRESSES_TO_NORMALISE = 7

async function openAtStart(page: Page) {
  await page.goto('./')
  await expect(page.getByTestId('ve-caption')).toHaveAttribute('data-step', '0')
}

test('la navigation globale mene a #inference, apres le calculateur', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['nav.inference'], exact: true })
  await expect(link).toHaveAttribute('href', '#inference')
  await link.click()
  await expect(page).toHaveURL(/#inference$/)
  await expect(page.locator('#inference')).toBeVisible()
  const order = await page.locator('main').evaluate((main) => {
    const ids = ['calculateur', 'inference']
    return ids.map((id) => {
      const el = main.querySelector(`#${id}`)
      return el === null ? -1 : Array.prototype.indexOf.call(main.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1])
})

test('le recapitulatif reprend la carte, l\'action et le profil du calculateur', async ({ page }) => {
  await page.goto('./')
  const recap = page.getByTestId('inf-recap')
  await expect(recap).toContainText(fr['card.D.name'])
  await expect(recap).toContainText(fr['action.mise'])
  await expect(recap).toContainText(fr['profile.nash.name'])

  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  await expect(recap).toContainText(fr['card.R.name'])
  await expect(recap).toContainText(fr['action.check'])
  await expect(recap.getByRole('link', { name: fr['inf.recap.change'], exact: true })).toHaveAttribute(
    'href',
    '#calculateur',
  )
})

test('a l\'ouverture : premiere etape, Precedent aria-disabled sans attribut disabled', async ({ page }) => {
  await openAtStart(page)
  await expect(page.getByTestId('ve-caption')).toContainText(fr['ve.s.start.t'])
  const prev = page.getByTestId('ve-prev')
  await expect(prev).toHaveAttribute('aria-disabled', 'true')
  await expect(prev).not.toHaveAttribute('disabled', /.*/)
  await expect(page.getByTestId('ve-next')).not.toHaveAttribute('aria-disabled', /.*/)
})

test('sept appuis sur Suivant mènent à « Normaliser » ; Suivant garde le focus et annonce la fin ; Reinitialiser revient', async ({
  page,
}) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < PRESSES_TO_NORMALISE; i += 1) await next.click()

  const caption = page.getByTestId('ve-caption')
  await expect(caption).toHaveAttribute('data-kind', 'normalise')
  await expect(caption).toContainText(fr['ve.s.normalise.t'])
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(next).not.toHaveAttribute('disabled', /.*/)
  await expect(next).toBeFocused()

  // Playwright tient aria-disabled pour « desactive » : l'appui a la borne est force, comme le ferait un clavier.
  await next.click({ force: true })
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.at.end'])
  await expect(caption).toHaveAttribute('data-kind', 'normalise')
  await expect(next).toBeFocused()

  await page.getByTestId('ve-prev').click()
  await expect(caption).not.toHaveAttribute('data-kind', 'normalise')
  await expect(page.getByTestId('ve-status')).toHaveText('')

  await page.getByTestId('ve-reset').click()
  await expect(caption).toHaveAttribute('data-step', '0')
  await expect(caption).toContainText(fr['ve.s.start.t'])
  await expect(page.getByTestId('ve-prev')).toHaveAttribute('aria-disabled', 'true')

  await page.getByTestId('ve-prev').click({ force: true })
  await expect(page.getByTestId('ve-status')).toHaveText(fr['ctl.at.start'])
})

test('observation impossible : la derniere etape est « Normalisation refusee », sans posterior ni NaN', async ({
  page,
}) => {
  await openAtStart(page)
  // J1 ne mise jamais avec le Valet ni la Dame, J2 a le Roi et voit une mise.
  await page.getByTestId('cursor-bet-V').fill('0')
  await page.getByTestId('cursor-bet-D').fill('0')
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-mise').click()

  const next = page.getByTestId('ve-next')
  for (let i = 0; i < PRESSES_TO_NORMALISE; i += 1) await next.click()

  const caption = page.getByTestId('ve-caption')
  await expect(caption).toHaveAttribute('data-kind', 'impossible')
  await expect(caption).toContainText(fr['ve.s.impossible.t'])
  await expect(caption).toContainText(fr['ve.s.impossible.c'])
  await expect(page.locator('#inference')).not.toContainText('NaN')
  await expect(next).toHaveAttribute('aria-disabled', 'true')
})

test('la bascule de langue garde l\'etape courante et traduit son titre', async ({ page }) => {
  await openAtStart(page)
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < PRESSES_TO_NORMALISE; i += 1) await next.click()
  const caption = page.getByTestId('ve-caption')
  const step = await caption.getAttribute('data-step')
  await expect(caption).toContainText(fr['ve.s.normalise.t'])

  await page.getByTestId('lang-toggle').click()
  await expect(caption).toHaveAttribute('data-step', step ?? '')
  await expect(caption).toContainText(en['ve.s.normalise.t'])
  await expect(page.getByRole('heading', { name: en['inf.title'], exact: true })).toBeVisible()
})
