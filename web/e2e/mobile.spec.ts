import { expect, test, type Locator, type Page } from '@playwright/test'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// WEB-01 : a 390 px de large, la page ne defile jamais horizontalement, a l'ouverture, a chaque ancre et
// dans la situation qui affiche le tableau d'esperance le plus large (Collant, Roi, check).
test.use({ viewport: { width: 390, height: 844 } })

const ANCHORS = [
  'regles',
  'main-jouable',
  'reseau',
  'calculateur',
  'inference',
  'estimation',
  'match',
  'apprentissage',
  'jouer-j2',
  // Phase 5 (plan 05-13) : la section des agents et ses trois sous-sections.
  'agents',
  'agents-why',
  'agents-gain',
  'agents-moyenne',
] as const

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
  for (const name of [
    fr['nav.rules'],
    fr['nav.hand'],
    fr['nav.network'],
    fr['nav.calculator'],
    fr['nav.inference'],
    fr['nav.estimation'],
    fr['nav.match'],
    fr['nav.live'],
    fr['nav.liveplay'],
    fr['nav.agents'],
  ]) {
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

// ---- Module 2, sections #estimation et #match (WEB-01, WEB-05, WEB-08, phase 3) ----
// Meme principe que pour #inference : on mesure le defilement de la page, les boites englobantes et les cibles tactiles ;
// la qualite visuelle des tables (premiere colonne collante), la densite du nuage de points et l'usage au doigt des
// curseurs restent controles a la main (human-check du plan 03-14).

const EST_SUBSECTIONS = ['est-reglages', 'est-historique', 'est-comparaison', 'est-em', 'est-etape-e', 'est-repetitions'] as const
const MATCH_SUBSECTIONS = ['match-reponse', 'match-partie', 'match-courbe', 'match-donnes'] as const
/** Duree maximale d'un calcul de 100 repetitions (trois tailles d'historique) dans le navigateur, suite en parallele. */
const REPETITIONS_MS = 90_000

/** Chaque region defilante visible de #estimation et de #match reste dans la fenetre. */
async function expectRegionsInWindow(page: Page, where: string) {
  const { innerWidth } = await overflow(page)
  const regions = page.locator('#estimation [role="region"], #match [role="region"]')
  const count = await regions.count()
  for (let i = 0; i < count; i += 1) {
    const region = regions.nth(i)
    if (!(await region.isVisible())) continue
    const box = await boxOf(region, `region ${i}`)
    expect(box.x, `${where} : region ${i} a gauche`).toBeGreaterThanOrEqual(-1)
    expect(box.x + box.width, `${where} : region ${i} dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }
}

/** Page sans defilement horizontal, regions dans la fenetre, a chaque sous-section des deux modules. */
async function expectModule2Fits(page: Page, where: string) {
  for (const id of ['estimation', ...EST_SUBSECTIONS, 'match', ...MATCH_SUBSECTIONS]) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `${where}, a #${id}`)
  }
  await expectRegionsInWindow(page, where)
}

test('390 px : chaque sous-section du module 2, dans ses etats les plus larges, en francais puis en anglais, sans defilement horizontal', async ({
  page,
}) => {
  test.setTimeout(240_000)
  const problems = watch(page)
  await page.goto('./')

  const estIds = await page.locator('section[id^="est-"]').evaluateAll((els) => els.map((el) => el.id))
  expect(estIds).toEqual([...EST_SUBSECTIONS])
  const matchIds = await page.locator('section[id^="match-"]').evaluateAll((els) => els.map((el) => el.id))
  expect(matchIds).toEqual([...MATCH_SUBSECTIONS])

  await expectModule2Fits(page, 'a l\'ouverture')

  // Etats les plus larges : 10 000 donnes, vraie carte affichee, tableau des iterations ouvert.
  await page.getByTestId('est-n-10000').check()
  await expect(page.getByTestId('est-hist-summary')).toHaveAttribute('data-total', '10000')
  await expectModule2Fits(page, 'avec 10 000 donnes')
  await page.getByTestId('est-hist-reveal').check()
  await expectModule2Fits(page, 'avec la vraie carte affichee')
  await page.getByTestId('est-em-table-toggle').click()
  await expect(page.getByTestId('est-em-table-toggle')).toHaveAttribute('aria-expanded', 'true')
  await expectModule2Fits(page, 'avec le tableau des iterations ouvert')

  // Repetitions terminees : nuage de points, table de statistiques, phrase de lecture.
  await page.getByTestId('est-rep-n-100').check()
  await page.getByTestId('est-rep-run').click()
  await expect(page.getByTestId('est-status')).toHaveText(fr['est.rep.done'].replace('{n}', '100'), {
    timeout: REPETITIONS_MS,
  })
  await expect(page.getByTestId('est-rep-results')).toHaveAttribute('aria-busy', 'false')
  await expectModule2Fits(page, 'avec les repetitions terminees')

  // Detail d'une donne ouvert : l'etat le plus large de #match-donnes.
  const open = page.getByTestId('mt-deals-open-1')
  await boxOf(open, 'mt-deals-open-1')
  await open.click()
  await expect(page.getByTestId('mt-deal-detail')).toBeVisible()
  await expectModule2Fits(page, 'avec le detail d\'une donne')

  // Meme parcours en anglais : textes plus longs, memes bornes. Les etats ouverts sont gardes.
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expectModule2Fits(page, 'en anglais')
  expect(problems).toEqual([])
})

/**
 * Pastilles radio du module 2 : la cible tactile est l'etiquette qui entoure l'entree (la petite pastille ronde de
 * l'entree n'est pas la zone de clic). Au moins 44 px dans chaque sens, dans la fenetre.
 */
async function expectPillTargets(page: Page, ids: string[], where: string) {
  const { innerWidth } = await overflow(page)
  for (const id of ids) {
    const pill = page.getByTestId(id).first().locator('xpath=ancestor::label[1]')
    const box = await boxOf(pill, id)
    expect(box.height, `${where} : hauteur de la pastille ${id}`).toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(box.width, `${where} : largeur de la pastille ${id}`).toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(box.x + box.width, `${where} : pastille ${id} dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }
}

test('390 px : les commandes du module 2 gardent des cibles de 44 px dans la fenetre', async ({ page }) => {
  await page.goto('./')
  const first = async (prefix: string): Promise<string> => {
    const id = await page.locator(`[data-testid^="${prefix}"]`).first().getAttribute('data-testid')
    if (id === null) throw new Error(`aucun element ${prefix}`)
    return id
  }
  const sliders = ['bet-V', 'bet-D', 'bet-R', 'call-V', 'call-D', 'call-R'].flatMap((s) => [`est-j1-${s}`, `est-p2-${s}`])
  await expectPillTargets(
    page,
    [
      ...['bluffeur', 'passif', 'trop_prudent', 'collant', 'nash', 'libre'].map((p) => `est-profile-${p}`),
      'est-n-100',
      'est-rep-n-100',
      'est-rep-param-theta_V',
      'mt-size-1000',
    ],
    'pastilles du module 2',
  )
  await expectTouchTargets(
    page,
    [
      ...sliders,
      'est-p2-nash',
      'est-seed',
      'est-seed-new',
      'est-hist-next',
      await first('est-hist-estep-'),
      'em-reset',
      'em-prev',
      'em-play',
      'em-next',
      'em-speed-slow',
      'em-scrub',
      'est-e-prev',
      'est-e-next',
      'est-rep-run',
      await first('mt-deals-open-'),
      'mt-deals-next',
      'mt-curve-scrub',
    ],
    'module 2',
  )
  // Arreter un calcul : le bouton n'existe que pendant le calcul ; le processeur ralenti laisse le temps de le mesurer.
  await slowCpu(page)
  await page.getByTestId('est-rep-n-500').check()
  await page.getByTestId('est-rep-run').click()
  await expectTouchTargets(page, ['est-rep-cancel'], 'arret du calcul')
  await page.getByTestId('est-rep-cancel').click()
  await expect(page.getByTestId('est-rep-cancelled')).toBeVisible()
  await expectNoHorizontalScroll(page, 'apres l\'arret d\'un calcul')
})

test('390 px : les etiquettes directes des quatre courbes de gain ne se recouvrent pas, au defaut et au profil Nash', async ({
  page,
}) => {
  await page.goto('./')
  const labels = (): [string, Locator][] =>
    (['em', 'naive', 'nash', 'oracle'] as const).map((id) => [
      fr[`mt.s.${id}` as const],
      page.getByTestId('mt-curve').getByTestId(`mt-curve-label-${id}`),
    ])
  for (const [name, locator] of labels()) await expect(locator, name).toHaveText(name)
  await expectNoOverlap(labels(), 'courbes de gain, profil par defaut')
  const { innerWidth } = await overflow(page)
  for (const [name, locator] of labels()) {
    const box = await boxOf(locator, name)
    expect(box.x + box.width, `etiquette « ${name} » dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }

  // Profil Nash : J1 joue comme l'equilibre, les quatre courbes sont les plus proches.
  await page.getByTestId('est-profile-nash').check()
  await expectNoOverlap(labels(), 'courbes de gain, profil Nash')
  // Curseur de donne au debut : les courbes partent de zero, les etiquettes restent en place.
  await page.getByTestId('mt-curve-scrub').fill('0')
  await expectNoOverlap(labels(), 'courbes de gain, curseur a zero')
})

test('390 px : aucun bouton, lien ni libelle du module 2 ne coupe son texte, en francais', async ({ page }) => {
  await page.goto('./')
  // Etats ou les libelles sont les plus nombreux : vraie carte, tableau des iterations, detail d'une donne.
  await page.getByTestId('est-hist-reveal').check()
  await page.getByTestId('est-em-table-toggle').click()
  await boxOf(page.getByTestId('mt-deals-open-1'), 'mt-deals-open-1')
  await page.getByTestId('mt-deals-open-1').click()
  await expect(page.getByTestId('mt-deal-detail')).toBeVisible()

  // Pas de types DOM dans ce projet (tsconfig.node) : le strict necessaire est decrit ici.
  type Rect = { left: number; right: number; width: number; height: number }
  type Dom = {
    nodeType: number
    textContent: string | null
    childNodes: ArrayLike<Dom>
    ownerDocument: { createRange(): { selectNodeContents(node: Dom): void; getBoundingClientRect(): Rect } }
    getBoundingClientRect(): Rect
    scrollWidth: number
    clientWidth: number
    tagName: string
  }
  const cut = await page.locator('#estimation, #match').evaluateAll((roots) => {
    const out: string[] = []
    const label = (el: Dom): string => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)
    // Le texte d'un element tient dans sa boite : chaque noeud de texte visible reste entre ses bords gauche et droit
    // (un texte coupe par overflow:hidden ou deborde garde sa mise en page, donc sa boite sort de l'element).
    const textOutside = (el: Dom, host: Rect, node: Dom): boolean => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === 3) {
          if ((child.textContent ?? '').trim() === '') continue
          const range = el.ownerDocument.createRange()
          range.selectNodeContents(child)
          const r = range.getBoundingClientRect()
          if (r.left < host.left - 1 || r.right > host.right + 1) return true
        } else if (child.nodeType === 1) {
          const box = child.getBoundingClientRect()
          // Un sous-arbre visuellement cache (1 px) n'est pas lu : seul ce que l'apprenant voit compte.
          if (box.width <= 2 || box.height <= 2) continue
          if (textOutside(el, host, child)) return true
        }
      }
      return false
    }
    for (const root of roots) {
      for (const node of Array.from(root.querySelectorAll('button, a, label'))) {
        const el = node as unknown as Dom
        const box = el.getBoundingClientRect()
        if (box.width <= 2 || box.height <= 2) continue
        // Les etiquettes de pastille portent une entree radio transparente qui deborde de 2 px : seul leur texte est mesure.
        const clipped = el.tagName !== 'LABEL' && el.scrollWidth > el.clientWidth + 1
        if (clipped || textOutside(el, box, el)) out.push(`${label(el)} (${el.scrollWidth} > ${el.clientWidth})`)
      }
    }
    return out
  })
  expect(cut, 'textes coupes').toEqual([])
})

// ---- Module 3, sections #apprentissage et #jouer-j2 (WEB-01, LIVE-03, LIVE-04, LIVE-05, phase 4) ----
// Meme principe que pour les modules 1 et 2 : on mesure le defilement de la page, les boites englobantes et les cibles
// tactiles ; la qualite visuelle des tables, la lisibilite des six cartes (douze graphiques) et l'usage au doigt restent
// controles a la main (human-check du plan 04-15).

const LIVE_SUBSECTIONS = ['apprentissage', 'live-reglages', 'live-observation', 'jouer-j2', 'live-main', 'live-posterior', 'live-gain'] as const

/** Chaque ancre du module 3 : page sans defilement horizontal, regions de table dans la fenetre. */
async function expectModule3Fits(page: Page, where: string) {
  for (const id of LIVE_SUBSECTIONS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `${where}, a #${id}`)
  }
  const { innerWidth } = await overflow(page)
  const regions = page.locator('#apprentissage [role="region"], #jouer-j2 [role="region"]')
  const count = await regions.count()
  expect(count, 'regions de table du module 3').toBeGreaterThan(0)
  for (let i = 0; i < count; i += 1) {
    const region = regions.nth(i)
    if (!(await region.isVisible())) continue
    const box = await boxOf(region, `region ${i}`)
    expect(box.x, `${where} : region ${i} a gauche`).toBeGreaterThanOrEqual(-1)
    expect(box.x + box.width, `${where} : region ${i} dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }
}

/** Les boutons d'action de la main en cours deviennent actifs quand les valeurs sont calculees (calcul asynchrone). */
async function actionsReady(page: Page): Promise<void> {
  const buttons = page.locator('#jouer-j2 [data-testid^="lv-a2-"]')
  await expect(buttons).toHaveCount(2, { timeout: 60_000 })
  for (const button of await buttons.all()) await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
}

test('390 px : le module 3 tient dans la largeur a l ouverture, apres un saut de 100, pendant une main et apres la revelation', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const problems = watch(page)
  await page.goto('./')
  const apprentissage = page.locator('#apprentissage')
  const play = page.locator('#jouer-j2')
  await expectModule3Fits(page, 'a l\'ouverture')

  // Cibles tactiles de l'etape 1 : boutons de saut (qui passent a la ligne), « Arreter le calcul » pendant un calcul.
  await expectTouchTargets(page, ['lv-jump-10', 'lv-jump-100'], 'boutons de saut')
  await apprentissage.getByTestId('lv-jump-100').click()
  await expect(apprentissage.getByTestId('lv-controls')).toHaveAttribute('data-step', '100', { timeout: 120_000 })
  await expect(apprentissage.getByTestId('lv-busy')).toHaveCount(0)
  await expectModule3Fits(page, 'apres un saut de 100 mains')

  // Etape 2 : deux cartes d'action empilees, boutons de 44 px, puis une decision.
  await actionsReady(page)
  const cards = play.locator('[data-testid^="lv-ev-"][data-action]')
  expect(await cards.count()).toBe(2)
  const first = await boxOf(cards.nth(0), 'premiere carte d\'action')
  const second = await boxOf(cards.nth(1), 'deuxieme carte d\'action')
  expect(second.y, 'les deux cartes d\'action sont empilees : la seconde commence sous la premiere').toBeGreaterThanOrEqual(first.y + first.height - 1)
  const actionIds = await play.locator('[data-testid^="lv-a2-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid') ?? ''))
  expect(actionIds).toHaveLength(2)
  await expectTouchTargets(page, actionIds, 'boutons d\'action de J2')
  await expectNoHorizontalScroll(page, 'pendant une main de l\'etape 2')

  await page.getByTestId(actionIds[0]!).click()
  await expect(play.getByTestId('lv-hand-result')).toBeVisible()
  await expectTouchTargets(page, ['lv-next-hand'], 'main suivante')
  await expectModule3Fits(page, 'apres une decision')

  // Revelation : le rapport se lit dans la meme largeur.
  await play.getByTestId('lv-reveal-play').click()
  await expect(apprentissage.getByTestId('lv-reveal-report')).toBeVisible()
  await expectModule3Fits(page, 'apres la revelation')

  // Meme parcours en anglais : textes plus longs, memes bornes.
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expectModule3Fits(page, 'en anglais')
  expect(problems).toEqual([])
})

// ---- Phase 5, section #agents et visites guidees (WEB-09, WEB-01, plan 05-13) ----
// Meme principe : on mesure le defilement de la page (les trois visites ouvertes, la moyenne, la revelation) ; la lisibilite des cartes, des
// tables, des petits multiples et du contour de surbrillance au doigt reste controlee a la main (UAT de la phase 5).

const AGENTS_ANCHORS = ['agents', 'agents-why', 'agents-gain', 'agents-moyenne'] as const

/** Chaque ancre de la section des agents : page sans defilement horizontal, regions de table dans la fenetre. */
async function expectAgentsFit(page: Page, where: string) {
  for (const id of AGENTS_ANCHORS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `${where}, a #${id}`)
  }
  const { innerWidth } = await overflow(page)
  const regions = page.locator('#agents [role="region"]')
  const count = await regions.count()
  for (let i = 0; i < count; i += 1) {
    const region = regions.nth(i)
    if (!(await region.isVisible())) continue
    const box = await boxOf(region, `region ${i}`)
    expect(box.x, `${where} : region ${i} a gauche`).toBeGreaterThanOrEqual(-1)
    expect(box.x + box.width, `${where} : region ${i} dans la fenetre`).toBeLessThanOrEqual(innerWidth + 1)
  }
}

test('390 px : [e2e-mobile-390] #agents tient dans la largeur avec les trois visites ouvertes, apres la moyenne et apres la revelation, en francais puis en anglais', async ({
  page,
}) => {
  test.setTimeout(480_000)
  const problems = watch(page)
  await page.goto('./')
  // A la premiere venue, les trois visites sont ouvertes : leurs encarts et leur contour de surbrillance restent dans la largeur.
  for (const m of ['m1', 'm2', 'm3']) await expect(page.getByTestId(`tour-${m}`)).toHaveAttribute('data-open', 'true')
  await expectAgentsFit(page, 'a l\'ouverture, trois visites ouvertes')
  for (const m of ['m1', 'm2', 'm3']) {
    await page.getByTestId(`tour-${m}`).scrollIntoViewIfNeeded()
    await expectNoHorizontalScroll(page, `avec la visite ${m} ouverte`)
  }

  // Trois mains jouees : les cartes des agents, leur etat avant la revelation.
  const play = page.locator('#jouer-j2')
  for (let hand = 1; hand <= 3; hand += 1) {
    await actionsReady(page)
    await play.locator('[data-testid^="lv-a2-"]').first().click()
    await expect(play.getByTestId('lv-hand-result')).toBeVisible()
    if (hand < 3) await play.getByTestId('lv-next-hand').click()
  }
  await expectAgentsFit(page, 'apres trois mains, avant la revelation')

  // La moyenne : panneau en cours de calcul, puis table et petits multiples.
  const agents = page.locator('#agents')
  await agents.getByTestId('ag-avg-run').click()
  await expect(agents.getByTestId('ag-avg-done')).toBeVisible({ timeout: 360_000 })
  await expect(agents.locator('svg[data-testid^="ag-avgband-"]')).toHaveCount(5)
  await expectAgentsFit(page, 'apres la moyenne')

  // La revelation : cartes avec valeurs, table des agents, deux courbes.
  await agents.getByTestId('lv-reveal-agents').click()
  await expect(agents.getByTestId('ag-table')).toBeVisible({ timeout: 120_000 })
  await expect(agents.getByTestId('ag-curve-gain')).toBeVisible()
  await expectAgentsFit(page, 'apres la revelation')

  // Meme parcours en anglais : textes plus longs, memes bornes.
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expectAgentsFit(page, 'en anglais')
  expect(problems).toEqual([])
})
