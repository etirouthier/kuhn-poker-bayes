import { expect, test, type Locator, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// Module 3 (#apprentissage et #jouer-j2), clavier et mouvement reduit (WEB-08, LIVE-03, LIVE-05). Tout est pilote au clavier :
// l'ordre de tabulation est l'ordre de lecture, aucun tabindex positif, aucune trappe de focus ; le focus revient au controle
// qui a lance un calcul, passe sur « Main suivante » apres une decision et rentre sur « Recommencer » quand Echap annule.
// Les textes viennent des dictionnaires ; aucun nombre du jeu n'est ecrit en dur.

const ACTION = '[data-testid^="lv-a2-"]'

/** Le controle porte-t-il le focus ? (Pas de types DOM dans ce projet : le strict necessaire est decrit par ownerDocument.) */
async function hasFocus(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => el === el.ownerDocument.activeElement)
}

/** Appuie sur Tab (ou Shift+Tab) jusqu'a ce que `target` porte le focus ; echoue apres `max` appuis. */
async function tabTo(page: Page, target: Locator, max = 40, key = 'Tab'): Promise<number> {
  for (let presses = 0; presses <= max; presses += 1) {
    if (await hasFocus(target)) return presses
    await page.keyboard.press(key)
  }
  throw new Error(`le focus n'a pas atteint le controle en ${max} appuis sur ${key}`)
}

/** Aucun element de la page n'a un tabindex positif. */
async function positiveTabindex(page: Page): Promise<number> {
  return page.locator('[tabindex]').evaluateAll((els) => els.filter((el) => Number(el.getAttribute('tabindex')) > 0).length)
}

/**
 * Rang, dans l'ordre du document, de l'element qui porte le focus parmi les descendants de `root` ; -1 s'il est dehors.
 */
async function focusRank(page: Page, root: string): Promise<number> {
  return page.locator(root).evaluate((el) => {
    const active = el.ownerDocument.activeElement
    if (active === null || !el.contains(active)) return -1
    return Array.prototype.indexOf.call(el.querySelectorAll('*'), active)
  })
}

/**
 * Tab depuis `start` : chaque arret de tabulation de `root` vient apres le precedent dans le document (ordre de lecture), et
 * le focus finit par sortir de la section (aucune trappe). Rend le nombre d'arrets visites dans la section.
 */
async function expectReadingOrder(page: Page, root: string, start: Locator): Promise<number> {
  await start.focus()
  let last = await focusRank(page, root)
  expect(last, 'le point de depart est dans la section').toBeGreaterThanOrEqual(0)
  let stops = 1
  for (let presses = 0; presses < 150; presses += 1) {
    await page.keyboard.press('Tab')
    const rank = await focusRank(page, root)
    if (rank === -1) return stops
    expect(rank, `arret ${stops + 1} : le focus ne remonte jamais dans ${root}`).toBeGreaterThan(last)
    last = rank
    stops += 1
  }
  throw new Error(`le focus ne sort pas de ${root} : trappe de focus`)
}

/** Enregistre dans la page le `data-testid` de chaque element qui recoit le focus (le calcul peut etre trop court pour le lire a temps). */
async function recordFocus(page: Page): Promise<void> {
  await page.locator('html').evaluate((html) => {
    const doc = html.ownerDocument
    const log: string[] = []
    ;(doc.defaultView as unknown as { __focusLog: string[] }).__focusLog = log
    doc.addEventListener(
      'focusin',
      (event: { target: unknown }) => {
        const target = event.target as { getAttribute(name: string): string | null }
        log.push(target.getAttribute('data-testid') ?? '')
      },
      true,
    )
  })
}

async function focusLog(page: Page): Promise<string[]> {
  return page.locator('html').evaluate((html) => (html.ownerDocument.defaultView as unknown as { __focusLog: string[] }).__focusLog.slice())
}

test('etape 1 au clavier : ordre de lecture sans trappe, prior, graine, saut, arret du calcul, curseur et revelation', async ({ page }) => {
  test.setTimeout(300_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')

  // L'ordre de tabulation de toute la section est son ordre de lecture ; le focus en sort ; aucun tabindex positif.
  const stops = await expectReadingOrder(page, '#apprentissage', section.locator('nav a').first())
  expect(stops).toBeGreaterThanOrEqual(15)
  expect(await positiveTabindex(page)).toBe(0)

  // Pastilles de prior : Tab arrive sur la pastille cochee, la fleche droite coche la suivante.
  await section.locator('nav a').first().focus()
  await tabTo(page, section.getByTestId('lv-prior-spec'))
  await page.keyboard.press('ArrowRight')
  await expect(section.getByTestId('lv-prior-flat')).toBeChecked()
  await expect(section.getByTestId('lv-prior-flat')).toBeFocused()

  // Graine : Entree valide, le champ garde la graine et la zone de statut l'annonce.
  await tabTo(page, section.getByTestId('lv-seed'))
  await page.keyboard.press('Control+A')
  await page.keyboard.type('4242')
  await page.keyboard.press('Enter')
  await expect(section.getByTestId('lv-seed')).toHaveValue('4242')
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.seed.changed'].replace('{seed}', '4242'))
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', '0')

  // Saut de 100 par Entree : le focus passe sur « Arreter le calcul » pendant le calcul et revient au bouton du saut.
  await slowCpu(page, 6)
  await recordFocus(page)
  const jump = section.getByTestId('lv-jump-100')
  await tabTo(page, jump)
  await page.keyboard.press('Enter')
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', '100', { timeout: 200_000 })
  await expect(section.getByTestId('lv-busy')).toHaveCount(0)
  await expect(jump).toBeFocused()
  const log = await focusLog(page)
  expect(log, 'le focus est passe sur « Arreter le calcul » pendant le saut').toContain('lv-cancel')
  expect(log.at(-1), 'puis il est revenu au bouton du saut').toBe('lv-jump-100')

  // Curseur : Fin lance un calcul long ; Tab jusqu'a « Arreter le calcul » et Entree l'arretent, le focus revient au curseur
  // (Tab ne change pas le controle qui a lance le calcul) ; Debut ramene a la main 0.
  const scrub = section.getByTestId('lv-scrub')
  await tabTo(page, scrub, 6, 'Shift+Tab')
  await page.keyboard.press('End')
  await expect(section.getByTestId('lv-busy')).toBeVisible({ timeout: 30_000 })
  await tabTo(page, section.getByTestId('lv-cancel'), 6)
  await page.keyboard.press('Enter')
  await expect(section.getByTestId('lv-busy')).toHaveCount(0, { timeout: 60_000 })
  await expect(section.getByTestId('lv-stopped')).toBeVisible()
  await expect(scrub).toBeFocused()
  await page.keyboard.press('Home')
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', '0')
  await expect(scrub).toBeFocused()

  // « Reveler J1 » a l'Espace : le texte de la revelation prend la place du bouton et garde le focus.
  await tabTo(page, section.getByTestId('lv-reveal-obs'), 8)
  await page.keyboard.press('Space')
  await expect(section.getByTestId('lv-reveal-obs')).toHaveText(fr['live.reveal.done'])
  await expect(section.getByTestId('lv-reveal-obs')).toBeFocused()
  expect(await positiveTabindex(page)).toBe(0)
})

test('etape 2 au clavier : ordre de lecture sans trappe, decision, main suivante, Recommencer et Echap', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('./')
  const section = page.locator('#jouer-j2')
  const actions = section.locator(ACTION)
  // Les valeurs de la main sont calculees en asynchrone : les boutons deviennent actifs.
  await expect(actions).toHaveCount(2, { timeout: 60_000 })
  for (const button of await actions.all()) await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })

  const stops = await expectReadingOrder(page, '#jouer-j2', section.locator('nav a').first())
  expect(stops).toBeGreaterThanOrEqual(8)

  // Decision a Entree : le focus passe sur « Main suivante ».
  await section.locator('nav a').first().focus()
  await tabTo(page, actions.first())
  await page.keyboard.press('Enter')
  await expect(section.getByTestId('lv-hand-result')).toBeVisible()
  await expect(section.getByTestId('lv-next-hand')).toBeFocused()

  // Entree sur « Main suivante » : le focus rentre sur le premier bouton d'action de la main suivante.
  await page.keyboard.press('Enter')
  await expect(section.getByTestId('lv-hand-result')).toHaveCount(0)
  await expect(actions.first()).toBeFocused()

  // Recommencer : la confirmation en ligne prend le focus sur « Garder la partie » ; Echap l'annule et rend le focus.
  const restart = section.getByTestId('lv-restart')
  await tabTo(page, restart, 20)
  await page.keyboard.press('Enter')
  await expect(section.getByTestId('lv-restart-box')).toBeVisible()
  await expect(section.getByTestId('lv-restart-cancel')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(section.getByTestId('lv-restart-box')).toHaveCount(0)
  await expect(restart).toBeFocused()

  // Pas de trappe : Tab quitte « Recommencer », Maj+Tab y revient.
  await page.keyboard.press('Tab')
  expect(await hasFocus(restart)).toBe(false)
  await page.keyboard.press('Shift+Tab')
  await expect(restart).toBeFocused()
  expect(await positiveTabindex(page)).toBe(0)
})

// Mouvement reduit (WEB-08). La lecture de l'etape 1 est une suite de minuteries : chaque main s'affiche d'un coup, sans
// animation. La mesure est echantillonnee la ou quelque chose bouge : a chaque image pendant une lecture automatique rapide,
// de la main 0 a la main 2, et l'on exige que le lecteur ait avance (sans quoi « aucune animation » serait vrai d'une page
// immobile). Le meme echantillon en mouvement complet prouve que la lecture avance dans les deux modes.
const SAMPLED_STEPS = 2
const SAMPLING_TIMEOUT_MS = 40_000

/** Plus grand nombre d'animations vues dans le module a chaque image, jusqu'a la main `until` du lecteur de l'etape 1. */
async function sampleAnimationsDuringPlayback(page: Page, until: number) {
  await page.getByTestId('lv-speed-fast').check()
  // Pas de types DOM dans ce projet (tsconfig.node) : le strict necessaire est decrit ici.
  type Node_ = { getAttribute(name: string): string | null }
  type Host = {
    getAnimations(o: { subtree: boolean }): unknown[]
    ownerDocument: {
      querySelector(selector: string): Node_ | null
      defaultView: { requestAnimationFrame(callback: () => void): number }
    }
  }
  const sampling = page.locator('#apprentissage').evaluate(
    (el, args) =>
      new Promise<{ section: number; frames: number; step: number }>((resolve, reject) => {
        const host = el as unknown as Host
        const controls = host.ownerDocument.querySelector('[data-testid="lv-controls"]')!
        const view = host.ownerDocument.defaultView
        let section = 0
        let frames = 0
        const deadline = performance.now() + args.timeout
        const frame = () => {
          frames += 1
          section = Math.max(section, host.getAnimations({ subtree: true }).length)
          const step = Number(controls.getAttribute('data-step'))
          if (step >= args.until) return resolve({ section, frames, step })
          if (performance.now() > deadline) return reject(new Error('lecture trop longue'))
          view.requestAnimationFrame(frame)
        }
        view.requestAnimationFrame(frame)
      }),
    { until, timeout: SAMPLING_TIMEOUT_MS - 2000 },
  )
  await page.getByTestId('lv-play').click()
  return sampling
}

test.describe('mouvement reduit (WEB-08)', () => {
  test.use({ reducedMotion: 'reduce' })

  test('le lecteur de l\'etape 1 le dit, la lecture avance sans aucune animation et tous les controles restent disponibles', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.goto('./')
    const section = page.locator('#apprentissage')
    const controls = section.getByTestId('lv-controls')
    await expect(controls).toHaveAttribute('data-motion', 'reduced')
    await expect(section.getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(1)
    for (const id of ['lv-reset', 'lv-play', 'lv-next', 'lv-scrub', 'lv-jump-10', 'lv-jump-100']) {
      await expect(section.getByTestId(id), id).not.toHaveAttribute('aria-disabled', 'true')
    }

    const seen = await sampleAnimationsDuringPlayback(page, SAMPLED_STEPS)
    expect(seen.step, 'la lecture a avance : la mesure est faite la ou la main change').toBeGreaterThanOrEqual(SAMPLED_STEPS)
    expect(seen.frames).toBeGreaterThan(1)
    expect(seen.section).toBe(0)

    // Pause, puis suivant et precedent changent la main affichee d'un coup.
    await section.getByTestId('lv-play').click()
    await expect(controls).toHaveAttribute('data-playing', 'false')
    const paused = Number(await controls.getAttribute('data-step'))
    await section.getByTestId('lv-next').click()
    await expect(controls).toHaveAttribute('data-step', String(paused + 1), { timeout: 60_000 })
    await expect(section.getByTestId('lv-prev')).not.toHaveAttribute('aria-disabled', 'true')
    await section.getByTestId('lv-prev').click()
    await expect(controls).toHaveAttribute('data-step', String(paused))
    await section.getByTestId('lv-scrub').fill('1')
    await expect(controls).toHaveAttribute('data-step', '1')
  })

  test('une decision de l\'etape 2 et le calcul d\'un saut ne lancent aucune animation', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('./')
    const play = page.locator('#jouer-j2')
    const actions = play.locator(ACTION)
    await expect(actions).toHaveCount(2, { timeout: 60_000 })
    for (const button of await actions.all()) await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
    const animations = (root: string): Promise<number> =>
      page.locator(root).evaluate((el) => (el as unknown as { getAnimations(o: { subtree: boolean }): unknown[] }).getAnimations({ subtree: true }).length)
    expect(await animations('#jouer-j2')).toBe(0)
    await actions.first().click()
    await expect(play.getByTestId('lv-hand-result')).toBeVisible()
    expect(await animations('#jouer-j2')).toBe(0)
    expect(await animations('#apprentissage')).toBe(0)
  })
})

test('sans reduction du mouvement : data-motion vaut full, aucune phrase de mouvement reduit, et la lecture avance (jumeau)', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-motion', 'full')
  await expect(section.getByText(fr['ctl.reduced'], { exact: true })).toHaveCount(0)
  const seen = await sampleAnimationsDuringPlayback(page, SAMPLED_STEPS)
  expect(seen.step).toBeGreaterThanOrEqual(SAMPLED_STEPS)
  expect(seen.frames).toBeGreaterThan(1)
})
