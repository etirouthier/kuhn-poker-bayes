import type { Field } from '../num/field'

export type Var = { name: string; domain: readonly string[] }
export type Assignment = Readonly<Record<string, string>>
export type NormalizeResult<T> = { ok: true; factor: Factor<T>; z: T } | { ok: false; impossible: true }

/**
 * Immutable table over discrete variables. Row-major order, the last variable varies fastest.
 * Every operation returns a new Factor.
 */
export class Factor<T> {
  private constructor(
    readonly field: Field<T>,
    readonly vars: readonly Var[],
    private readonly table: readonly T[],
  ) {}

  /** Build from a function of the full assignment. */
  static fromFn<T>(field: Field<T>, vars: readonly Var[], fn: (a: Assignment) => T): Factor<T> {
    const size = vars.reduce((s, v) => s * v.domain.length, 1)
    const table: T[] = []
    for (let i = 0; i < size; i++) table.push(fn(Factor.assignmentAt(vars, i)))
    return new Factor(field, vars, table)
  }

  private static assignmentAt(vars: readonly Var[], index: number): Assignment {
    const a: Record<string, string> = {}
    let rest = index
    for (let k = vars.length - 1; k >= 0; k--) {
      const dom = vars[k].domain
      a[vars[k].name] = dom[rest % dom.length]
      rest = Math.floor(rest / dom.length)
    }
    return a
  }

  private indexOf(a: Assignment): number {
    let idx = 0
    for (const v of this.vars) {
      const value = a[v.name]
      const pos = value === undefined ? -1 : v.domain.indexOf(value)
      if (pos < 0) throw new Error(`Factor: valeur inconnue pour ${v.name} : ${String(value)}`)
      idx = idx * v.domain.length + pos
    }
    return idx
  }

  get(a: Assignment): T {
    return this.table[this.indexOf(a)]
  }

  *entries(): Generator<[Assignment, T]> {
    for (let i = 0; i < this.table.length; i++) yield [Factor.assignmentAt(this.vars, i), this.table[i]]
  }

  /** Variables of this factor first, then the new ones of `other`. */
  product(other: Factor<T>): Factor<T> {
    const known = new Set(this.vars.map((v) => v.name))
    const extra = other.vars.filter((v) => !known.has(v.name))
    const vars = [...this.vars, ...extra]
    for (const v of other.vars) {
      const mine = this.vars.find((w) => w.name === v.name)
      if (mine !== undefined && mine.domain.join('|') !== v.domain.join('|')) {
        throw new Error(`Factor.product: domaines differents pour ${v.name}`)
      }
    }
    return Factor.fromFn(this.field, vars, (a) => this.field.mul(this.get(a), other.get(a)))
  }

  sumOut(name: string): Factor<T> {
    const gone = this.vars.find((v) => v.name === name)
    if (gone === undefined) throw new Error(`Factor.sumOut: variable inconnue ${name}`)
    const vars = this.vars.filter((v) => v.name !== name)
    return Factor.fromFn(this.field, vars, (a) => {
      let s = this.field.zero
      for (const value of gone.domain) s = this.field.add(s, this.get({ ...a, [name]: value }))
      return s
    })
  }

  /** Fix a variable to a value and drop it. */
  reduce(name: string, value: string): Factor<T> {
    const fixed = this.vars.find((v) => v.name === name)
    if (fixed === undefined) throw new Error(`Factor.reduce: variable inconnue ${name}`)
    if (!fixed.domain.includes(value)) throw new Error(`Factor.reduce: valeur inconnue ${value} pour ${name}`)
    const vars = this.vars.filter((v) => v.name !== name)
    return Factor.fromFn(this.field, vars, (a) => this.get({ ...a, [name]: value }))
  }

  total(): T {
    let s = this.field.zero
    for (const x of this.table) s = this.field.add(s, x)
    return s
  }

  /** Divide by the total. A zero total is reported, never divided by and never replaced by a fallback. */
  normalize(): NormalizeResult<T> {
    const z = this.total()
    if (this.field.isZero(z)) return { ok: false, impossible: true }
    return { ok: true, factor: Factor.fromFn(this.field, this.vars, (a) => this.field.div(this.get(a), z)), z }
  }
}
