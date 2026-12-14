import { expect, test, type Page } from '@playwright/test'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { slowCpu } from './slow-cpu'

// WEB-05 sur la page reelle : la graine et les reglages rejouent la session entiere, quel que soit l'ordre dans lequel
// l'apprenant les fixe et meme apres un rechargement de la page. Aucun nombre n'est ecrit en dur : les valeurs sont lues
// dans les attributs data-value et comparees d'une session a l'autre.

/** Valeurs que la session montre : historique, estimations, meilleure reponse (via l'esperance) et match. */
type Shown = {
  naive: string | null
  em: string | null
  exactEm: string | null
  meanEm: string | null
  firstRow: string
}

async function read(page: Page): Promise<Shown> {
  const est = page.locator('#estimation')
  const match = page.locator('#match')
  return {
    naive: await est.getByTestId('est-cmp-theta_V-naive').getAttribute('data-value'),
    em: await est.getByTestId('est-cmp-theta_V-em').getAttribute('data-value'),
    exactEm: await match.getByTestId('mt-exact-em').getAttribute('data-value'),
    meanEm: await match.getByTestId('mt-mean-em').getAttribute('data-value'),
    firstRow: ((await est.getByTestId('est-hist-row-1').textContent()) ?? '').replace(/\s+/g, ' ').trim(),
  }
}

/** Les quatre reglages de la session, dans l'ordre demande. */
async function configure(page: Page, order: 'A' | 'B'): Promise<void> {
  const est = page.locator('#estimation')
  const seed = async (): Promise<void> => {
    const field = est.getByTestId('est-seed')
    await field.fill('123')
    await field.press('Enter')
    await expect(field).toHaveValue('123')
  }
  const profile = async (): Promise<void> => {
    await est.getByTestId('est-profile-bluffeur').check()
  }
  const size = async (): Promise<void> => {
    await est.getByTestId('est-n-1000').check()
  }
  const matchSize = async (): Promise<void> => {
    await page.locator('#match').getByTestId('mt-size-300').check()
  }
  const steps = [seed, profile, size, matchSize]
  for (const step of order === 'A' ? steps : [...steps].reverse()) await step()
}

test("la meme graine et les memes reglages rejouent la session, dans l'autre ordre et apres un rechargement ; une autre graine la change", async ({
  page,
}) => {
  // Deux recalculs complets de la session, puis deux de plus : le delai par defaut est trop juste quand la suite tourne en parallele.
  test.setTimeout(120_000)
  await page.goto('./')
  await configure(page, 'A')
  const first = await read(page)
  expect(first.em).not.toBeNull()
  expect(first.exactEm).not.toBeNull()
  expect(first.meanEm).not.toBeNull()
  expect(first.firstRow).not.toBe('')

  // Rechargement : l'etat est en memoire, la page repart de l'ouverture ; les reglages refaits dans l'ordre inverse.
  await page.reload()
  await expect(page.locator('#estimation').getByTestId('est-seed')).not.toHaveValue('123')
  await configure(page, 'B')
  expect(await read(page)).toEqual(first)

  // Une autre graine change l'historique (texte de la premiere donne) ou une valeur estimee.
  const seed = page.locator('#estimation').getByTestId('est-seed')
  await seed.fill('124')
  await seed.press('Enter')
  await expect(seed).toHaveValue('124')
  await expect.poll(async () => JSON.stringify(await read(page))).not.toBe(JSON.stringify(first))
  const other = await read(page)
  expect(other.firstRow !== first.firstRow || other.em !== first.em || other.naive !== first.naive).toBe(true)

  // Revenir a 123 rejoue exactement la premiere session.
  await seed.fill('123')
  await seed.press('Enter')
  await expect.poll(async () => JSON.stringify(await read(page))).toBe(JSON.stringify(first))
})

// ---- Clavier seul, mouvement reduit et langue pendant la lecture (WEB-08, module 2) ----

/** data-testid de l'element qui a le focus, '' sans identifiant. Lu sans attendre : le focus peut etre sur le corps. */
async function focusedId(page: Page): Promise<string> {
  return page.locator('html').evaluate((el) => el.ownerDocument.activeElement?.getAttribute('data-testid') ?? '')
}

/** Appuie sur Tab jusqu'a ce que le focus arrive sur le data-testid voulu (texte exact ou motif). */
async function tabTo(page: Page, wanted: string | RegExp, max = 250): Promise<string> {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab')
    const id = await focusedId(page)
    if (typeof wanted === 'string' ? id === wanted : wanted.test(id)) return id
  }
  throw new Error(`Tab n'a pas atteint ${String(wanted)} en ${max} appuis`)
}

/**
 * Le focus est visible : l'element porte :focus-visible et un anneau (contour non nul), soit sur lui-meme, soit, pour une
 * pastille radio ou un interrupteur dont l'entree est transparente, sur son etiquette.
 */
async function expectFocusRing(page: Page, testid: string): Promise<void> {
  const target = page.getByTestId(testid)
  await expect(target).toBeFocused()
  const state = await target.evaluate((el) => {
    const view = el.ownerDocument.defaultView
    const ring = (node: typeof el): boolean => {
      const style = view?.getComputedStyle(node)
      return style !== undefined && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
    }
    const transparent = view?.getComputedStyle(el).opacity === '0'
    const holder = el.closest('label')
    return {
      focusVisible: el.matches(':focus-visible'),
      ring: (!transparent && ring(el)) || (holder !== null && holder.matches(':has(:focus-visible)') && ring(holder)),
    }
  })
  expect(state.focusVisible, `${testid} : :focus-visible`).toBe(true)
  expect(state.ring, `${testid} : anneau de focus`).toBe(true)
}

/** Tab jusqu'a l'element voulu, focus visible, puis renvoie son identifiant. */
async function tabToVisible(page: Page, wanted: string | RegExp): Promise<string> {
  const id = await tabTo(page, wanted)
  await expectFocusRing(page, id)
  return id
}

test('clavier seul : du lien de navigation a la liste des donnes, focus visible et effet a chaque etape', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('./')
  const est = page.locator('#estimation')
  const match = page.locator('#match')
  const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
  await nav.getByRole('link', { name: fr['nav.estimation'], exact: true }).focus()

  // Reglages : la pastille du profil actif (trop prudent) s'atteint par Tab, les fleches changent de profil.
  await tabToVisible(page, 'est-profile-trop_prudent')
  await page.keyboard.press('ArrowRight')
  await expect(est.getByTestId('est-profile-collant')).toBeChecked()
  await expectFocusRing(page, 'est-profile-collant')
  await page.keyboard.press('ArrowLeft')
  await expect(est.getByTestId('est-profile-trop_prudent')).toBeChecked()

  // Graine : saisie au clavier, Entree la valide et l'annonce.
  await tabToVisible(page, 'est-seed')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('321')
  await page.keyboard.press('Enter')
  await expect(est.getByTestId('est-seed')).toHaveValue('321')
  await expect(est.getByTestId('est-status')).toHaveText(fr['est.seed.changed'].replace('{seed}', '321'))

  // Historique : Entree sur « Etape E » d'une donne cachee la choisit pour le panneau de l'etape E.
  const estepId = await tabToVisible(page, /^est-hist-estep-\d+$/)
  const n = estepId.replace('est-hist-estep-', '')
  await page.keyboard.press('Enter')
  await expect(est.getByTestId('est-e-panel')).toHaveAttribute('data-n', n)

  // Courbe EM : Suivant (Entree) avance le lecteur d'une iteration, en pause.
  await tabToVisible(page, 'em-next')
  await page.keyboard.press('Enter')
  await expect(est.getByTestId('em-controls')).toHaveAttribute('data-step', '1')
  await expect(est.getByTestId('em-controls')).toHaveAttribute('data-playing', 'false')

  // Etape E : Suivant (Entree) passe a la donne cachee suivante.
  await tabToVisible(page, 'est-e-next')
  await page.keyboard.press('Enter')
  await expect(est.getByTestId('est-e-panel')).not.toHaveAttribute('data-n', n)

  // Repetitions : Entree lance le calcul, le focus passe a Arreter, Entree l'arrete.
  await slowCpu(page)
  await tabToVisible(page, 'est-rep-run')
  await page.keyboard.press('Enter')
  await expect(est.getByTestId('est-rep-progress')).toBeVisible()
  await expect(est.getByTestId('est-rep-cancel')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(est.getByTestId('est-rep-cancelled')).toBeVisible()

  // Match : les fleches changent la taille du match.
  await tabToVisible(page, 'mt-size-1000')
  await page.keyboard.press('ArrowLeft')
  await expect(match.getByTestId('mt-size-300')).toBeChecked()
  await expectFocusRing(page, 'mt-size-300')

  // Curseur de donne : les fleches le deplacent.
  const scrub = match.getByTestId('mt-curve-scrub')
  await tabToVisible(page, 'mt-curve-scrub')
  const at = Number(await scrub.inputValue())
  await page.keyboard.press('ArrowLeft')
  await expect(scrub).toHaveValue(String(at - 1))

  // Liste des donnes : Entree ouvre le detail, Echap le ferme et rend le focus au bouton.
  await tabToVisible(page, 'mt-deals-open-1')
  await page.keyboard.press('Enter')
  await expect(match.getByTestId('mt-deal-detail')).toBeVisible()
  await expect(match.getByTestId('mt-deals-open-1')).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(match.getByTestId('mt-deal-detail')).toHaveCount(0)
  await expect(match.getByTestId('mt-deals-open-1')).toBeFocused()
  await expectFocusRing(page, 'mt-deals-open-1')
})

/** Nombre d'animations (CSS ou transitions) en cours ou en pause dans les deux sections du module 2. */
async function runningAnimations(page: Page): Promise<number> {
  return page.locator('#estimation, #match').evaluateAll((roots) =>
    roots.reduce(
      (total, el) => total + (el as unknown as { getAnimations(o: { subtree: boolean }): unknown[] }).getAnimations({ subtree: true }).length,
      0,
    ),
  )
}

test.describe('mouvement reduit dans le module 2', () => {
  test.use({ reducedMotion: 'reduce' })

  // Les composants du module 2 n'ecrivent ni animation CSS ni transition : la mesure garde donc sa valeur de garde contre
  // une animation ajoutee plus tard, et `data-motion` prouve que le mode reduit est bien reconnu par le lecteur.
  test('en lecture de la courbe EM, aucune animation ne tourne dans #estimation ni dans #match', async ({ page }) => {
    await page.goto('./')
    const controls = page.getByTestId('em-controls')
    await expect(controls).toHaveAttribute('data-motion', 'reduced')
    await page.getByTestId('em-speed-fast').check()
    await page.getByTestId('em-play').click()
    await expect(controls).toHaveAttribute('data-playing', 'true')
    // Mesure a plusieurs instants de la lecture : les etapes avancent, aucune animation ne tourne.
    const seen = new Set<string>()
    for (let i = 0; i < 6; i += 1) {
      seen.add((await controls.getAttribute('data-step')) ?? '')
      expect(await runningAnimations(page), `animations a la mesure ${i}`).toBe(0)
      await page.waitForTimeout(400)
    }
    expect(seen.size, 'la lecture a bien avance pendant la mesure').toBeGreaterThan(1)
    await page.getByTestId('em-play').click()
    await expect(controls).toHaveAttribute('data-playing', 'false')
    // Le reste du module, au repos : le match, la courbe de gain et le detail d'une donne.
    await page.getByTestId('mt-curve-scrub').scrollIntoViewIfNeeded()
    await page.getByTestId('mt-deals-open-1').click()
    await expect(page.getByTestId('mt-deal-detail')).toBeVisible()
    expect(await runningAnimations(page)).toBe(0)
    await expect(page.locator('#estimation')).not.toContainText('NaN')
    await expect(page.locator('#match')).not.toContainText('NaN')
  })
})

test('changer de langue pendant la lecture de la courbe EM ne l\'arrete pas', async ({ page }) => {
  await page.goto('./')
  const controls = page.getByTestId('em-controls')
  const play = page.getByTestId('em-play')
  await page.getByTestId('em-speed-fast').check()
  await play.click()
  await expect(controls).toHaveAttribute('data-playing', 'true')
  await expect(play).toContainText(fr['ctl.pause'])
  const before = Number(await controls.getAttribute('data-step'))

  await page.getByTestId('lang-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  // La lecture continue : toujours en cours, l'etape avance encore, et le bouton offre la pause dans la nouvelle langue.
  await expect(controls).toHaveAttribute('data-playing', 'true')
  await expect(play).toContainText(en['ctl.pause'])
  await expect.poll(async () => Number(await controls.getAttribute('data-step')), { timeout: 10_000 }).toBeGreaterThan(before)
  await expect(controls).toHaveAttribute('data-playing', 'true')

  // La pause reste disponible : elle arrete la lecture.
  await play.click()
  await expect(controls).toHaveAttribute('data-playing', 'false')
})
