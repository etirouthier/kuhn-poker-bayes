import { afterEach, describe, expect, it } from 'vitest'
import { locale, setLocale } from '../src/state/locale.svelte'
import { scenario } from '../src/state/scenario.svelte'

afterEach(() => setLocale('fr'))

describe('scenario', () => {
  it('s ouvre sur Dame, mise, alpha = 1/6, fractions', () => {
    expect({ ...scenario }).toEqual({ alphaK: 2, display: 'fraction', c2: 'D', a1: 'mise' })
  })

  it('ne change pas quand la langue change (D-06, Pitfall 4)', () => {
    scenario.alphaK = 4
    scenario.display = 'decimal'
    scenario.c2 = 'R'
    scenario.a1 = 'check'
    const before = { ...scenario }
    setLocale('en')
    expect(locale.lang).toBe('en')
    expect({ ...scenario }).toEqual(before)
    setLocale('fr')
    expect(locale.lang).toBe('fr')
    expect({ ...scenario }).toEqual(before)
  })
})
