import { expect, test, type Page } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// Module 3, section #apprentissage, etape 1 : observer sans jouer. Les textes viennent des dictionnaires ; aucun nombre du jeu
// n'est ecrit en dur : la position se lit dans data-step du lecteur, les valeurs dans les attributs data-*.

const MAX = 500
const PARAMS = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'] as const

const position = (d: typeof fr, k: number): string => d['live.obs.pos'].replace('{k}', String(k)).replace('{n}', String(MAX))

test('la navigation globale mene a #apprentissage, apres #match', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  const link = nav.getByRole('link', { name: fr['nav.live'], exact: true })
  await expect(link).toHaveAttribute('href', '#apprentissage')
  await link.click()
  await expect(page).toHaveURL(/#apprentissage$/)
  await expect(page.locator('#apprentissage')).toBeVisible()
  await expect(page.locator('#live-title')).toHaveText(fr['live.title'])
  const order = await page.locator('main').evaluate((main) => {
    const ids = ['match', 'apprentissage']
    return ids.map((id) => {
      const el = main.querySelector(`#${id}`)
      return el === null ? -1 : Array.prototype.indexOf.call(main.querySelectorAll('*'), el)
    })
  })
  expect(order.every((i) => i >= 0)).toBe(true)
  expect(order[0]).toBeLessThan(order[1]!)
})

test('a l\'ouverture : main 0, aucune lecture automatique, le prior seul est marque exact', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await expect(section.getByTestId('lv-obs-empty')).toBeVisible()
  await expect(section.getByText(fr['live.obs.pos.zero'])).toBeVisible()
  await expect(section.getByTestId('lv-obs-hand')).toHaveCount(0)
  // Une seconde plus tard, rien n'a bouge : pas de lecture automatique.
  await page.waitForTimeout(1000)
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', '0')
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-playing', 'false')
  await expect(section.getByTestId('lv-scrub')).toHaveAttribute('max', String(MAX))
  for (const id of PARAMS) {
    const mean = section.getByTestId(`lv-post-${id}-mean`)
    await expect(mean).toHaveAttribute('data-method', 'exact')
    await expect(mean).toHaveAttribute('data-source', 'posterior')
    await expect(section.getByTestId(`lv-learn-${id}`)).toHaveAttribute('data-state', id.startsWith('theta') ? 'always' : 'pending')
  }
})

test('suivant passe a la main 1 : la main s\'affiche et le posterior reste marque exact', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-next').click()
  await expect(section.getByText(position(fr, 1))).toBeVisible()
  await expect(section.getByTestId('lv-obs-empty')).toHaveCount(0)
  await expect(section.getByTestId('lv-obs-hand')).toBeVisible()
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', '1')
  await expect(section.getByTestId('lv-post-theta_V-mean')).toHaveAttribute('data-method', 'exact')
  // La table nomme la main affichee.
  await expect(section.getByTestId('lv-post-table').locator('caption')).toHaveText(fr['live.table.caption'].replace('{k}', '1'))
})

test('tout flottant de la section porte une marque (posterior ou vraie valeur) et aucun nombre n\'est « NaN »', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-next').click()
  await expect(section.getByTestId('lv-obs-hand')).toBeVisible()
  const unmarked = await section.evaluate((root) =>
    [...root.querySelectorAll('[data-kind="float"]')].filter((el) => el.closest('[data-source]') === null).map((el) => el.outerHTML),
  )
  expect(unmarked).toEqual([])
  const floats = await section.locator('[data-kind="float"]').count()
  expect(floats).toBeGreaterThan(0)
  expect(await section.innerText()).not.toContain('NaN')
})

test('l\'apparence du badge de methode : exact a une bordure pleine, dans la page reelle', async ({ page }) => {
  await page.goto('./')
  const badge = page.locator('#apprentissage').getByTestId('lv-method-badge').first()
  await expect(badge).toHaveAttribute('data-method', 'exact')
  await expect(badge).toHaveCSS('border-top-style', 'solid')
})

test('une main cachee n\'a que l\'icone et le texte : aucun attribut data-card ni nom de carte de J1', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const next = section.getByTestId('lv-next')
  const hand = section.getByTestId('lv-obs-hand')
  const cards = ['V', 'D', 'R'] as const
  let seenHidden = 0
  for (let k = 1; k <= 30 && seenHidden < 2; k++) {
    await next.click()
    await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', String(k))
    await expect(hand).toBeVisible()
    const hidden = await hand.getByText(fr['live.hand.c1.hidden']).count()
    if (hidden === 0) continue
    seenHidden += 1
    const html = await hand.evaluate((el) => el.outerHTML)
    expect(html).not.toContain('data-card')
    // Les noms des cartes : seule la carte de J2 peut apparaitre, jamais plus d'une des trois.
    const names = cards.filter((c) => html.includes(fr[`card.${c}.name`]))
    expect(names.length).toBeLessThanOrEqual(1)
    // Aucun attribut (hors data-testid) ne porte de carte : ni donnee, ni etiquette, ni classe.
    const attributes = await hand.evaluate((el) =>
      [el, ...el.querySelectorAll('*')].flatMap((node) =>
        [...node.attributes].filter((a) => a.name !== 'data-testid').map((a) => `${a.name}=${a.value}`),
      ),
    )
    expect(attributes.filter((a) => /card|carte|aria-label|data-/i.test(a))).toEqual([])
  }
  expect(seenHidden).toBeGreaterThan(0)
})

test('l\'anglais montre les memes lignes et la position de la main', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-next').click()
  await expect(section.getByTestId('lv-obs-hand')).toBeVisible()
  await page.getByTestId('lang-toggle').click()
  await expect(section.getByText(position(en, 1))).toBeVisible()
  await expect(section.getByTestId('lv-post-theta_V-mean')).toHaveAttribute('data-method', 'exact')
})

// ---- Sauts, arret du calcul, bornes, langue et confidentialite (plan 04-08, tache 3) ----

type Section = ReturnType<Page['locator']>

/** Position affichee par le lecteur (data-step) et moyennes a posteriori des six parametres (data-value). */
async function readState(section: Section): Promise<{ step: number; means: (string | null)[] }> {
  const step = Number(await section.getByTestId('lv-controls').getAttribute('data-step'))
  const means: (string | null)[] = []
  for (const id of PARAMS) means.push(await section.getByTestId(`lv-post-${id}-mean`).getAttribute('data-value'))
  return { step, means }
}

/** Attend que le lecteur soit a la position `k` (le calcul peut prendre du temps). */
async function atPosition(section: Section, k: number, timeout = 60_000): Promise<void> {
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', String(k), { timeout })
}

test('un saut de 100 mene a la main 100 et donne les memes nombres que 100 pas, a graine egale', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-jump-100').click()
  await atPosition(section, 100)
  await expect(section.getByText(position(fr, 100))).toBeVisible()
  const jumped = await readState(section)
  expect(jumped.step).toBe(100)

  const other = await page.context().newPage()
  await other.goto('./')
  const stepwise = other.locator('#apprentissage')
  for (let k = 1; k <= 100; k++) {
    await stepwise.getByTestId('lv-next').click()
    await atPosition(stepwise, k)
  }
  const walked = await readState(stepwise)
  expect(walked).toEqual(jumped)
  await other.close()
})

test('un saut de 10 avance de dix mains ; le curseur va a une main choisie', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-jump-10').click()
  await atPosition(section, 10)
  await section.getByTestId('lv-jump-10').click()
  await atPosition(section, 20)
  await section.getByTestId('lv-scrub').fill('7')
  await atPosition(section, 7)
  await expect(section.getByText(position(fr, 7))).toBeVisible()
  // Les boutons de saut ont un nom accessible qui dit de combien de mains.
  await expect(section.getByRole('button', { name: fr['live.obs.jump.aria'].replace('{n}', '10') })).toBeVisible()
  await expect(section.getByRole('button', { name: fr['live.obs.jump.aria'].replace('{n}', '100') })).toBeVisible()
})

test('arreter un saut de 100 sous processeur ralenti : la position reste a une main calculee, avec live.obs.stopped', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const jump = section.getByTestId('lv-jump-100')
  // Trois sauts a vitesse normale : main 300.
  for (const k of [100, 200, 300]) {
    await jump.click()
    await atPosition(section, k, 100_000)
  }
  await slowCpu(page, 20)
  await jump.click()
  const progress = section.getByTestId('lv-progress')
  await expect(progress).toBeVisible({ timeout: 30_000 })
  await expect(section.locator('#live-observation')).toHaveAttribute('aria-busy', 'true')
  expect(Number(await progress.getAttribute('max'))).toBeGreaterThan(0)
  // L'attente n'est pas un gel : la page repond et le bouton d'arret est la.
  // noWaitAfter : sous 20x, le fil principal sature retarde l'attente de navigation qui suit le clic (mobile).
  await section.getByTestId('lv-cancel').click({ timeout: 120_000, noWaitAfter: true })
  await expect(section.getByTestId('lv-cancel')).toHaveCount(0, { timeout: 60_000 })
  const step = Number(await section.getByTestId('lv-controls').getAttribute('data-step'))
  expect(step).toBeGreaterThanOrEqual(300)
  expect(step).toBeLessThanOrEqual(399)
  await expect(section.getByTestId('lv-stopped')).toHaveText(fr['live.obs.stopped'].replace('{k}', String(step)))
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.obs.stopped'].replace('{k}', String(step)))
  await expect(section.locator('#live-observation')).toHaveAttribute('aria-busy', 'false')
  // La position affichee est celle d'un posterior calcule : une moyenne y est lue, avec sa methode.
  await expect(section.getByTestId('lv-post-theta_V-mean')).toHaveAttribute('data-method', /exact|gibbs/)
  // Le focus est revenu a un controle (pas perdu sur le corps de la page).
  await expect(page.locator(':focus')).not.toHaveJSProperty('tagName', 'BODY')
  await expect(section.locator(':focus')).toHaveCount(1)
})

test('a la main 500 : suivant et +10 sont aria-disabled, avec l\'annonce de fin ; le badge de methode est celui de la page reelle', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-scrub').fill(String(MAX))
  await atPosition(section, MAX, 200_000)
  await expect(section.getByText(position(fr, MAX))).toBeVisible()
  await expect(section.getByTestId('lv-next')).toHaveAttribute('aria-disabled', 'true')
  await expect(section.getByTestId('lv-jump-10')).toHaveAttribute('aria-disabled', 'true')
  await expect(section.getByTestId('lv-jump-100')).toHaveAttribute('aria-disabled', 'true')
  await section.getByTestId('lv-jump-10').click({ force: true })
  await expect(section.getByTestId('lv-status')).toHaveText(fr['live.obs.end'].replace('{max}', String(MAX)))
  await expect(section.getByTestId('lv-controls')).toHaveAttribute('data-step', String(MAX))
  // Pas de main 501 : le curseur s'arrete a 500.
  await expect(section.getByTestId('lv-scrub')).toHaveAttribute('max', String(MAX))
  // Le badge de methode du posterior de la main 500 a la forme de sa methode (bordure pleine ou tiretee).
  const method = await section.getByTestId('lv-post-theta_V-mean').getAttribute('data-method')
  const badge = section.getByTestId('lv-method-badge').first()
  await expect(badge).toHaveAttribute('data-method', method!)
  await expect(badge).toHaveCSS('border-top-style', method === 'gibbs' ? 'dashed' : 'solid')
  if (method === 'gibbs') {
    // Le diagnostic n'existe qu'en etat approche, et chaque nombre est marque.
    await expect(section.getByTestId('lv-post-theta_V-diag')).toHaveAttribute('data-method', 'gibbs')
  }
})

test('basculer la langue a la main 37 ne change ni la position ni aucune valeur', async ({ page }) => {
  await page.goto('./')
  const section = page.locator('#apprentissage')
  await section.getByTestId('lv-scrub').fill('37')
  await atPosition(section, 37)
  const before = await readState(section)
  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(section.getByText(position(en, 37))).toBeVisible()
  expect(await readState(section)).toEqual(before)
  await page.getByTestId('lang-toggle').click()
  await expect(section.getByText(position(fr, 37))).toBeVisible()
  expect(await readState(section)).toEqual(before)
})

test('les 60 premieres mains : aucune main cachee ne porte d\'attribut de carte ni la carte de J1', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('./')
  const section = page.locator('#apprentissage')
  const cards = ['V', 'D', 'R'] as const
  let hiddenSeen = 0
  let shownSeen = 0
  for (let k = 1; k <= 60; k++) {
    await section.getByTestId('lv-next').click()
    await atPosition(section, k)
    const hand = section.getByTestId('lv-obs-hand')
    const html = await hand.evaluate((el) => el.outerHTML)
    expect(html).not.toContain('data-card')
    const names = cards.filter((c) => html.includes(fr[`card.${c}.name`]))
    const isHidden = await hand.getByText(fr['live.hand.c1.hidden']).count()
    if (isHidden > 0) {
      hiddenSeen += 1
      // Seule la carte de J2 est nommee ; le texte « carte montree » n'y est pas.
      expect(names.length).toBeLessThanOrEqual(1)
      expect(html).not.toContain(fr['live.hand.c1.shown'].split('{card}')[0]!)
    } else {
      shownSeen += 1
      expect(names.length).toBe(2)
    }
  }
  expect(hiddenSeen).toBeGreaterThan(0)
  expect(shownSeen).toBeGreaterThan(0)
})
