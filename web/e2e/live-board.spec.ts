import { expect, test, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'

// Module 3, etape 1 : le tableau de bord du posterior (panneau de methode, six cartes, densites, bandes) et la bascule
// exact -> Gibbs dans le vrai navigateur. Les textes viennent du dictionnaire ; la position se lit dans data-step du lecteur
// et les valeurs dans les attributs data-*, aucun nombre du jeu n'est ecrit en dur. Atteindre la main 400 coute une trentaine
// de secondes (l'enumeration exacte grossit jusqu'a la bascule) : un seul test y va, sur le bureau, avec un delai explicite.

const PARAMS = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'] as const
const FIRST = PARAMS[0]
const BEYOND_SWITCH = 400

type Section = ReturnType<Page['locator']>

async function atPosition(section: Section, k: number, timeout = 60_000): Promise<void> {
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', String(k), { timeout })
}

/** Les graduations des axes sont les seuls textes ecrits dans un SVG du tableau de bord : jamais « ≈ », jamais une valeur. */
async function svgTexts(section: Section, testid: string): Promise<string[]> {
  return section.getByTestId(testid).locator('text').allTextContents()
}

/** Chaque flottant de la section porte une marque de source (posterior ou verite) sur lui ou sur un ancetre. */
async function unmarkedFloats(section: Section): Promise<number> {
  return section.evaluate(
    (root) => [...root.querySelectorAll('[data-kind="float"]')].filter((el) => el.closest('[data-source]') === null).length,
  )
}

test('a l\'ouverture : six cartes, graphiques en role img, methode exacte, tables repliees, page sans debordement', async ({ page }, info) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await expect(section.getByTestId('lv-board')).toBeVisible()

  for (const id of PARAMS) {
    await expect(section.getByTestId(`lv-card-${id}`)).toBeVisible()
    await expect(section.getByTestId(`lv-density-${id}`)).toHaveAttribute('role', 'img')
    await expect(section.getByTestId(`lv-band-${id}`)).toHaveAttribute('role', 'img')
    // Un graphique est nomme : titre et alternative existent dans la page.
    for (const testid of [`lv-density-${id}`, `lv-band-${id}`]) {
      const ids = ((await section.getByTestId(testid).getAttribute('aria-labelledby')) ?? '').split(' ')
      expect(ids).toHaveLength(2)
      for (const labelled of ids) await expect(page.locator(`[id="${labelled}"]`)).toHaveCount(1)
    }
    await expect(section.getByTestId(`lv-band-table-toggle-${id}`)).toHaveAttribute('aria-expanded', 'false')
    await expect(section.getByTestId(`lv-band-table-${id}`)).toHaveCount(0)
    await expect(section.getByTestId(`lv-density-${id}-post`)).toHaveAttribute('data-steps', 'false')
  }

  // Le panneau : pastille pleine « exact » a bordure pleine (mesure sur la vraie page, pas sur le balisage serveur).
  const panel = section.getByTestId('lv-method-panel')
  const badge = panel.getByTestId('lv-method-badge')
  await expect(badge).toHaveAttribute('data-method', 'exact')
  await expect(badge).toHaveCSS('border-top-style', 'solid')
  const line = fr['live.method.exact.line'].replace('{k}', '0').replace('{m}', '1')
  const [before, after] = line.split('{budget}')
  await expect(panel.getByTestId('lv-method-line')).toContainText(before!.trim())
  await expect(panel.getByTestId('lv-method-line')).toContainText(after!.trim())
  await expect(panel.getByTestId('lv-method-diag')).toHaveCount(0)
  await expect(panel.getByTestId('lv-switch-line')).toHaveText(fr['live.switch.none'].replace('{k}', '0'))

  // La bande de la main 0 est un disque et une barre, sans aire.
  await expect(section.getByTestId(`lv-band-${FIRST}-point-bar`)).toHaveCount(1)
  await expect(section.getByTestId(`lv-band-${FIRST}`).locator('path[data-testid$="-area-exact"]')).toHaveCount(0)

  // Aucun nombre dans les SVG, aucun flottant sans marque, aucun NaN.
  for (const id of PARAMS) {
    for (const testid of [`lv-density-${id}`, `lv-band-${id}`]) {
      for (const text of await svgTexts(section, testid)) expect(text).not.toContain('≈')
    }
  }
  expect(await unmarkedFloats(section)).toBe(0)
  await expect(section).not.toContainText('NaN')

  // Disposition : deux colonnes (theta a gauche, phi a droite) a partir de 960 px, une colonne dessous, jamais trois.
  const width = page.viewportSize()!.width
  const boxes = await Promise.all(PARAMS.map((id) => section.getByTestId(`lv-card-${id}`).boundingBox()))
  const xs = new Set(boxes.map((b) => Math.round(b!.x)))
  if (width >= 960) {
    expect(xs.size).toBe(2)
    expect(boxes[0]!.x).toBeLessThan(boxes[3]!.x)
    expect(boxes[1]!.x).toBeCloseTo(boxes[0]!.x, 0)
    expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y)
    expect(boxes[3]!.y).toBeCloseTo(boxes[0]!.y, 0)
    for (const b of boxes) expect(b!.width).toBeGreaterThanOrEqual(360)
    // Rangee du haut : le panneau de methode est a droite du lecteur.
    const controls = await section.getByTestId('lv-controls').boundingBox()
    const panelBox = await panel.boundingBox()
    expect(panelBox!.x).toBeGreaterThan(controls!.x)
  } else {
    expect(xs.size).toBe(1)
    expect(info.project.name).toBe('mobile')
    const overflow = await page.locator('html').evaluate((el) => el.scrollWidth - (el.ownerDocument.defaultView?.innerWidth ?? 0))
    expect(overflow).toBeLessThanOrEqual(0)
  }
})

test('la table de la bande se deplie : une ligne par main de 0 a la position, chaque nombre avec sa methode', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-scrub').fill('12')
  await atPosition(section, 12)
  const toggle = section.getByTestId(`lv-band-table-toggle-${FIRST}`)
  await expect(toggle).toHaveText(fr['live.band.table.show'])
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle).toHaveText(fr['live.band.table.hide'])
  const table = section.getByTestId(`lv-band-table-${FIRST}`)
  await expect(table.locator('tbody tr')).toHaveCount(13)
  await expect(table.locator('tbody tr[aria-current="step"]')).toHaveCount(1)
  await expect(table.getByTestId(`lv-band-row-${FIRST}-12`)).toHaveAttribute('aria-current', 'step')
  // Quatre nombres par main (moyenne, bornes, largeur), chacun marque de sa methode.
  await expect(table.locator('[data-source="posterior"][data-method]')).toHaveCount(13 * 4)
  expect(await unmarkedFloats(section)).toBe(0)
  // La table defile dans sa region, de 320 px au plus.
  const region = section.locator(`[id="lv-band-table-${FIRST}"]`)
  await expect(region).toHaveAttribute('role', 'region')
  expect((await region.boundingBox())!.height).toBeLessThanOrEqual(321)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(section.getByTestId(`lv-band-table-${FIRST}`)).toHaveCount(0)
})

test('au-dela de la bascule : Gibbs, escalier, bande hachuree, bascule annoncee une fois, retour a l\'exact en revenant', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'Quatre sauts de 100 : la mise en page mobile est verifiee par le test d\'ouverture.')
  test.setTimeout(180_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const status = section.getByTestId('lv-status')

  // Journal de la zone de statut : chaque texte qu'elle prend, pour compter les annonces de bascule.
  // Pas de lib DOM dans tsconfig.node.json : on passe par l'element et sa fenetre (meme motif que live-play.spec.ts).
  await status.evaluate((el) => {
    type Observer = new (cb: () => void) => { observe(node: unknown, options: Record<string, boolean>): void }
    const view = el.ownerDocument.defaultView as unknown as { __statusLog: string[]; MutationObserver: Observer }
    const log: string[] = []
    view.__statusLog = log
    new view.MutationObserver(() => log.push(el.textContent ?? '')).observe(el, { subtree: true, childList: true, characterData: true })
  })

  const jump = section.getByTestId('lv-jump-100')
  for (const k of [100, 200, 300, BEYOND_SWITCH]) {
    await jump.click()
    await atPosition(section, k, 120_000)
  }

  // Le panneau : pastille « approche » a bordure tiretee (sur la vraie page), ligne de Gibbs, diagnostic marque.
  const panel = section.getByTestId('lv-method-panel')
  const badge = panel.getByTestId('lv-method-badge')
  await expect(badge).toHaveAttribute('data-method', 'gibbs')
  await expect(badge).toHaveCSS('border-top-style', 'dashed')
  await expect(panel.getByTestId('lv-method-line')).toHaveAttribute('data-method', 'gibbs')
  await expect(panel.getByTestId('lv-method-diag')).toBeVisible()
  const diagValue = panel.getByTestId('lv-method-diag-value')
  await expect(diagValue).toHaveAttribute('data-method', 'gibbs')
  await expect(diagValue).toHaveAttribute('data-source', 'posterior')
  expect(Number(await diagValue.getAttribute('data-value'))).toBeGreaterThan(0)

  // La ligne de bascule nomme deux mains consecutives.
  const switchLine = panel.getByTestId('lv-switch-line')
  const text = (await switchLine.textContent()) ?? ''
  const named = /main (\d+)\D+main (\d+)/.exec(text)
  expect(named, text).not.toBeNull()
  const last = Number(named![1])
  const first = Number(named![2])
  expect(first).toBe(last + 1)
  expect(first).toBeLessThanOrEqual(BEYOND_SWITCH)
  await expect(switchLine).toHaveAttribute('data-switch', String(first))

  // Les six densites sont des escaliers de 40 cases ; les bandes ont un segment hachure, le trait et le mot de bascule.
  for (const id of PARAMS) {
    const post = section.getByTestId(`lv-density-${id}-post`)
    await expect(post).toHaveAttribute('data-steps', 'true')
    expect((((await post.getAttribute('d')) ?? '').match(/H/g) ?? []).length).toBe(40)
    await expect(section.getByTestId(`lv-density-${id}`)).toHaveAttribute('data-method', 'gibbs')
    await expect(section.getByTestId(`lv-band-${id}-area-gibbs`)).toHaveAttribute('fill', /^url\(#lv-hatch-/)
    await expect(section.getByTestId(`lv-band-${id}-area-exact`)).toHaveCount(1)
    await expect(section.getByTestId(`lv-band-${id}-switch`)).toHaveCount(1)
    expect(await svgTexts(section, `lv-band-${id}`)).toContain(fr['live.switch.mark'])
    for (const text of await svgTexts(section, `lv-density-${id}`)) expect(text).not.toContain('≈')
  }
  await expect(section.getByTestId(`lv-band-${FIRST}`)).toHaveAttribute('data-axis-max', '500')
  expect(await unmarkedFloats(section)).toBe(0)
  await expect(section).not.toContainText('NaN')

  // La bascule est annoncee une seule fois, au franchissement.
  const announce = fr['live.switch.announce'].replace('{k}', String(first))
  await expect(status).toHaveText(announce)
  const logged = (): Promise<string[]> =>
    status.evaluate((el) => (el.ownerDocument.defaultView as unknown as { __statusLog: string[] }).__statusLog)
  expect((await logged()).filter((entry) => entry === announce)).toHaveLength(1)

  // Revenir avant la bascule remet la pastille, la ligne et la courbe a « exact » ; la ligne de bascule reste.
  await section.getByTestId('lv-scrub').fill('100')
  await atPosition(section, 100)
  await expect(badge).toHaveAttribute('data-method', 'exact')
  await expect(badge).toHaveCSS('border-top-style', 'solid')
  await expect(panel.getByTestId('lv-method-line')).toHaveAttribute('data-method', 'exact')
  await expect(panel.getByTestId('lv-method-diag')).toHaveCount(0)
  await expect(switchLine).toHaveAttribute('data-switch', String(first))
  await expect(section.getByTestId(`lv-density-${FIRST}-post`)).toHaveAttribute('data-steps', 'false')
  await expect(section.getByTestId(`lv-band-${FIRST}`)).toHaveAttribute('data-axis-max', '100')
  await expect(section.getByTestId(`lv-band-${FIRST}-area-gibbs`)).toHaveCount(0)

  // A la main 100, la table repliable a 101 lignes de corps (mains 0 a 100).
  const toggle = section.getByTestId(`lv-band-table-toggle-${FIRST}`)
  await toggle.click()
  await expect(section.getByTestId(`lv-band-table-${FIRST}`).locator('tbody tr')).toHaveCount(101)

  // Repartir au-dela de la bascule (positions deja calculees) n'annonce plus rien.
  await section.getByTestId('lv-scrub').fill(String(BEYOND_SWITCH))
  await atPosition(section, BEYOND_SWITCH)
  await expect(badge).toHaveAttribute('data-method', 'gibbs')
  expect((await logged()).filter((entry) => entry === announce)).toHaveLength(1)
  expect(await unmarkedFloats(section)).toBe(0)
  await expect(section).not.toContainText('NaN')
})
