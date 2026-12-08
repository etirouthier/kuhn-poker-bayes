import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// Garde statique de la couche d'animation (T-02-28, Core Value) : aucun nombre ne peut apparaitre dans une
// animation sans venir du moteur. web/src/ui/anim/ ne contient aucun litteral numerique hors 0 et 1, ni chaine
// en forme de nombre ou de fraction. timing.ts fait exception : il ne contient que des delais, jamais affiches.
const ANIM = fileURLToPath(new URL('../src/ui/anim', import.meta.url))
const EXEMPT = ['timing.ts']

/** Chaine qui a la forme d'un nombre, d'un pourcentage ou d'une fraction : « 2 », « 0,5 », « 1/6 », « 17 / 108 », « 25 % ». */
const NUMBER_SHAPED = /^\s*[-+]?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*%?\s*$/

function listTsFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listTsFiles(p))
    else if (entry.name.endsWith('.ts') && !EXEMPT.includes(entry.name)) out.push(p)
  }
  return out
}

/** Litteraux interdits d'un source TypeScript, avec leur ligne : nombres hors 0 et 1, bigint, chaines de nombre. */
function numericViolations(source: string): string[] {
  const file = ts.createSourceFile('anim.ts', source, ts.ScriptTarget.Latest, true)
  const hits: string[] = []
  const at = (node: ts.Node): number => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1
  const visit = (node: ts.Node): void => {
    if (ts.isNumericLiteral(node)) {
      const value = Number(node.text)
      if (value !== 0 && value !== 1) hits.push(`ligne ${at(node)} : nombre ${node.text}`)
    } else if (ts.isBigIntLiteral(node)) {
      hits.push(`ligne ${at(node)} : bigint ${node.text}`)
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (NUMBER_SHAPED.test(node.text)) hits.push(`ligne ${at(node)} : chaine de nombre « ${node.text} »`)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return hits
}

describe('couche d\'animation sans nombre ecrit a la main (web/src/ui/anim/)', () => {
  const files = listTsFiles(ANIM)

  it('liste des fichiers .ts non vide, timing.ts exclu (garde contre un chemin faux)', () => {
    expect(files.length).toBeGreaterThan(0)
    expect(files.some((f) => f.endsWith('frame.ts'))).toBe(true)
    expect(files.some((f) => f.endsWith('timing.ts'))).toBe(false)
  })

  it('ne contient aucun litteral numerique hors 0 et 1 ni chaine en forme de nombre', () => {
    const hits: string[] = []
    for (const f of files) {
      for (const hit of numericViolations(readFileSync(f, 'utf-8'))) hits.push(`${f} : ${hit}`)
    }
    expect(hits).toEqual([])
  })

  it('detecte un litteral 2 et une chaine de fraction (le detecteur lui-meme est teste)', () => {
    const two = `const n = ${'2'}`
    expect(numericViolations(two)).toHaveLength(1)
    const fraction = `const f = '${'1/6'}'`
    expect(numericViolations(fraction)).toHaveLength(1)
    const decimal = `const d = ${'0.5'} + ${'17'}`
    expect(numericViolations(decimal)).toHaveLength(2)
    const text = 'const s = "' + '25 %' + '"; const t = `' + '3' + '`'
    expect(numericViolations(text)).toHaveLength(2)
  })

  it('laisse passer 0, 1 et les chaines qui ne sont pas des nombres', () => {
    const fine = "const a = 0; const b = a + 1; const c = 've.s.start.t'; const d = `frameAt: etape ${b}`; const e = 'C1'"
    expect(numericViolations(fine)).toEqual([])
  })
})
