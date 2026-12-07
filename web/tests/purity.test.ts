import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Frontiere pure du coeur : les nombres affiches ne dependent que des entrees du moteur,
// jamais du navigateur, de l'horloge ni d'un tirage global.
// Chaque jeton est construit par concatenation pour que ce fichier ne contienne pas ce qu'il cherche.
const CORE = fileURLToPath(new URL('../src/core', import.meta.url))

const FORBIDDEN_TOKENS = [
  'Math' + '.random',
  'Date' + '.now',
  'win' + 'dow.',
  'docu' + 'ment.',
  'local' + 'Storage',
  'navi' + 'gator',
]

// Imports interdits : un module du coeur ne depend ni de Svelte ni des couches au-dessus de lui.
const FORBIDDEN_IMPORT_TARGETS = ['sve' + 'lte', '../' + 'ui', '../' + 'state', '../' + 'i18n']

function listTsFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listTsFiles(p))
    else if (entry.name.endsWith('.ts')) out.push(p)
  }
  return out
}

/** Cibles des `import ... from '<cible>'`, `export ... from '<cible>'`, `import '<cible>'` et `import('<cible>')`. */
function importTargets(source: string): string[] {
  const targets: string[] = []
  const pattern = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g
  for (const m of source.matchAll(pattern)) targets.push(m[2])
  return targets
}

function isForbiddenImport(target: string): boolean {
  return FORBIDDEN_IMPORT_TARGETS.some((f) => target === f || target.startsWith(`${f}/`))
}

describe('purete de web/src/core', () => {
  const files = listTsFiles(CORE)

  it('contient des fichiers .ts (garde contre un chemin faux)', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it('n emploie aucun jeton lie au navigateur, a l horloge ou a un tirage global', () => {
    const hits: string[] = []
    for (const f of files) {
      const src = readFileSync(f, 'utf-8')
      for (const token of FORBIDDEN_TOKENS) if (src.includes(token)) hits.push(`${f} : ${token}`)
    }
    expect(hits).toEqual([])
  })

  it('n importe ni svelte ni ui, state, i18n', () => {
    const hits: string[] = []
    for (const f of files) {
      for (const target of importTargets(readFileSync(f, 'utf-8'))) {
        if (isForbiddenImport(target)) hits.push(`${f} : ${target}`)
      }
    }
    expect(hits).toEqual([])
  })

  it('detecte les imports interdits (le detecteur lui-meme est teste)', () => {
    const bad = `import { x } from 'sve${'lte'}'\nexport * from '../ui/y'\nimport z from "../state/s"\nconst m = await import('../i18n/t')`
    expect(importTargets(bad).filter(isForbiddenImport)).toHaveLength(4)
    expect(importTargets("import { a } from './field'").filter(isForbiddenImport)).toEqual([])
  })
})
