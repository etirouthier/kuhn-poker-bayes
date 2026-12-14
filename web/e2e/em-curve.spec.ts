import { expect, test, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'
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

/** Partie d'une phrase d'arret qui precede son emplacement `{k}`, sans espace en bout. */
function stopPrefix(key: 'est.em.stop.ok' | 'est.em.stop.max'): string {
  return fr[key].split('{k}')[0]!.trim()
}

/** Avance le lecteur EM de `presses` appuis sur Suivant, en attendant chaque etape. */
async function pressNext(page: Page, presses: number): Promise<void> {
  const controls = page.getByTestId('em-controls')
  for (let step = 1; step <= presses; step++) {
    await page.getByTestId('em-next').click()
    await expect(controls).toHaveAttribute('data-step', String(step))
  }
}

test("a l'iteration 0, Precedent (aria-disabled) laisse l'etape a 0 et annonce le debut", async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#est-em')
  const controls = section.getByTestId('em-controls')
  const prev = section.getByTestId('em-prev')
  await expect(controls).toHaveAttribute('data-step', '0')
  await expect(prev).toHaveAttribute('aria-disabled', 'true')
  await expect(prev).not.toHaveAttribute('disabled', /.*/)

  // Playwright tient aria-disabled pour desactive : le clic doit etre force (lecon de la revue de la phase 2).
  await prev.click({ force: true })
  await expect(controls).toHaveAttribute('data-step', '0')
  await expect(section.getByTestId('em-status')).toHaveText(fr['ctl.at.start'])
  await expect(section.getByTestId('est-em-iter')).toHaveAttribute('data-k', '0')
})

test("la phrase d'arret nomme le critere atteint, avec la tolerance en exposant", async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#est-em')
  const stop = section.getByTestId('est-em-stop')
  await expect(stop).toBeVisible()
  // Le composant dit lequel des deux criteres a joue : le texte et le marqueur doivent suivre cet attribut.
  const converged = await stop.getAttribute('data-converged')
  expect(['true', 'false']).toContain(converged)
  const ok = converged === 'true'
  await expect(stop).toContainText(stopPrefix(ok ? 'est.em.stop.ok' : 'est.em.stop.max'))
  // La tolerance 1 × 10^-9 est ecrite en exposant, jamais en « e-9 ».
  await expect(stop.locator('sup')).toHaveCount(1)
  await expect(stop).toContainText('×')
  await expect(stop).not.toContainText('NaN')
  await expect(section.getByTestId('est-em-mark-stop')).toHaveText(fr[ok ? 'est.em.mark.stop' : 'est.em.mark.max'])
})

test("le tableau des iterations est replie, s'ouvre avec aria-expanded et a une ligne par etape", async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#est-em')
  const toggle = section.getByTestId('est-em-table-toggle')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(toggle).toHaveText(fr['est.em.table.show'])
  await expect(section.getByTestId('est-em-table')).toHaveCount(0)

  // Le nombre d'etapes se lit sur le curseur d'etape du lecteur : de 0 a max.
  const last = Number(await section.getByTestId('em-scrub').getAttribute('max'))
  expect(Number.isInteger(last) && last >= 1).toBe(true)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle).toHaveText(fr['est.em.table.hide'])
  const table = section.getByTestId('est-em-table')
  await expect(table).toBeVisible()
  await expect(table.locator('tbody tr')).toHaveCount(last + 1)
  await expect(table.getByTestId('est-em-row-0')).toHaveAttribute('aria-current', 'step')

  // La ligne courante suit le lecteur.
  await pressNext(page, 2)
  await expect(table.getByTestId('est-em-row-2')).toHaveAttribute('aria-current', 'step')
  await expect(table.getByTestId('est-em-row-0')).not.toHaveAttribute('aria-current', /.*/)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(section.getByTestId('est-em-table')).toHaveCount(0)
})

test("changer la taille de l'historique remet le lecteur EM a l'etape 0 et l'annonce", async ({ page }) => {
  await page.goto('./')
  const estimation = page.locator('#estimation')
  const section = page.locator('#est-em')
  const controls = section.getByTestId('em-controls')
  await pressNext(page, 2)
  await expect(controls).toHaveAttribute('data-step', '2')
  // Avancer a la main n'annonce rien : la remise a zero est le seul evenement qui suit.
  await expect(section.getByTestId('em-status')).toHaveText('')

  await estimation.getByTestId('est-n-300').check()
  await expect(estimation.getByTestId('est-n-300')).toBeChecked()
  await expect(controls).toHaveAttribute('data-step', '0')
  await expect(controls).toHaveAttribute('data-playing', 'false')
  // L'annonce de la remise a zero est celle du lecteur (em-status) ; la zone du module annonce le nouvel historique.
  await expect(section.getByTestId('em-status')).toHaveText(fr['ctl.reset.auto'])
  await expect(estimation.getByTestId('est-status')).toContainText(fr['est.status.history'].split('{n}')[0]!.trim())
  await expect(section.getByTestId('est-em-iter')).toHaveAttribute('data-k', '0')
})

// Mouvement reduit (WEB-08). La courbe EM ne porte aucune animation CSS : le trait de l'iteration courante se deplace
// par rendu, pas par transition. La mesure est donc echantillonnee la ou quelque chose bouge : a chaque image pendant
// une lecture automatique rapide, de l'iteration 0 a l'iteration 2, et l'on exige que l'etape ait bien avance (sans
// quoi « aucune animation » serait vrai d'une page immobile). Le meme echantillon en mouvement complet prouve que la
// lecture avance dans les deux modes ; le mode reduit se lit sur data-motion et sur la phrase `ctl.reduced`.
const SAMPLED_STEPS = 2
const SAMPLING_TIMEOUT_MS = 12_000

/** Plus grand nombre d'animations vues sur #est-em et sur le trait de l'iteration, a chaque image, jusqu'a l'etape `until`. */
async function sampleAnimationsDuringPlayback(page: Page, until: number) {
  await page.getByTestId('em-speed-fast').check()
  // Pas de types DOM dans ce projet (tsconfig.node) : le strict necessaire est decrit ici.
  type Node_ = { getAttribute(name: string): string | null; getAnimations(o: { subtree: boolean }): unknown[] }
  type Host = {
    getAnimations(o: { subtree: boolean }): unknown[]
    ownerDocument: {
      querySelector(selector: string): Node_ | null
      defaultView: { requestAnimationFrame(callback: () => void): number }
    }
  }
  const sampling = page.locator('#est-em').evaluate(
    (el, args) =>
      new Promise<{ section: number; cursor: number; frames: number; step: number }>((resolve, reject) => {
        const host = el as unknown as Host
        const controls = host.ownerDocument.querySelector('[data-testid="em-controls"]')!
        const cursor = host.ownerDocument.querySelector('[data-testid="est-em-cursor"]')!
        const view = host.ownerDocument.defaultView
        let section = 0
        let line = 0
        let frames = 0
        const deadline = performance.now() + args.timeout
        const frame = () => {
          frames += 1
          section = Math.max(section, host.getAnimations({ subtree: true }).length)
          line = Math.max(line, cursor.getAnimations({ subtree: true }).length)
          const step = Number(controls.getAttribute('data-step'))
          if (step >= args.until) return resolve({ section, cursor: line, frames, step })
          if (performance.now() > deadline) return reject(new Error('lecture trop longue'))
          view.requestAnimationFrame(frame)
        }
        view.requestAnimationFrame(frame)
      }),
    { until, timeout: SAMPLING_TIMEOUT_MS - 2000 },
  )
  await page.getByTestId('em-play').click()
  return sampling
}

test.describe('mouvement reduit (WEB-08)', () => {
  test.use({ reducedMotion: 'reduce' })

  test('data-motion vaut reduced, la phrase le dit, et aucune animation ne tourne pendant une lecture', async ({
    page,
  }) => {
    await page.goto('./')
    const section = page.locator('#est-em')
    const controls = section.getByTestId('em-controls')
    await expect(controls).toHaveAttribute('data-motion', 'reduced')
    await expect(section.getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(1)
    // Tous les controles restent disponibles en mouvement reduit.
    await expect(section.getByTestId('em-play')).toBeEnabled()
    await expect(controls).toHaveAttribute('data-step', '0')

    const seen = await sampleAnimationsDuringPlayback(page, SAMPLED_STEPS)
    expect(seen.step, 'la lecture a avance : la mesure est faite la ou le trait se deplace').toBeGreaterThanOrEqual(
      SAMPLED_STEPS,
    )
    expect(seen.frames).toBeGreaterThan(1)
    expect(seen.cursor).toBe(0)
    expect(seen.section).toBe(0)

    await section.getByTestId('em-play').click()
    await expect(controls).toHaveAttribute('data-playing', 'false')
  })
})

test('sans reduction du mouvement : data-motion vaut full et la lecture avance (jumeau de la mesure ci-dessus)', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#est-em')
  const controls = section.getByTestId('em-controls')
  await expect(controls).toHaveAttribute('data-motion', 'full')
  await expect(section.getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(0)

  const seen = await sampleAnimationsDuringPlayback(page, SAMPLED_STEPS)
  expect(seen.step).toBeGreaterThanOrEqual(SAMPLED_STEPS)
  expect(seen.frames).toBeGreaterThan(1)

  await section.getByTestId('em-play').click()
  await expect(controls).toHaveAttribute('data-playing', 'false')
})

test('le graphique de comparaison a role img, une legende HTML pour les trois series, et aucun NaN', async ({ page }) => {
  await page.goto('./')
  const plot = page.locator('#estimation').getByTestId('est-plot')
  await expect(plot).toHaveAttribute('role', 'img')
  await expect(plot).toHaveAttribute('aria-labelledby', /\S/)

  // La legende est du HTML, dans la meme figure que le graphique : les series se distinguent par leur forme, pas la couleur.
  // `has` est evalue a partir de chaque figure (pas de la page) : le locator interieur ne doit donc pas repartir de
  // `#estimation`, que la figure ne contient pas.
  const figure = page.locator('#estimation figure').filter({ has: page.getByTestId('est-plot') })
  const legend = figure.getByTestId('est-plot-legend')
  await expect(legend.locator('li')).toHaveCount(3)
  for (const key of ['est.mark.true', 'est.mark.naive', 'est.mark.em'] as const) {
    await expect(legend).toContainText(fr[key])
  }
  await expect(page.locator('#est-em')).not.toContainText('NaN')
  await expect(page.locator('#estimation')).not.toContainText('NaN')
})
