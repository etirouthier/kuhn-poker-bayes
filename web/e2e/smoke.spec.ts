import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

type Case = { name: string; hidden: string }
const fixture = JSON.parse(
  readFileSync(new URL('../tests/fixtures/outcomes.json', import.meta.url), 'utf-8'),
) as { cases: Case[] }

// La valeur attendue vient de la fixture exportee par la reference Python : le test ne recopie rien.
function expectedHidden(name: string): string {
  const found = fixture.cases.find((c) => c.name === name)
  if (found === undefined) throw new Error(`cas ${name} absent de outcomes.json`)
  return found.hidden
}

test('smoke : la page sous /kuhn-poker-bayes/ affiche la probabilite de carte cachee exacte', async ({ page }) => {
  const consoleErrors: string[] = []
  const badResponses: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`)
  })

  await page.goto('./')

  const hidden = page.getByTestId('hidden-probability')
  await expect(hidden).toHaveAttribute('data-value', expectedHidden('nash_alpha_1_6'))

  // alpha = k / 12 : k = 4 donne alpha = 1/3.
  await page.getByTestId('alpha').fill('4')
  await expect(hidden).toHaveAttribute('data-value', expectedHidden('nash_alpha_1_3'))

  expect(consoleErrors).toEqual([])
  expect(badResponses).toEqual([])
})
