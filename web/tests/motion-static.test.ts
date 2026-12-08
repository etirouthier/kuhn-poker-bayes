import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Garde statique du mouvement (T-02-06, WEB-08) : les seuls moyens d'animation de web/src sont les transitions
// et animations CSS et les attributs SVG, que le mouvement reduit coupe (tokens.css). Aucune directive Svelte de
// transition ou d'animation, aucun requestAnimationFrame, aucun element SMIL.
// Chaque jeton est construit par concatenation pour que ce fichier ne contienne pas ce qu'il cherche.
const SRC = fileURLToPath(new URL('../src', import.meta.url))

const SVELTE_DIRECTIVES = ['transi' + 'tion', 'i' + 'n', 'ou' + 't', 'ani' + 'mate']
// Un nom de directive precede d'un blanc et suivi de « : » puis d'une lettre (`transition:fade`, `animate:flip`).
const DIRECTIVE = new RegExp(`\\s(?:${SVELTE_DIRECTIVES.join('|')}):[A-Za-z]`)

const FORBIDDEN_TOKENS = [
  'request' + 'AnimationFrame',
  '<' + 'animate',
  '<' + 'animateTransform',
  '<' + 'animateMotion',
]

function listFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(p))
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.svelte')) out.push(p)
  }
  return out
}

/** Source .svelte sans ses blocs <style> : le CSS peut animer, il n'est pas du balisage. */
function markupOf(source: string): string {
  return source.replace(/<style[\s\S]*?<\/style>/g, '')
}

function directiveHits(source: string): string[] {
  const m = DIRECTIVE.exec(markupOf(source))
  return m === null ? [] : [m[0].trim()]
}

function tokenHits(source: string): string[] {
  return FORBIDDEN_TOKENS.filter((token) => source.includes(token))
}

describe('mouvement : CSS et attributs SVG seulement (web/src)', () => {
  const files = listFiles(SRC)
  const svelte = files.filter((f) => f.endsWith('.svelte'))

  it('liste des fichiers .svelte et .ts non vide (garde contre un chemin faux)', () => {
    expect(svelte.length).toBeGreaterThan(0)
    expect(files.length).toBeGreaterThan(svelte.length)
  })

  it('aucune directive Svelte de transition, d\'entree, de sortie ou d\'animation dans le balisage', () => {
    const hits: string[] = []
    for (const f of svelte) for (const hit of directiveHits(readFileSync(f, 'utf-8'))) hits.push(`${f} : ${hit}`)
    expect(hits).toEqual([])
  })

  it('aucun rafraichissement d\'animation du navigateur ni element SMIL, dans aucun fichier', () => {
    const hits: string[] = []
    for (const f of files) for (const hit of tokenHits(readFileSync(f, 'utf-8'))) hits.push(`${f} : ${hit}`)
    expect(hits).toEqual([])
  })

  it('detecte chaque motif interdit (le detecteur lui-meme est teste)', () => {
    for (const name of SVELTE_DIRECTIVES) {
      const bad = `<div ${name}:fade>x</div>`
      expect(directiveHits(bad), `directive ${name}`).toHaveLength(1)
    }
    for (const token of FORBIDDEN_TOKENS) {
      expect(tokenHits(`const x = ${token}`), `jeton ${token}`).toContain(token)
    }
  })

  it('ne confond pas une directive avec du CSS, une classe conditionnelle ou une ternaire', () => {
    expect(directiveHits('<style>.a { transition: fade 1s; }</style><p class:active={x}>a</p>')).toEqual([])
    expect(directiveHits('<style>@keyframes k { from { opacity: 0 } }</style><p>{ok ? a : b}</p>')).toEqual([])
    expect(directiveHits(`<style>.x { ${'ani' + 'mate'}:flip }</style><p>texte</p>`)).toEqual([])
  })
})
