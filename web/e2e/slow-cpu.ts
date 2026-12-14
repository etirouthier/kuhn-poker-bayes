import type { Page } from '@playwright/test'

/**
 * Ralentit le processeur de l'onglet (Chromium, protocole DevTools) pour les tests qui observent un calcul EN COURS :
 * bouton Arreter, barre de progression, page utilisable pendant le calcul. Sans cela, ces tests dependent de la vitesse
 * de la machine : un calcul de 500 repetitions peut finir avant la premiere observation. Le resultat du calcul ne
 * change pas (graine identique) ; seule sa duree s'allonge.
 */
export async function slowCpu(page: Page, rate = 8): Promise<void> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
}
