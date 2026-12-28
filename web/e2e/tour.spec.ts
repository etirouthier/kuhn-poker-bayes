import { expect, test, type Locator, type Page } from '@playwright/test'
import { TOUR_STEPS, targetId } from '../src/core/tour/steps'
import { fr } from '../src/i18n/fr'

// Visites guidees (plan 05-13, WEB-09, D-15, D-17, D-18) sur navigateur reel. Chaque test part d'un contexte neuf (aucun stockage) : la visite
// de chaque module s'ouvre a la premiere venue, reste repliee apres un rechargement, se replie avec Echap et rend le focus a la bascule ;
// une seule cible est mise en evidence a la fois ; sur une partie verrouillee, la visite du module 3 ne touche a rien. Les textes viennent
// du dictionnaire ; le nombre d'etapes vient de la definition des visites.

const targets = (page: Page): Locator => page.locator('[data-tour-target="true"]')

/** Valeur des cles de visite du navigateur (`kuhn.tour.*`), lues dans l'etat de stockage du contexte (pas de DOM dans ce projet). */
async function tourKeys(page: Page): Promise<Record<string, string>> {
  const state = await page.context().storageState()
  const out: Record<string, string> = {}
  for (const origin of state.origins) for (const item of origin.localStorage) out[item.name] = item.value
  return out
}

test('[e2e-tour-persist] la visite du module 1 s\'ouvre a la premiere venue, une seule cle par module de valeur « 1 », repliee apres rechargement', async ({
  page,
}) => {
  await page.goto('./')
  const tour = page.getByTestId('tour-m1')
  await expect(tour).toHaveAttribute('data-open', 'true')
  await expect(page.getByTestId('tour-toggle-m1')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('tour-text-m1')).toBeVisible()
  await expect(page.getByTestId('tour-step-m1')).toHaveText(fr['tour.step'].replace('{k}', '1').replace('{n}', String(TOUR_STEPS.m1.length)))

  // La visite ouverte est notee comme vue : une cle par module, la chaine "1", rien d'autre.
  await expect.poll(async () => (await tourKeys(page))['kuhn.tour.m1.v1']).toBe('1')
  const keys = await tourKeys(page)
  expect(Object.keys(keys).filter((k) => k.startsWith('kuhn.tour.')).sort()).toEqual(['kuhn.tour.m1.v1', 'kuhn.tour.m2.v1', 'kuhn.tour.m3.v1'])
  for (const [name, value] of Object.entries(keys)) if (name.startsWith('kuhn.tour.')) expect(value, name).toBe('1')

  // Rechargement : le navigateur garde la cle, la visite reste repliee, sans clignotement ouvert puis replie.
  await page.reload()
  await expect(page.getByTestId('tour-m1')).toHaveAttribute('data-open', 'false')
  await expect(page.getByTestId('tour-toggle-m1')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('tour-toggle-m1')).toHaveText(fr['tour.toggle.show'])
  await expect(page.getByTestId('tour-text-m1')).toHaveCount(0)
  await expect(targets(page)).toHaveCount(0)

  // Une visite se rouvre a la demande, sans effacer la cle.
  await page.getByTestId('tour-toggle-m1').click()
  await expect(page.getByTestId('tour-m1')).toHaveAttribute('data-open', 'true')
  expect((await tourKeys(page))['kuhn.tour.m1.v1']).toBe('1')
})

test('[e2e-tour-keyboard] Echap replie la visite et rend le focus a la bascule ; « Terminer la visite » aussi', async ({ page }) => {
  await page.goto('./')
  const tour = page.getByTestId('tour-m1')
  await expect(tour).toHaveAttribute('data-open', 'true')

  // Echap depuis l'encart : replie, focus sur la bascule. Aucune autre touche n'est capturee (Tab ne replie rien).
  await page.getByTestId('tour-next-m1').focus()
  await page.keyboard.press('Tab')
  await expect(tour).toHaveAttribute('data-open', 'true')
  await page.getByTestId('tour-next-m1').focus()
  await page.keyboard.press('Escape')
  await expect(tour).toHaveAttribute('data-open', 'false')
  await expect(page.getByTestId('tour-toggle-m1')).toBeFocused()

  // Rouvrir, aller a la derniere etape : le bouton primaire devient « Terminer la visite », le focus reste sur lui a chaque etape.
  await page.getByTestId('tour-toggle-m1').click()
  await expect(tour).toHaveAttribute('data-open', 'true')
  const next = page.getByTestId('tour-next-m1')
  for (let step = 1; step < TOUR_STEPS.m1.length; step++) {
    await expect(next).toHaveText(fr['tour.next'])
    await next.click()
    await expect(page.getByTestId('tour-step-m1')).toHaveText(
      fr['tour.step'].replace('{k}', String(step + 1)).replace('{n}', String(TOUR_STEPS.m1.length)),
    )
    await expect(next).toBeFocused()
  }
  await expect(next).toHaveText(fr['tour.finish'])
  await next.click()
  await expect(tour).toHaveAttribute('data-open', 'false')
  await expect(page.getByTestId('tour-toggle-m1')).toBeFocused()
  await expect(page.getByTestId('tour-status-m1')).toHaveText(fr['tour.done'])
  // La visite terminee revient a sa premiere etape : la rouvrir repart du debut.
  await page.getByTestId('tour-toggle-m1').click()
  await expect(page.getByTestId('tour-step-m1')).toHaveText(fr['tour.step'].replace('{k}', '1').replace('{n}', String(TOUR_STEPS.m1.length)))
})

test('[e2e-tour-target] une seule cible est mise en evidence a la fois, sur un element reel de la page', async ({ page }) => {
  await page.goto('./')
  // Deux visites ouvertes en meme temps (les trois a la premiere venue) : la page ne porte jamais deux cibles.
  await expect(page.getByTestId('tour-m1')).toHaveAttribute('data-open', 'true')
  await expect(page.getByTestId('tour-m2')).toHaveAttribute('data-open', 'true')
  await expect(page.getByTestId('tour-m3')).toHaveAttribute('data-open', 'true')
  await expect(targets(page)).toHaveCount(1)

  // Replier les trois visites : plus aucune cible. Puis parcourir la visite du module 1 seule, etape par etape.
  for (const m of ['m3', 'm2', 'm1']) {
    await page.getByTestId(`tour-toggle-${m}`).click()
    await expect(page.getByTestId(`tour-${m}`)).toHaveAttribute('data-open', 'false')
  }
  await expect(targets(page)).toHaveCount(0)
  await page.getByTestId('tour-toggle-m1').click()
  for (let step = 0; step < TOUR_STEPS.m1.length; step++) {
    // La cible de l'etape est l'element que son lien « Aller a » designe ; quand il est rendu, il porte la marque, seul. Le lien n'est
    // rendu que si sa cible l'est (IN-B01) : sans cible, ni lien mort ni marque.
    const id = targetId(TOUR_STEPS.m1[step]!.target)
    const present = await page.locator(`[id="${id}"]`).count()
    await expect(page.getByTestId('tour-goto-m1')).toHaveCount(present > 0 ? 1 : 0)
    await expect(targets(page)).toHaveCount(present > 0 ? 1 : 0)
    if (present > 0) {
      await expect(page.getByTestId('tour-goto-m1')).toHaveAttribute('href', `#${id}`)
      await expect(page.locator(`[id="${id}"]`)).toHaveAttribute('data-tour-target', 'true')
    }
    if (step < TOUR_STEPS.m1.length - 1) await page.getByTestId('tour-next-m1').click()
  }
  // Echap replie la visite : la cible disparait avec elle.
  await page.getByTestId('tour-next-m1').focus()
  await page.keyboard.press('Escape')
  await expect(targets(page)).toHaveCount(0)
})

test('[e2e-tour-locked] sur une partie verrouillee, la visite du module 3 le dit et ne touche ni aux mains jouees ni au gain cumule', async ({
  page,
}) => {
  test.setTimeout(300_000)
  await page.goto('./')
  const apprentissage = page.locator('#apprentissage')
  const play = page.locator('#jouer-j2')
  const tour = page.getByTestId('tour-m3')
  await expect(tour).toHaveAttribute('data-open', 'true')
  await expect(page.getByTestId('tour-locked-top-m3')).toHaveCount(0)

  // Deux mains jouees : la partie est verrouillee, la visite le dit en tete.
  const buttons = play.locator('[data-testid^="lv-a2-"]')
  for (let hand = 1; hand <= 2; hand++) {
    await expect(buttons).toHaveCount(2, { timeout: 60_000 })
    for (const button of await buttons.all()) await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
    await buttons.first().click()
    await expect(play.getByTestId('lv-hand-result')).toBeVisible()
    if (hand < 2) await play.getByTestId('lv-next-hand').click()
  }
  await expect(page.getByTestId('tour-locked-top-m3')).toHaveText(fr['tour.locked'])

  const snapshot = async (): Promise<{ hands: string | null; you: string | null; position: string | null; result: string | null }> => ({
    hands: await play.getByTestId('lv-gain-at').getAttribute('data-hand'),
    you: await play.getByTestId('lv-gain-cum-you').getAttribute('data-value'),
    position: await apprentissage.getByTestId('lv-controls').getAttribute('data-step'),
    result: await play.getByTestId('lv-hand-result').getAttribute('data-j2'),
  })
  const before = await snapshot()
  expect(before.hands).toBe('2')
  expect(before.you).toMatch(/^-?\d+$/)

  // Les cinq etapes : la question qui demande de deplacer le lecteur est remplacee par son texte de verrou, rien n'est regle.
  const next = page.getByTestId('tour-next-m3')
  for (let step = 0; step < TOUR_STEPS.m3.length; step++) {
    await expect(page.getByTestId('tour-locked-top-m3')).toHaveText(fr['tour.locked'])
    if (TOUR_STEPS.m3[step]!.question) await expect(page.getByTestId('tour-locked-m3')).toHaveText(fr['tour.guess.locked'])
    await expect(page.getByTestId('tour-prep-notice-m3')).toHaveCount(0)
    if (step < TOUR_STEPS.m3.length - 1) await next.click()
  }
  await expect(next).toHaveText(fr['tour.finish'])
  await next.click()
  await expect(tour).toHaveAttribute('data-open', 'false')
  await expect(page.getByTestId('tour-toggle-m3')).toBeFocused()

  // Mains jouees, gain cumule, position du lecteur et resultat de la derniere main : identiques.
  expect(await snapshot()).toEqual(before)
  await expect(page.getByTestId('tour-restore-m3')).toHaveCount(0)
})
