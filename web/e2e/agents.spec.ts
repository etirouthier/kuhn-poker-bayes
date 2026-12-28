import { expect, test, type Locator } from '@playwright/test'
import { AGENT_IDS, AVG_J1_COUNT } from '../src/core/agents/constants'
import { fr } from '../src/i18n/fr'
import { formatCount } from '../src/ui/format'
import { slowCpu } from './slow-cpu'

// Section #agents (plan 05-13, LIVE-07, LIVE-08, LIVE-09, T-05-32) sur navigateur reel. Avant « Reveler J1 », la section montre les regles, les
// reglages et la moyenne, jamais un nombre d'agent (aucun [data-source="oracle"], aucune table de valeurs, aucun curseur de main) ; apres, les
// cinq cartes, la table, votre regret et les deux courbes. La moyenne met le focus sur « Arreter » au lancement et le rend a « Calculer » a
// la fin. Les textes viennent du dictionnaire ; aucun nombre du jeu n'est ecrit en dur. Les selecteurs sont limites a #agents : plusieurs
// textes sont partages avec les autres sections (revelation, boutons d'arret).

/** Mains d'etape 2 jouees avant les agents (la moyenne en reprend autant, J1 par J1). */
const HANDS = 3

const actionButtons = (section: Locator): Locator => section.locator('[data-testid^="lv-a2-"]')

/** Attend que les valeurs de la main soient calculees : les deux boutons d'action deviennent actifs. */
async function valuesReady(section: Locator): Promise<void> {
  await expect(actionButtons(section)).toHaveCount(2, { timeout: 60_000 })
  for (const button of await actionButtons(section).all()) {
    await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 })
  }
}

/** Joue `n` mains avec la premiere action de chacune ; la derniere reste terminee. */
async function playHands(section: Locator, n: number): Promise<void> {
  for (let hand = 1; hand <= n; hand++) {
    await valuesReady(section)
    await actionButtons(section).first().click()
    await expect(section.getByTestId('lv-hand-result')).toBeVisible()
    if (hand < n) await section.getByTestId('lv-next-hand').click()
  }
}

test('avant la revelation : regles, reglages et moyenne, aucun nombre d\'agent ; la moyenne prend et rend le focus ; apres, les cinq cartes, la table et les deux courbes', async ({
  page,
}) => {
  test.setTimeout(540_000)
  await page.goto('./')
  const apprentissage = page.locator('#apprentissage')
  const play = page.locator('#jouer-j2')
  const agents = page.locator('#agents')

  // Etape 1 : le lecteur est regle a la main 10 (le posterior de depart des agents), puis trois mains d'etape 2.
  await apprentissage.getByTestId('lv-jump-10').click()
  await expect(apprentissage.getByTestId('lv-controls')).toHaveAttribute('data-step', '10', { timeout: 120_000 })
  await expect(apprentissage.getByTestId('lv-busy')).toHaveCount(0, { timeout: 120_000 })
  await playHands(play, HANDS)

  await test.step('[e2e-agents-hidden] avant la revelation : ni oracle, ni table de valeurs, ni curseur de main', async () => {
    await expect(agents.getByTestId('ag-hidden')).toContainText(fr['agents.hidden.title'])
    // Les agents ont rattrape les trois mains : le texte le dit, par un nombre de mains (jamais une donnee d'agent).
    await expect(agents.getByTestId('ag-hidden')).toContainText(
      fr['agents.hidden.body'].replace('{n}', formatCount(HANDS, 'fr')),
      { timeout: 240_000 },
    )
    await expect(agents.locator('[data-source="oracle"]')).toHaveCount(0)
    await expect(agents.locator('[data-testid^="ag-vals-"]')).toHaveCount(0)
    await expect(agents.getByTestId('ag-scrub-why')).toHaveCount(0)
    // Les cinq regles et leurs reglages restent la, dans l'ordre fixe.
    const cards = await agents.locator('article[data-agent]').evaluateAll((els) => els.map((el) => el.getAttribute('data-agent')))
    expect(cards).toEqual([...AGENT_IDS])
  })

  await test.step('[e2e-agents-focus] la moyenne : focus sur « Arreter » au lancement, rendu a « Calculer » a la fin', async () => {
    const run = agents.getByTestId('ag-avg-run')
    await expect(run).not.toHaveAttribute('aria-disabled', 'true')
    // Le processeur ralenti laisse le temps d'observer le calcul en cours (le resultat ne change pas, seule la duree s'allonge).
    await slowCpu(page)
    await run.click({ noWaitAfter: true })
    const cancel = agents.getByTestId('ag-avg-cancel')
    await expect(cancel).toBeFocused({ timeout: 60_000 })
    await expect(agents.getByTestId('ag-avg-progress')).toBeVisible()
    await expect(agents.getByTestId('ag-avg-panel')).toHaveAttribute('aria-busy', 'true')
    await expect(agents.getByTestId('ag-avg-done')).toHaveText(fr['agents.avg.done'].replace('{n}', formatCount(AVG_J1_COUNT, 'fr')), {
      timeout: 420_000,
    })
    await expect(agents.getByTestId('ag-avg-cancel')).toHaveCount(0)
    await expect(run).toBeFocused()
    // La moyenne est visible avant la revelation : une table, cinq petits multiples dans l'ordre fixe, toujours « par tirages ».
    await expect(agents.getByTestId('ag-avg-table')).toBeVisible()
    const bands = await agents.locator('svg[data-testid^="ag-avgband-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
    expect(bands).toEqual(AGENT_IDS.map((id) => `ag-avgband-${id}`))
    // Toujours rien d'un agent de la partie : la moyenne ne depend pas du J1 de l'apprenant.
    await expect(agents.locator('[data-source="oracle"]')).toHaveCount(0)
    await expect(agents.locator('[data-testid^="ag-vals-"]')).toHaveCount(0)
  })

  await test.step('[e2e-agents-reveal] apres la revelation : cinq valeurs dans l\'ordre fixe, la table, votre regret, les deux courbes, puis la moyenne perimee a l\'horizon', async () => {
    await agents.getByTestId('lv-reveal-agents').click()
    await expect(agents.getByTestId('lv-reveal-agents')).toHaveText(fr['live.reveal.done'])
    await expect(agents.locator('[data-testid^="ag-vals-"]')).toHaveCount(AGENT_IDS.length, { timeout: 120_000 })
    const vals = await agents.locator('[data-testid^="ag-vals-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
    expect(vals).toEqual(AGENT_IDS.map((id) => `ag-vals-${id}`))
    await expect(agents.getByTestId('ag-table')).toBeVisible()
    await expect(agents.getByTestId('ag-regret-you')).toBeVisible()
    await expect(agents.getByTestId('ag-curve-gain')).toBeVisible()
    await expect(agents.getByTestId('ag-curve-regret')).toBeVisible()
    // La moyenne n'a pas bouge : elle ne depend pas du J1 de l'apprenant.
    await expect(agents.getByTestId('ag-avg-table')).toBeVisible()

    // Changer l'horizon fait rejouer l'agent valeur de l'information et rend la moyenne perimee, sans l'effacer.
    await agents.getByTestId('ag-horizon-200').check()
    await expect(agents.getByTestId('ag-avg-stale')).toContainText(fr['agents.avg.stale.horizon'], { timeout: 120_000 })
    await expect(agents.getByTestId('ag-avg-table')).toBeVisible()
  })
})
