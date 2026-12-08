import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { setLocale } from '../src/state/locale.svelte'
import NetworkFigure from '../src/ui/NetworkFigure.svelte'

/**
 * Le SVG de la figure #reseau, sans les commentaires de rendu de Svelte ni la classe de portee du CSS
 * (`svelte-<hash>`, derivee du nom du fichier du composant : un artefact de compilation, pas la figure).
 */
function networkSvg(): string {
  const body = render(NetworkFigure)
    .body.replace(/<!--.*?-->/gs, '')
    .replace(/ class="svelte-[a-z0-9]+"/g, '')
    .replace(/ svelte-[a-z0-9]+(?=")/g, '')
  const start = body.indexOf('<svg')
  const end = body.indexOf('</svg>')
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  return body.slice(start, end + '</svg>'.length)
}

afterEach(() => {
  setLocale('fr')
})

describe('NetworkFigure : le SVG de la phase 1 est preserve (T-02-08)', () => {
  it('sans frame, le SVG est identique a l instantane ecrit avant la refactorisation', async () => {
    setLocale('fr')
    await expect(networkSvg()).toMatchFileSnapshot('./__snapshots__/network-figure.svg.txt')
  })
})
