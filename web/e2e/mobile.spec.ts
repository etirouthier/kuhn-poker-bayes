import { expect, test, type Locator, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'

// WEB-01 : a 390 px de large, la page ne defile jamais horizontalement, a l'ouverture, a chaque ancre et
// dans la situation qui affiche le tableau d'esperance le plus large (Collant, Roi, check).
test.use({ viewport: { width: 390, height: 844 } })

const ANCHORS = ['regles', 'main-jouable', 'reseau', 'calculateur', 'inference'] as const

async function overflow(page: Page): Promise<{ scrollWidth: number; innerWidth: number }> {
  // Pas de global document/window : le projet de typage des e2e n'a pas la bibliotheque DOM.
  return page.locator('html').evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    innerWidth: el.ownerDocument.defaultView?.innerWidth ?? 0,
  }))
}

async function expectNoHorizontalScroll(page: Page, where: string) {
  const { scrollWidth, innerWidth } = await overflow(page)
  expect(scrollWidth, `defilement horizontal ${where}`).toBeLessThanOrEqual(innerWidth)
}

/** Erreurs de console et reponses >= 400, a verifier en fin de test. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console : ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror : ${e.message}`))
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()} : ${r.url()}`)
  })
  return problems
}

test('390 px : aucun defilement horizontal a l ouverture ni apres chaque ancre', async ({ page }) => {
  const problems = watch(page)
  await page.goto('./')
  await expectNoHorizontalScroll(page, 'a l ouverture')
  for (const id of ANCHORS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `a #${id}`)
  }
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  for (const name of [fr['nav.rules'], fr['nav.hand'], fr['nav.network'], fr['nav.calculator'], fr['nav.inference']]) {
    await nav.getByRole('link', { name, exact: true }).click()
    await expectNoHorizontalScroll(page, `apres le lien « ${name} »`)
  }
  expect(problems).toEqual([])
})

test('390 px : la main jouable, son resultat et ses boutons tiennent dans la largeur, boutons de 44 px', async ({
  page,
}) => {
  const problems = watch(page)
  await page.goto('./')
  await page.locator('#main-jouable').scrollIntoViewIfNeeded()
  const buttons = page.locator('#main-jouable [data-testid^="hand-a2-"]')
  await expect(buttons).toHaveCount(2)
  for (let i = 0; i < 2; i++) {
    const box = await buttons.nth(i).boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  }
  await buttons.first().click()
  await expect(page.getByTestId('hand-result')).toHaveAttribute('data-j2', /^-?\d+$/)
  await expectNoHorizontalScroll(page, 'apres une main jouee')
  for (const id of ['hand-analyse', 'hand-new']) {
    const box = await page.getByTestId(id).boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  }
  expect(problems).toEqual([])
})

test('390 px : profil Collant, Roi et check (tableau d esperance le plus large), sans defilement horizontal', async ({
  page,
}) => {
  const problems = watch(page)
  await page.goto('./')
  await page.getByTestId('profile-collant').check()
  await page.getByTestId('c2-R').click()
  await page.getByTestId('a1-check').click()
  await expect(page.getByTestId('a1-check')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#calculateur').scrollIntoViewIfNeeded()
  await expectNoHorizontalScroll(page, 'avec Collant, Roi, check')
  await page.getByTestId('lang-toggle').click()
  await expectNoHorizontalScroll(page, 'avec Collant, Roi, check, en anglais')
  expect(problems).toEqual([])
})

// ---- Module 1, section #inference (WEB-08, filet de securite de la phase 2) ----
// Ces controles mesurent des boites englobantes et le defilement de la page ; la lisibilite des puces et des legendes, la
// qualite du defilement des tables et l'ergonomie au doigt restent controlees a la main (human-check du plan 02-18).

const TOUCH_MIN = 44
const SUBSECTIONS = ['inf-elimination', 'inf-cliques', 'inf-concord', 'inf-joint', 'inf-freq', 'inf-exterieur'] as const

type Box = { x: number; y: number; width: number; height: number }

async function boxOf(locator: Locator, label: string): Promise<Box> {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox()
  if (box === null) throw new Error(`${label} : pas de boite englobante`)
  return box
}

/** Deux boites se recouvrent-elles (surface commune > 0,5 px dans chaque sens) ? */
function overlap(a: Box, b: Box): boolean {
  const EPS = 0.5
  return a.x + a.width - EPS > b.x && b.x + b.width - EPS > a.x && a.y + a.height - EPS > b.y && b.y + b.height - EPS > a.y
}

/** Aucune paire de boites ne se recouvre. */
async function expectNoOverlap(named: [string, Locator][], where: string) {
  const boxes: [string, Box][] = []
  for (const [name, locator] of named) boxes.push([name, await boxOf(locator, name)])
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const [nameA, a] = boxes[i]!
      const [nameB, b] = boxes[j]!
      expect(overlap(a, b), `${where} : ${nameA} recouvre ${nameB}`).toBe(false)
    }
  }
}

/** Chaque cible mesure au moins 44 px de haut (et de large) et tient dans la largeur de la fenetre. */
async function expectTouchTargets(page: Page, ids: string[], where: string) {
  const { innerWidth } = await overflow(page)
  for (const id of ids) {
    const box = await boxOf(page.getByTestId(id).first(), id)
    expect(box.height, `${where} : hauteur de ${id}`).toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(box.width, `${where} : largeur de ${id}`).toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(box.x + box.width, `${where} : ${id} dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }
}

test('390 px : chaque sous-section de #inference, bulle de facteur, concordance et detail exterieur ouverts, sans defilement horizontal', async ({
  page,
}) => {
  const problems = watch(page)
  await page.goto('./')
  const ids = await page.locator('section[id^="inf-"]').evaluateAll((els) => els.map((el) => el.id))
  expect(ids).toEqual([...SUBSECTIONS])

  for (const id of SUBSECTIONS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `a #${id}`)
  }

  // Bulle d'un facteur (tau_1, a la somme de A2), puis toutes ses cases : la table la plus large de l'elimination.
  const next = page.getByTestId('ve-next')
  for (let i = 0; i < 3; i += 1) await next.click()
  await page.getByTestId('ve-chip-tau_1').click()
  const bubble = page.getByTestId('ve-bubble')
  await expect(bubble).toBeVisible()
  await expectNoHorizontalScroll(page, 'avec la bulle de tau_1')
  await bubble.getByRole('button', { name: fr['fac.bubble.showzeros'], exact: true }).click()
  await expectNoHorizontalScroll(page, 'avec toutes les cases de tau_1')
  await page.keyboard.press('Escape')

  // Table de concordance (situation par defaut), puis la table de la loi jointe.
  await page.getByTestId('concord').scrollIntoViewIfNeeded()
  await expectNoHorizontalScroll(page, 'avec la table de concordance')
  await page.getByTestId('jt-table').scrollIntoViewIfNeeded()
  await expectNoHorizontalScroll(page, 'avec la table de la loi jointe')

  // Detail du point de vue exterieur : le cas le plus large (check, mise de J2, A3 non joue : deux branches par couple).
  await page.getByTestId('a1-check').click()
  const section = page.locator('#inf-exterieur')
  await section.getByTestId('out-a2-mise').click()
  await expect(section.getByTestId('out-a3-none')).toHaveAttribute('aria-pressed', 'true')
  await section.getByTestId('out-table').scrollIntoViewIfNeeded()
  await expectNoHorizontalScroll(page, 'avec le detail du point de vue exterieur')
  // La table defile dans sa region, qui reste dans la fenetre.
  const { innerWidth } = await overflow(page)
  const regions = section.locator('[role="region"]')
  expect(await regions.count()).toBeGreaterThan(0)
  for (let i = 0; i < (await regions.count()); i += 1) {
    const box = await boxOf(regions.nth(i), `region ${i}`)
    expect(box.x + box.width, `region ${i} dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }

  // Meme parcours en anglais : textes plus longs, memes bornes.
  await page.getByTestId('lang-toggle').click()
  for (const id of SUBSECTIONS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `a #${id}, en anglais`)
  }
  expect(problems).toEqual([])
})

test('390 px : les boites des noeuds de la figure d\'elimination ne se recouvrent pas', async ({ page }) => {
  await page.goto('./')
  // La figure elle-meme tient dans la fenetre ; ses noeuds sont ensuite compares deux a deux.
  const figure = await boxOf(page.getByTestId('ve-figure'), 've-figure')
  expect(figure.x + figure.width, 've-figure dans la fenetre').toBeLessThanOrEqual((await overflow(page)).innerWidth + 1)
  const nodes: [string, Locator][] = ['C1', 'C2', 'A1', 'A2', 'A3'].map((v) => [
    `noeud ${v}`,
    page.getByTestId(`ve-node-${v}`).locator('.box'),
  ])
  await expectNoOverlap(nodes, 'figure d\'elimination, etape 0')
  // A l'etape « Sommer A2 » : etats observe, requete, en cours (traits de bordure plus epais).
  for (let i = 0; i < 3; i += 1) await page.getByTestId('ve-next').click()
  await expect(page.getByTestId('ve-node-A2')).toHaveAttribute('data-state', 'active')
  await expectNoOverlap(nodes, 'figure d\'elimination, somme de A2')
  await expectNoHorizontalScroll(page, 'avec la figure d\'elimination animee')
})

test('390 px : les boites, le separateur et les puces de message de l\'arbre de cliques ne se recouvrent pas', async ({
  page,
}) => {
  await page.goto('./')
  const parts: [string, Locator][] = [
    ['clique 1', page.getByTestId('ct-clique-1').locator('.box')],
    ['separateur', page.getByTestId('ct-separator').locator('.box')],
    ['clique 2', page.getByTestId('ct-clique-2').locator('.box')],
    ['puce 1-2', page.getByTestId('ct-msg-1-2').locator('.chip')],
    ['puce 2-1', page.getByTestId('ct-msg-2-1').locator('.chip')],
  ]
  await expectNoOverlap(parts, 'arbre de cliques, etape 0')
  // Etapes d'envoi puis de coherence : boites en etat, mot d'etat, coches.
  for (const step of [1, 4, 6]) {
    await page.getByTestId('ct-scrub').fill(String(step))
    await expect(page.getByTestId('ct-controls')).toHaveAttribute('data-step', String(step))
    await expectNoOverlap(parts, `arbre de cliques, etape ${step}`)
  }
  // Le nom du message (μ et son indice, a la taille d'etiquette) reste dans sa puce et ne touche pas la coche de fin.
  for (const key of ['1-2', '2-1']) {
    const msg = page.getByTestId(`ct-msg-${key}`)
    const chip = await boxOf(msg.locator('.chip'), `puce ${key}`)
    const name = await boxOf(msg.locator('text.mu'), `nom du message ${key}`)
    expect(name.x, `nom ${key} dans la puce, a gauche`).toBeGreaterThanOrEqual(chip.x - 0.5)
    expect(name.x + name.width, `nom ${key} dans la puce, a droite`).toBeLessThanOrEqual(chip.x + chip.width + 0.5)
    expect(name.y, `nom ${key} dans la puce, en haut`).toBeGreaterThanOrEqual(chip.y - 0.5)
    expect(name.y + name.height, `nom ${key} dans la puce, en bas`).toBeLessThanOrEqual(chip.y + chip.height + 0.5)
    await expect(msg).toHaveAttribute('data-state', 'done')
    await expectNoOverlap([[`nom ${key}`, msg.locator('text.mu')], [`coche ${key}`, msg.locator('.done-mark')]], `message ${key}, etape 6`)
  }
  await expectNoHorizontalScroll(page, 'avec l\'arbre de cliques anime')
})

test('390 px : barres de controle, curseurs de J2 et effectifs cliquables gardent des cibles de 44 px', async ({
  page,
}) => {
  await page.goto('./')
  for (const prefix of ['ve', 'ct']) {
    await expectTouchTargets(
      page,
      [
        `${prefix}-reset`,
        `${prefix}-prev`,
        `${prefix}-play`,
        `${prefix}-next`,
        `${prefix}-speed-slow`,
        `${prefix}-speed-normal`,
        `${prefix}-speed-fast`,
        `${prefix}-scrub`,
      ],
      `barre ${prefix}`,
    )
    const controls = await boxOf(page.getByTestId(`${prefix}-controls`), `${prefix}-controls`)
    expect(controls.x + controls.width, `${prefix}-controls dans la fenetre`).toBeLessThanOrEqual(
      (await overflow(page)).innerWidth + 1,
    )
  }

  // Les autres pastilles radio (meme motif .segment que la vitesse) : l'entree couvre la pastille entiere, 44 px.
  await expectTouchTargets(
    page,
    [
      'display-fraction',
      'display-decimal',
      've-order-topo',
      've-order-inverse',
      've-order-libre',
      'jt-stage-none',
      'jt-stage-a1',
      'jt-stage-all',
    ],
    'pastilles radio',
  )

  // Effectifs « ≈ » : chaque bouton fait 44 px, ouvert comme ferme.
  const approx = page.locator('#inf-freq button[data-testid^="fq-count-"]')
  expect(await approx.count()).toBeGreaterThan(0)
  for (let i = 0; i < (await approx.count()); i += 1) {
    const box = await boxOf(approx.nth(i), `effectif ${i}`)
    expect(box.height, `hauteur de l'effectif ${i}`).toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(box.width, `largeur de l'effectif ${i}`).toBeGreaterThanOrEqual(TOUCH_MIN)
  }
  await approx.first().click()
  await expect(approx.first()).toHaveAttribute('aria-expanded', 'true')
  await expectNoHorizontalScroll(page, 'avec un effectif ouvert')

  // Six curseurs de J2, jetons de A2 et bouton Nash.
  const p2Sliders = ['call', 'bet'].flatMap((kind) => ['V', 'D', 'R'].map((card) => `p2-${kind}-${card}`))
  await expectTouchTargets(page, [...p2Sliders, 'out-a2-suit', 'out-a2-couche', 'out-p2-nash'], 'point de vue exterieur')
  await page.getByTestId('p2-bet-V').fill('6')
  await expectNoHorizontalScroll(page, 'apres un changement de curseur de J2')
})
