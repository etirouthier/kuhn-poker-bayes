import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Un texte masque (`.visually-hidden`) est `position: absolute`. Sans bloc conteneur positionne, il reste ancre au
// bloc initial, a sa position statique : dans une table plus large que l'ecran, c'est le bord droit de la table, hors de
// la region de defilement qui ne le recadre pas. La page entiere defile alors horizontalement (533 px au lieu de 390 sur
// la table des donnes) et, sur mobile, le viewport de mise en page s'elargit : les clics tombent a cote.
// Ce test lit les sources : tout texte masque dans une table doit etre ancre a sa region de defilement (`.scroll`) ; un
// composant de cellule sans table (CiCell) doit ancrer le sien a son propre conteneur. La mesure reelle reste celle des
// specs e2e `mobile.spec.ts` et `rules.spec.ts` (aucun defilement horizontal de la page).
const UI = fileURLToPath(new URL('../src/ui', import.meta.url))

type Source = { name: string; markup: string; style: string }

function sources(): Source[] {
  const out: Source[] = []
  for (const entry of readdirSync(UI)) {
    if (!entry.endsWith('.svelte')) continue
    const text = readFileSync(join(UI, entry), 'utf8')
    const cut = text.indexOf('<style>')
    out.push({ name: entry, markup: cut === -1 ? text : text.slice(0, cut), style: cut === -1 ? '' : text.slice(cut) })
  }
  return out
}

/** Corps de la premiere regle CSS dont le selecteur est exactement `selector` (sans accolade imbriquee). */
function ruleBody(style: string, selector: string): string | null {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(style)
  return match === null ? null : match[1]!
}

const isRelative = (body: string | null): boolean => body !== null && /\bposition:\s*relative\b/.test(body)

describe('texte masque dans une table : ancre a sa region de defilement', () => {
  const all = sources()

  it('les sources se lisent (le test ne passe pas a vide)', () => {
    expect(all.length).toBeGreaterThan(20)
    expect(all.some((s) => s.name === 'DealBrowser.svelte')).toBe(true)
  })

  it('tout texte masque ecrit dans une <table> est dans une region .scroll positionnee', () => {
    const offenders: string[] = []
    let withHidden = 0
    for (const s of all) {
      const tables = s.markup.match(/<table\b[\s\S]*?<\/table>/g) ?? []
      if (!tables.some((table) => table.includes('visually-hidden'))) continue
      withHidden += 1
      if (!isRelative(ruleBody(s.style, '.scroll'))) offenders.push(s.name)
    }
    // Garde-fou : le motif est bien reconnu dans les composants qui l'utilisent (DealBrowser, HistoryBrowser).
    expect(withHidden).toBeGreaterThanOrEqual(2)
    expect(offenders).toEqual([])
  })

  it('CiCell, rendu dans une cellule de table, ancre son texte masque a son propre conteneur', () => {
    const ci = all.find((s) => s.name === 'CiCell.svelte')
    expect(ci).toBeDefined()
    expect(ci!.markup).toContain('class="visually-hidden"')
    expect(isRelative(ruleBody(ci!.style, '.none'))).toBe(true)
  })
})
