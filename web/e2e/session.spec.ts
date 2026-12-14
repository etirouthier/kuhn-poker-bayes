import { expect, test, type Page } from '@playwright/test'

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
