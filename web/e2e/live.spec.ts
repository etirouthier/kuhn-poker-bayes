import { expect, test } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'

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
