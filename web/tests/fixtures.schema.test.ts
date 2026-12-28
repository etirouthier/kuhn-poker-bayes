import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { Rational } from '../src/core/num/rational'

// Contrat commun de toutes les fixtures exportees par scripts/export_fixtures.py (WEB-03, D-19).
const DIR = fileURLToPath(new URL('./fixtures/', import.meta.url))
const EXPECTED_FILES = ['agents.json', 'best_response.json', 'calculator.json', 'datasets.json', 'elimination.json', 'em_stop.json', 'estep.json', 'estimators.json', 'joint.json', 'match.json', 'outcomes.json', 'outside.json', 'payoffs.json', 'posterior.json']
const FORBIDDEN_KEYS = ['timestamp', 'date', 'commit', 'python']
const FRACTION_LIKE = /^-?\d+(\/\d+)?$/

const files = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()

function* keysOf(node: unknown): Generator<string> {
  if (Array.isArray(node)) {
    for (const item of node) yield* keysOf(item)
  } else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      yield key
      yield* keysOf(value)
    }
  }
}

function* stringsOf(node: unknown): Generator<string> {
  if (typeof node === 'string') yield node
  else if (Array.isArray(node)) for (const item of node) yield* stringsOf(item)
  else if (node !== null && typeof node === 'object') for (const value of Object.values(node)) yield* stringsOf(value)
}

describe('contrat commun des fixtures', () => {
  it('la liste des fichiers est exactement celle attendue', () => {
    expect(files).toEqual(EXPECTED_FILES)
  })

  for (const file of files) {
    describe(file, () => {
      const fixture = JSON.parse(readFileSync(DIR + file, 'utf-8')) as Record<string, unknown>

      it('schema = 1 et generator = scripts/export_fixtures.py', () => {
        expect(fixture.schema).toBe(1)
        expect(fixture.generator).toBe('scripts/export_fixtures.py')
      })

      it('aucune metadonnee variable, a aucune profondeur', () => {
        const keys = new Set(keysOf(fixture))
        for (const forbidden of FORBIDDEN_KEYS) expect(keys.has(forbidden), forbidden).toBe(false)
      })

      it('toute chaine en forme de fraction est reduite', () => {
        let seen = 0
        for (const s of stringsOf(fixture)) {
          if (!FRACTION_LIKE.test(s)) continue
          seen += 1
          expect(Rational.parse(s).toString(), s).toBe(s)
        }
        expect(seen).toBeGreaterThanOrEqual(0)
      })
    })
  }
})
