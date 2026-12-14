import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

// Sous-section #est-repetitions (EST-06, D-14) sur la page reelle. Les textes viennent des dictionnaires ; aucun nombre
// estime n'est ecrit en dur.

/** Fragment stable d'une annonce : le texte du dictionnaire coupe a la premiere variable (ou apres la derniere si elle ouvre la phrase). */
const done = (d: typeof fr): string => d['est.rep.done'].split('{n}')[1]!.trim()

test('repetitions : etat vide a l ouverture, puis 100 repetitions menent a la table de six lignes', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await expect(section.getByText(fr['est.rep.empty.title'])).toBeVisible()
  await expect(section.getByTestId('est-rep-plot')).toHaveCount(0)

  await section.getByTestId('est-rep-n-100').check({ force: true })
  await section.getByTestId('est-rep-run').click()
  await expect(page.getByTestId('est-status')).toContainText(done(fr), { timeout: 60_000 })

  await expect(section.getByTestId('est-rep-table').locator('tbody tr')).toHaveCount(6)
  await expect(section.getByTestId('est-rep-plot')).toBeVisible()
  await expect(section).not.toContainText('NaN')
})

