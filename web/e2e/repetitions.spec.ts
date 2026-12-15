import { expect, test, type Locator } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// Sous-section #est-repetitions (EST-06, D-14) sur la page reelle. Les textes viennent des dictionnaires ; aucun nombre
// estime n'est ecrit en dur.

/** Fragment stable d'une annonce : le texte du dictionnaire coupe a la premiere variable (ou apres la derniere si elle ouvre la phrase). */
const done = (d: typeof fr): string => d['est.rep.done'].split('{n}')[1]!.trim()
const cancelled = (d: typeof fr): string => d['est.rep.cancelled'].split('{k}')[0]!.trim()

/** Valeur de la barre de progression, ou null si elle a disparu entre-temps (fin du calcul) : la lecture est bornee, jamais en attente. */
async function readProgress(progress: Locator): Promise<number | null> {
  const raw = await progress.getAttribute('value', { timeout: 1_000 }).catch(() => null)
  return raw === null ? null : Number(raw)
}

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

test('repetitions : la progression avance et la page reste utilisable pendant le calcul (non-gel)', async ({ page }) => {
  test.setTimeout(180_000)
  await slowCpu(page)
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await section.getByTestId('est-rep-n-200').check({ force: true })
  await section.getByTestId('est-rep-run').click()

  const progress = section.getByTestId('est-rep-progress')
  await expect(progress).toBeVisible()
  // Un lien de la navigation interne aboutit pendant le calcul si l'onglet n'est pas gele (le calcul dure plusieurs secondes).
  await page.locator('#estimation').getByRole('link', { name: fr['est.nav.compare'], exact: true }).click()
  await expect(page).toHaveURL(/#est-comparaison$/)
  await expect(progress).toBeVisible()
  // Lectures a 100 ms d'ecart : la progression ne recule jamais, et elle avance sur la duree d'observation.
  const first = (await readProgress(progress)) ?? 0
  let last = first
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(100)
    const v = await readProgress(progress)
    if (v === null) break
    expect(v).toBeGreaterThanOrEqual(last)
    last = v
  }
  expect(last).toBeGreaterThan(first)

  await expect(page.getByTestId('est-status')).toContainText(done(fr), { timeout: 90_000 })
  await expect(section).not.toContainText('NaN')
})

test('repetitions : Arreter pendant le calcul annonce l interruption et garde la table', async ({ page }) => {
  test.setTimeout(180_000)
  await slowCpu(page)
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await section.getByTestId('est-rep-n-500').check({ force: true })
  await section.getByTestId('est-rep-run').click()
  const progress = section.getByTestId('est-rep-progress')
  await expect(progress).toBeVisible()
  // Laisse au moins un lot se terminer pour que la table ait des lignes a garder.
  await expect.poll(async () => (await readProgress(progress)) ?? 0, { timeout: 60_000 }).toBeGreaterThan(0)
  await section.getByTestId('est-rep-cancel').click()

  await expect(page.getByTestId('est-status')).toContainText(cancelled(fr), { timeout: 30_000 })
  await expect(section.getByTestId('est-rep-cancel')).toHaveCount(0)
  await expect(section.getByTestId('est-rep-table').locator('tbody tr')).toHaveCount(6)
  await expect(section).not.toContainText('NaN')
})

test('repetitions : changer de langue pendant le calcul ne l interrompt pas et la fin est annoncee dans la nouvelle langue', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await section.getByTestId('est-rep-n-300').check({ force: true })
  await section.getByTestId('est-rep-run').click()
  const progress = section.getByTestId('est-rep-progress')
  await expect(progress).toBeVisible()
  const before = (await readProgress(progress)) ?? 0

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  // La valeur ne redescend jamais (le calcul n'est pas relance), tant que la barre est affichee.
  let last = before
  for (;;) {
    const v = await readProgress(progress)
    if (v === null) break
    expect(v).toBeGreaterThanOrEqual(last)
    last = v
    await page.waitForTimeout(100)
  }
  await expect(page.getByTestId('est-status')).toContainText(done(en), { timeout: 90_000 })
  await expect(section.getByTestId('est-rep-table').locator('tbody tr')).toHaveCount(6)
  await expect(section).not.toContainText('NaN')
})

test('repetitions : une nouvelle graine rend les resultats perimes sans toucher la table ; relancer efface le bandeau', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await section.getByTestId('est-rep-n-100').check({ force: true })
  await section.getByTestId('est-rep-run').click()
  await expect(page.getByTestId('est-status')).toContainText(done(fr), { timeout: 60_000 })
  await expect(section.getByTestId('est-rep-stale')).toHaveCount(0)
  const table = section.getByTestId('est-rep-table')
  const before = await table.innerText()

  const seed = page.locator('#estimation').getByTestId('est-seed')
  await seed.fill('12345')
  await seed.press('Enter')
  await expect(section.getByTestId('est-rep-stale')).toBeVisible()
  expect(await table.innerText()).toBe(before)

  await section.getByTestId('est-rep-run').click()
  await expect(page.getByTestId('est-status')).toContainText(done(fr), { timeout: 60_000 })
  await expect(section.getByTestId('est-rep-stale')).toHaveCount(0)
  await expect(section).not.toContainText('NaN')
})

test('repetitions : 500 repetitions aux trois tailles, duree mesuree (annotation rep-500-ms, sous 10 s)', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await section.getByTestId('est-rep-n-500').check({ force: true })
  // Meilleure de deux mesures au plus : la suite tourne en parallele, un seul pic de charge ne doit pas decider.
  const BUDGET_MS = 10_000
  const timings: number[] = []
  for (let attempt = 0; attempt < 2 && !timings.some((ms) => ms < BUDGET_MS); attempt++) {
    const start = Date.now()
    await section.getByTestId('est-rep-run').click()
    await expect(section.getByTestId('est-rep-progress')).toBeVisible()
    await expect(section.getByTestId('est-rep-progress')).toHaveCount(0, { timeout: 100_000 })
    timings.push(Date.now() - start)
  }
  await expect(page.getByTestId('est-status')).toContainText(done(fr))
  const elapsed = Math.min(...timings)
  test.info().annotations.push({ type: 'rep-500-ms', description: String(elapsed) })
  // Budget produit : 5 s sur un ordinateur de bureau ; le double ici, marge du runner CI.
  expect(elapsed, `mesures (ms) : ${timings.join(', ')}`).toBeLessThan(BUDGET_MS)

  await expect(section.getByTestId('est-rep-table').locator('tbody tr')).toHaveCount(6)
  await expect(section).not.toContainText('NaN')
})

test('IN-07 : un calcul qui echoue est annonce, ne laisse aucune promesse rejetee, et le focus revient sur « Repeter »', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (e) => pageErrors.push(e.message))
  await page.goto('./')
  const section = page.locator('#est-repetitions')
  await section.getByTestId('est-rep-n-500').check({ force: true })
  // Panne simulee : l'horloge des lots (seul lecteur de performance.now dans la page) leve une erreur 300 ms apres sa
  // premiere lecture (le debut du calcul), donc en plein calcul de 500 repetitions, quand « Arreter » a le focus : il
  // disparait avec le calcul, et le focus doit revenir sur « Repeter », pas sur le corps de la page.
  await page.evaluate(() => {
    const real = performance.now.bind(performance)
    let start: number | null = null
    performance.now = () => {
      const now = real()
      start ??= now
      if (now - start > 300) throw new Error('panne simulee')
      return now
    }
  })
  await section.getByTestId('est-rep-run').click()
  await expect(page.getByTestId('est-status')).toContainText(fr['est.rep.error'].split('{k}')[0]!.trim(), { timeout: 60_000 })
  await expect(section.getByTestId('est-rep-cancel')).toHaveCount(0)
  await expect(section.getByTestId('est-rep-run')).toBeFocused()
  await expect(section.getByTestId('est-rep-run')).not.toHaveAttribute('aria-disabled', 'true')
  expect(pageErrors).toEqual([])
})
