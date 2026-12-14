import { expect, test } from '@playwright/test'
import { DEFAULT_SEED, SEED_MAX } from '../src/core/rng'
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

// Sous-section #est-reglages (EST-01, WEB-05) : profil de J1, curseurs, J2, nombre de donnes, graine. Les valeurs estimees
// sont lues dans data-value ; aucun nombre n'est ecrit en dur (l'historique est rejoue par la graine).

/** Texte de l'erreur de graine, tel que le dictionnaire le donne (le maximum vient du moteur). */
const SEED_INVALID = fr['est.seed.invalid'].replace('{max}', String(SEED_MAX))

test('la graine rejoue le meme historique : 12345 change la valeur, la graine par defaut la rend', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const seed = section.getByTestId('est-seed')
  const em = section.getByTestId('est-cmp-theta_V-em')
  await expect(seed).toHaveValue(String(DEFAULT_SEED))
  const original = await em.getAttribute('data-value')
  expect(original).not.toBeNull()

  await seed.fill('12345')
  await seed.press('Enter')
  await expect(seed).toHaveValue('12345')
  await expect(seed).toHaveAttribute('aria-invalid', 'false')
  await expect(em).not.toHaveAttribute('data-value', original!)
  await expect(section.getByTestId('est-status')).toHaveText(fr['est.seed.changed'].replace('{seed}', '12345'))

  await seed.fill(String(DEFAULT_SEED))
  await seed.press('Enter')
  await expect(em).toHaveAttribute('data-value', original!)
})

test('graine invalide : la precedente reste, aria-invalid, message et annonce ; les bornes 0 et 4294967295 passent', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const seed = section.getByTestId('est-seed')
  const em = section.getByTestId('est-cmp-theta_V-em')
  const original = await em.getAttribute('data-value')
  expect(original).not.toBeNull()

  // Texte, vide, negatif, un de plus que le maximum : tous refuses, la graine active reste lisible dans le champ.
  for (const typed of ['abc', '', '-5', '4294967296']) {
    await seed.fill(typed)
    await seed.press('Tab')
    await expect(seed, `« ${typed} »`).toHaveAttribute('aria-invalid', 'true')
    await expect(section.getByTestId('est-seed-error')).toContainText(SEED_INVALID)
    await expect(section.getByTestId('est-status')).toHaveText(SEED_INVALID)
    await expect(seed).toHaveValue(String(DEFAULT_SEED))
    await expect(em).toHaveAttribute('data-value', original!)
  }

  for (const edge of ['0', '4294967295']) {
    await seed.fill(edge)
    await seed.press('Enter')
    await expect(seed, edge).toHaveValue(edge)
    await expect(seed).toHaveAttribute('aria-invalid', 'false')
    await expect(section.getByTestId('est-seed-error')).toHaveCount(0)
  }
})

test('Nouveau tirage ecrit une graine visible, annonce le changement, et la meme graine rejoue le meme historique', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const seed = section.getByTestId('est-seed')
  const em = section.getByTestId('est-cmp-theta_V-em')
  const before = await seed.inputValue()

  await section.getByTestId('est-seed-new').click()
  await expect(seed).not.toHaveValue(before)
  const drawn = await seed.inputValue()
  expect(drawn).toMatch(/^\d{1,10}$/)
  expect(Number(drawn)).toBeLessThanOrEqual(SEED_MAX)
  await expect(seed).toHaveAttribute('aria-invalid', 'false')
  await expect(section.getByTestId('est-status')).toHaveText(fr['est.seed.changed'].replace('{seed}', drawn))
  const replayed = await em.getAttribute('data-value')
  expect(replayed).not.toBeNull()

  // La graine tiree est copiable : la saisir a la main redonne exactement le meme historique.
  await seed.fill(String(DEFAULT_SEED))
  await seed.press('Enter')
  await expect(em).not.toHaveAttribute('data-value', replayed!)
  await seed.fill(drawn)
  await seed.press('Enter')
  await expect(em).toHaveAttribute('data-value', replayed!)
})

test('le nombre de donnes recalcule la table ; 10 000 donnes reste sous 2 s', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const em = section.getByTestId('est-cmp-theta_V-em')
  await expect(section.getByTestId('est-n-1000')).toBeChecked()
  const at1000 = await em.getAttribute('data-value')

  await section.getByTestId('est-n-100').check()
  await expect(section.getByTestId('est-n-100')).toBeChecked()
  await expect(em).not.toHaveAttribute('data-value', at1000!)
  await expect(section.getByTestId('est-status')).toContainText(new RegExp(fr['est.status.history'].split('{n}')[0]!.trim()))
  const at100 = await em.getAttribute('data-value')

  const start = Date.now()
  await section.getByTestId('est-n-10000').check()
  await expect(section.getByTestId('est-n-10000')).toBeChecked()
  await expect(em).not.toHaveAttribute('data-value', at100!, { timeout: 2000 })
  expect(Date.now() - start).toBeLessThan(2000)
})

test('J2 ne misant jamais apres un check : l\'avertissement apparait, phi_V de l\'EM est « aucune donnee », Remettre Nash le retire', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const warn = section.getByTestId('est-nodata-warn')
  await expect(warn).toHaveCount(0)
  await expect(section.getByTestId('est-p2-nash')).toBeVisible()
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toBeVisible()

  for (const card of ['V', 'D', 'R']) await section.getByTestId(`est-p2-bet-${card}`).fill('0')
  await expect(warn).toBeVisible()
  await expect(warn).toHaveAttribute('data-params', 'phi_V,phi_D,phi_R')
  await expect(section.getByTestId('est-cmp-phi_V-em')).toHaveAttribute('data-kind', 'none')
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toHaveCount(0)
  // Le module continue de fonctionner : la ligne de theta reste un flottant.
  await expect(section.getByTestId('est-cmp-theta_V-em')).toHaveAttribute('data-kind', 'float')

  await section.getByTestId('est-p2-nash').click()
  await expect(warn).toHaveCount(0)
  await expect(section.getByText(fr['out.p2.isnash'], { exact: true })).toBeVisible()
})

test('toucher un curseur de J1 coche « Libre » et recalcule la vraie valeur ; un profil replace les six curseurs', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  await expect(section.getByTestId('est-profile-trop_prudent')).toBeChecked()

  await section.getByTestId('est-j1-call-D').fill('3')
  await expect(section.getByTestId('est-profile-libre')).toBeChecked()
  await expect(section.getByTestId('est-j1-call-D')).toHaveValue('3')
  await expect(section.getByTestId('est-cmp-phi_D-true')).toHaveAttribute('data-value', '1/4')

  await section.getByTestId('est-profile-bluffeur').check()
  await expect(section.getByTestId('est-profile-bluffeur')).toBeChecked()
  await expect(section.getByTestId('est-j1-call-D')).not.toHaveValue('3')
  // Les curseurs vont de 0 a 12 par pas de 1.
  const slider = section.getByTestId('est-j1-bet-V')
  await expect(slider).toHaveAttribute('min', '0')
  await expect(slider).toHaveAttribute('max', '12')
  await expect(slider).toHaveAttribute('step', '1')
  // Le testid est sur la radio : le texte « rien a exploiter » est dans la pastille (son label parent), jamais en couleur seule.
  await expect(section.getByTestId('est-profile-nash').locator('..')).toContainText(fr['est.j1.nash.tag'])
})

test('les reglages du module 2 ne touchent pas le selecteur de la phase 1, et ne reprennent aucun de ses data-testid', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#estimation')
  const phase1 = page.locator('#calculateur')
  await expect(phase1.getByTestId('profile-nash')).toBeChecked()
  const readCursors = async (): Promise<string[]> => {
    const values: string[] = []
    for (const kind of ['bet', 'call']) {
      for (const card of ['V', 'D', 'R']) values.push(await phase1.getByTestId(`cursor-${kind}-${card}`).inputValue())
    }
    return values
  }
  const cursors = await readCursors()

  await section.getByTestId('est-profile-bluffeur').check()
  await section.getByTestId('est-j1-bet-V').fill('0')
  await expect(phase1.getByTestId('profile-nash')).toBeChecked()
  expect(await readCursors()).toEqual(cursors)

  await expect(
    section.locator('[data-testid^="profile-"], [data-testid^="cursor-"], [data-testid^="p2-"]'),
  ).toHaveCount(0)
})

// Sous-sections #est-historique (EST-02) et #est-etape-e (EST-05) : l'historique paginé et filtrable, la vraie carte sur
// demande, puis la découpe d'une main cachée aux paramètres de l'itération affichée par le lecteur EM. Les effectifs et les
// poids sont lus dans les data-* (l'historique est rejoué par la graine) : aucun nombre estimé n'est écrit en dur.

/** Entier au format de la langue de la page (français à l'ouverture), comme `formatCount`. */
const frCount = (n: number): string => new Intl.NumberFormat('fr').format(n)
/** Numéro d'origine d'une ligne de l'historique, lu dans son data-testid `est-hist-row-{n}`. */
const rowNumber = async (row: import('@playwright/test').Locator): Promise<number> =>
  Number(/est-hist-row-(\d+)$/.exec((await row.getAttribute('data-testid')) ?? '')?.[1])

test('l\'historique résume les donnes cachées ; le filtre « carte cachée » ne garde que des cartes cachées et annonce les donnes', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#est-historique')
  const summary = section.getByTestId('est-hist-summary')
  const hidden = Number(await summary.getAttribute('data-hidden'))
  const total = Number(await summary.getAttribute('data-total'))
  expect(hidden).toBeGreaterThan(25)
  expect(total).toBeGreaterThan(hidden)
  // Le résumé dit « {hidden} donnes sur {n} ont la carte de J1 cachée » : hors « J1 », les chiffres du texte sont ceux du moteur, dans l'ordre.
  expect((((await summary.innerText()).replace('J1', '').match(/\d/g)) ?? []).join('')).toBe(`${hidden}${total}`)

  const rows = section.locator('[data-testid^="est-hist-row-"]')
  await expect(rows).toHaveCount(25)
  expect(await rowNumber(rows.first())).toBe(1)

  await section.getByTestId('est-hist-filter-hidden').check()
  await expect(section.getByTestId('est-hist-filter-hidden')).toBeChecked()
  await expect(rows).toHaveCount(25)
  await expect(section.locator('[data-testid^="est-hist-row-"][data-hidden="false"]')).toHaveCount(0)
  // Chaque cellule de la carte de J1 porte le mot « cachée » : jamais la seule couleur.
  await expect(section.locator('[data-testid^="est-hist-c1-"]')).toHaveCount(25)
  await expect(section.locator(`[data-testid^="est-hist-c1-"]:not(:has-text("${fr['est.c1.hidden']}"))`)).toHaveCount(0)

  // Numéros d'origine croissants ; la pagination et la zone de statut annoncent les donnes affichées.
  const first = await rowNumber(rows.first())
  const last = await rowNumber(rows.last())
  expect(last).toBeGreaterThan(first)
  await expect(section.getByTestId('est-hist-page')).toHaveAttribute('data-page', '1')
  await expect(page.locator('#estimation').getByTestId('est-status')).toHaveText(
    fr['est.hist.range'].replace('{from}', frCount(first)).replace('{to}', frCount(last)),
  )
})

test('les pages : « précédent » à la page 1 reste sur la page 1 (aria-disabled, clic forcé) ; « suivant » enchaîne sans trou', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#est-historique')
  const rows = section.locator('[data-testid^="est-hist-row-"]')
  const pager = section.getByTestId('est-hist-page')
  const prev = section.getByTestId('est-hist-prev')
  const next = section.getByTestId('est-hist-next')

  await section.getByTestId('est-hist-filter-hidden').check()
  await expect(rows).toHaveCount(25)
  expect(Number(await pager.getAttribute('data-pages'))).toBeGreaterThanOrEqual(2)
  const last = await rowNumber(rows.last())

  await expect(prev).toHaveAttribute('aria-disabled', 'true')
  await expect(prev).not.toHaveAttribute('disabled', /.*/)
  await prev.click({ force: true })
  await expect(pager).toHaveAttribute('data-page', '1')
  await expect(page.locator('#estimation').getByTestId('est-status')).toHaveText(fr['ctl.at.start'])

  await next.click()
  await expect(pager).toHaveAttribute('data-page', '2')
  await expect(prev).not.toHaveAttribute('aria-disabled', /.*/)
  // La 26e donne filtrée ouvre la page 2 : son numéro d'origine suit celui de la 25e.
  expect(await rowNumber(rows.first())).toBeGreaterThan(last)
  await expect(section.locator('[data-testid^="est-hist-row-"][data-hidden="false"]')).toHaveCount(0)
})

test('l\'interrupteur « vraie carte » est désactivé par défaut ; activé, il montre la carte et garde la mention « cachée »', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#est-historique')
  const reveal = section.getByTestId('est-hist-reveal')
  await section.getByTestId('est-hist-filter-hidden').check()
  const cells = section.locator('[data-testid^="est-hist-c1-"]')
  await expect(cells).toHaveCount(25)
  await expect(reveal).not.toBeChecked()
  // Sans l'interrupteur, aucune vraie carte n'est dans la page.
  await expect(section.locator('[data-testid^="est-hist-c1-"]', { hasText: /Valet|Dame|Roi/ })).toHaveCount(0)

  await reveal.check()
  await expect(reveal).toBeChecked()
  await expect(section.locator('[data-testid^="est-hist-c1-"]', { hasText: /Valet|Dame|Roi/ })).toHaveCount(25)
  await expect(section.locator(`[data-testid^="est-hist-c1-"]:not(:has-text("${fr['est.c1.hidden']}"))`)).toHaveCount(0)
  await expect(section).not.toContainText('NaN')
})

test('le bouton « Étape E » d\'une ligne cachée choisit la donne : la ligne est marquée et le panneau montre la même donne', async ({
  page,
}) => {
  await page.goto('./')
  const section = page.locator('#est-historique')
  const panel = page.getByTestId('est-e-panel')
  await section.getByTestId('est-hist-filter-hidden').check()
  const rows = section.locator('[data-testid^="est-hist-row-"]')
  await expect(rows).toHaveCount(25)

  const row = rows.nth(3)
  const n = await rowNumber(row)
  const c2 = (await row.locator('td').first().innerText()).trim()
  await section.getByTestId(`est-hist-estep-${n}`).click()
  await expect(page).toHaveURL(/#est-etape-e$/)
  await expect(row).toContainText(fr['est.hist.selected'])
  await expect(row).toHaveAttribute('aria-current', 'true')
  await expect(panel).toHaveAttribute('data-n', String(n))
  await expect(panel.getByTestId('est-e-moves')).toContainText(c2)
  await expect(panel.getByTestId('est-e-which')).toContainText(`${frCount(n)}`)
})

test('l\'étape E découpe une main cachée : deux poids dont la somme est celle du total calculé, et les poids suivent le lecteur EM', async ({
  page,
}) => {
  await page.goto('./')
  const panel = page.getByTestId('est-e-panel')
  await expect(panel).toHaveAttribute('data-state', 'hidden')
  const weights = panel.locator('[data-testid^="est-e-weight-"]')
  await expect(weights).toHaveCount(2)
  const read = async (): Promise<number[]> => {
    const values: number[] = []
    for (let i = 0; i < 2; i++) values.push(Number(await weights.nth(i).getAttribute('data-value')))
    return values
  }
  const before = await read()
  const total = Number(await panel.getByTestId('est-e-total').getAttribute('data-value'))
  expect(before.reduce((a, b) => a + b, 0)).toBeCloseTo(total, 12)
  expect(total).toBeCloseTo(1, 9)
  await expect(panel).toHaveAttribute('data-k', '0')

  // Le lecteur EM avance de deux itérations : l'étape E est recalculée aux paramètres de l'itération affichée.
  await page.getByTestId('em-next').click()
  await page.getByTestId('em-next').click()
  await expect(panel).toHaveAttribute('data-k', '2')
  await expect(weights.first()).not.toHaveAttribute('data-value', String(before[0]))
  const after = await read()
  expect(after.reduce((a, b) => a + b, 0)).toBeCloseTo(Number(await panel.getByTestId('est-e-total').getAttribute('data-value')), 12)
  await expect(panel).toContainText(fr['est.e.iter'].replace('{k}', '2'))
})

test('sans donne cachée (J1 ne mise jamais, J2 non plus après un check) : « rien à découper », filtre vide, boutons aria-disabled', async ({
  page,
}) => {
  await page.goto('./')
  const estimation = page.locator('#estimation')
  for (const card of ['V', 'D', 'R']) {
    await estimation.getByTestId(`est-j1-bet-${card}`).fill('0')
    await estimation.getByTestId(`est-p2-bet-${card}`).fill('0')
  }
  const history = page.locator('#est-historique')
  await expect(history.getByTestId('est-hist-summary')).toHaveAttribute('data-hidden', '0')
  await expect(page.locator('#est-etape-e').getByText(fr['est.e.none.title'], { exact: true })).toBeVisible()
  await expect(page.locator('#est-etape-e').getByText(fr['est.e.none.body'], { exact: true })).toBeVisible()
  await expect(page.getByTestId('est-e-prev')).toHaveCount(0)

  await history.getByTestId('est-hist-filter-hidden').check()
  await expect(history.getByText(fr['est.hist.empty'], { exact: true })).toBeVisible()
  await expect(history.getByTestId('est-hist-prev')).toHaveAttribute('aria-disabled', 'true')
  await expect(history.getByTestId('est-hist-next')).toHaveAttribute('aria-disabled', 'true')
  await expect(history.getByTestId('est-hist-prev')).not.toHaveAttribute('disabled', /.*/)
  // Le focus reste sur le filtre choisi : rien n'est reconstruit sous les doigts.
  await expect(history.getByTestId('est-hist-filter-hidden')).toBeFocused()
  await expect(page.locator('#est-historique')).not.toContainText('NaN')
  await expect(page.locator('#est-etape-e')).not.toContainText('NaN')
})

test('aucun « NaN » dans l\'historique ni dans l\'étape E, à l\'ouverture et en anglais', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#est-historique')).not.toContainText('NaN')
  await expect(page.locator('#est-etape-e')).not.toContainText('NaN')
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('#est-hist-title')).toHaveText(en['est.hist.title'])
  await expect(page.locator('#est-e-title')).toHaveText(en['est.e.title'])
  await expect(page.locator('#est-historique')).not.toContainText('NaN')
  await expect(page.locator('#est-etape-e')).not.toContainText('NaN')
})
