import { expect, test, type Page } from '@playwright/test'
import { STEP_DELAY_MS } from '../src/ui/anim/timing'

// Module 2, sous-section #est-em : la courbe de log-vraisemblance de l'EM, parcourue iteration par iteration avec le
// lecteur de la phase 2 (prefixe `em`), sur la page reelle. Les textes viennent des dictionnaires ; aucune valeur
// estimee n'est ecrite en dur (l'historique est rejoue a l'identique par la graine, les valeurs sont lues dans
// data-value). Les six parametres, dans l'ordre de la table : liste locale, le store du module est un fichier a runes
// Svelte que Playwright (Node) ne compile pas.
const PARAM_IDS = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'] as const

/** `data-value` de chaque parametre dans la table de l'iteration affichee (null : « aucune donnee », pas de valeur). */
async function readParams(page: Page): Promise<(string | null)[]> {
  const values: (string | null)[] = []
  for (const id of PARAM_IDS) values.push(await page.getByTestId(`est-em-param-${id}`).getAttribute('data-value'))
  return values
}

test("a l'ouverture, la courbe EM est a l'iteration 0, en pause ; trois appuis sur Suivant mene a l'iteration 3", async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#est-em')
  const controls = section.getByTestId('em-controls')
  await expect(controls).toBeVisible()

  // Aucune lecture automatique : l'etape ne bouge pas seule pendant 2 s, soit plus qu'un tick de la vitesse normale.
  await expect(controls).toHaveAttribute('data-step', '0')
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(controls).toHaveAttribute('data-speed', 'normal')
  await page.waitForTimeout(Math.max(2000, STEP_DELAY_MS.normal + 500))
  await expect(controls).toHaveAttribute('data-step', '0')
  await expect(controls).toHaveAttribute('data-playing', 'false')
  await expect(section.getByTestId('est-em-iter')).toHaveAttribute('data-k', '0')

  // Iteration 0 : six lignes, une valeur de depart pour chaque parametre.
  const params = section.getByTestId('est-em-params')
  await expect(params.locator('tbody tr')).toHaveCount(PARAM_IDS.length)
  const atStart = await readParams(page)
  expect(atStart.every((v) => v !== null)).toBe(true)

  // Trois appuis sur Suivant : l'iteration 3, chaque appui avance d'une etape et laisse le lecteur en pause.
  const next = section.getByTestId('em-next')
  for (let step = 1; step <= 3; step++) {
    await next.click()
    await expect(controls).toHaveAttribute('data-step', String(step))
    await expect(controls).toHaveAttribute('data-playing', 'false')
  }
  await expect(section.getByTestId('est-em-iter')).toHaveAttribute('data-k', '3')
  await expect(section.getByTestId('est-em-chart')).toHaveAttribute('data-k', '3')

  // Les six parametres affichent ceux de l'iteration 3 : aucun n'a gardé sa valeur de depart.
  await expect(params.locator('tbody tr')).toHaveCount(PARAM_IDS.length)
  const atThree = await readParams(page)
  PARAM_IDS.forEach((id, i) => {
    expect(atThree[i], `${id} a change entre l'iteration 0 et l'iteration 3`).not.toBe(atStart[i])
  })
  await expect(section).not.toContainText('NaN')
})
