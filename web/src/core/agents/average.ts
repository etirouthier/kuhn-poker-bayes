/**
 * Moyenne des cinq agents sur de nombreux J1 (LIVE-09, D-08 a D-10, D-09 amende) : le meme jeu que celui de l'apprenant, rejoue
 * contre `AVG_J1_COUNT` J1 tires de la loi de generation, pour montrer la dispersion entre J1 et l'incertitude sur la moyenne.
 *
 * Fuite (T-05-24). La moyenne ne lit JAMAIS le J1 de l'apprenant ni ses mains : ses entrees sont la graine, le prior, la position
 * de l'etape 1, le nombre de mains et l'horizon (`AvgBase`). Chaque J1 vient de `deriveSeed(graine, STREAM_TAGS.avg ^ j)` puis de
 * `drawJ1`, donc d'une graine propre a la moyenne : la carte cachee et la vraie CPD de l'apprenant n'entrent nulle part, et la
 * moyenne reste visible avant « Reveler J1 ».
 *
 * Methode (D-09 amende, D-13). Le moteur est LEGER : Gibbs `AVG_GIBBS` (4 chaines de 300 iterations, 100 de chauffe) pour chaque
 * posterior, et le bonus du VOI par repondération des tirages (`agentStep` bascule sur les tirages des que le posterior n'est pas
 * exact). Tout nombre de la moyenne porte donc la methode `sampled` (« par tirages ») ; aucun n'est marque exact.
 *
 * Calcul. Une etape est UNE main d'un J1 pour les cinq agents, J1 par J1 (`step(i)` joue la main `i mod hands` du J1
 * `floor(i / hands)`), donc le journal des etapes est celui de `runBatches` et un arret ne laisse que des J1 entiers dans le resultat :
 * les donnees d'un J1 inacheve restent dans l'etat prive du run et n'entrent dans aucun agregat. Module pur : ni horloge, ni
 * hasard global ; le lotissement et l'horloge vivent dans `state/batches.ts`.
 */
import { CARDS, NASH_P2 } from '../kuhn/network'
import { countPatterns, PATTERN_SLOTS, type PatternCounts } from '../learn/patterns'
import { toNumberCpd } from '../match/script'
import type { ParamName } from '../match/prepared'
import { gibbsPosterior } from '../posterior/gibbs'
import type { PriorId } from '../posterior/priors'
import { drawJ1, observe, openStageTwo, resolveStageTwo, stageOneScripts, stageTwoScripts } from '../posterior/session'
import { addCounts, sufficientStats, toEstHand } from '../posterior/stats'
import { deriveSeed, STREAM_TAGS } from '../rng'
import { AGENT_IDS, AVG_GIBBS, AVG_J1_COUNT, AVG_PERCENTILES, type AgentId, type VoiHorizon } from './constants'
import { momentsOf, type AgentPosterior, type JointDraw } from './moments'
import { regretOf } from './regret'
import { agentStep } from './step'

/** Un point d'une courbe moyenne : `n` J1, la moyenne, et (des deux J1) l'intervalle de la moyenne et la bande de dispersion. */
export type AvgPoint = {
  /** Numero de la main, de 1 (nombre de mains jouees). */
  k: number
  /** Nombre de J1 termines qui entrent dans ce point. */
  n: number
  mean: number
  /** Intervalle a 95 % de la MOYENNE (Student) ; `null` sous deux J1 : jamais 0. */
  lo: number | null
  hi: number | null
  /** Centiles 5 et 95 des J1 (type 7) : la dispersion ENTRE J1 ; `null` sous deux J1. */
  p05: number | null
  p95: number | null
}

/** Reglages d'une moyenne : tout ce qu'elle lit, et rien de l'apprenant au-dela. */
export type AvgBase = {
  seed: number
  prior: PriorId
  /** Nombre de mains de l'etape 1 observees sous Nash par chaque J1 (la position gelee du lecteur). */
  position: number
  /** Nombre de mains de l'etape 2 jouees contre chaque J1 (au plus `AVG_MAX_HANDS`, decide par l'appelant). */
  hands: number
  horizon: VoiHorizon
  /** Nombre de J1 ; `AVG_J1_COUNT` par defaut, reduit seulement par les tests. */
  j1Count?: number
}

/** Resultat de la moyenne sur les J1 termines : gain et regret cumules par main, nombre de coups d'exploration par agent. */
export type AvgResult = {
  method: 'sampled'
  /** Nombre de J1 termines (de 0 a `j1Count`). */
  j1Done: number
  hands: number
  gain: Record<AgentId, AvgPoint[]>
  regret: Record<AgentId, AvgPoint[]>
  /** Coups d'exploration sur toute la partie ; `null` pour les deux agents gloutons, qui n'explorent pas. */
  explore: Record<AgentId, AvgPoint | null>
}

/**
 * P(|T| < t) pour une loi de Student a `df` degres de liberte (entier >= 1) : sommes finies exactes d'Abramowitz et Stegun
 * 26.7.3 (df impair) et 26.7.4 (df pair), en l'angle theta = arctan(t / sqrt(df)). Pas de fonction Beta ici : `betaCdf` ne prend que
 * des parametres entiers, et la Student demande le parametre 1/2.
 */
function studentCentral(df: number, t: number): number {
  const theta = Math.atan(t / Math.sqrt(df))
  if (df === 1) return (2 * theta) / Math.PI
  const s = Math.sin(theta)
  const c2 = Math.cos(theta) ** 2
  if (df % 2 === 0) {
    // sin(theta) * [1 + (1/2) c^2 + (1 . 3)/(2 . 4) c^4 + ... + (1 . 3 ... (df - 3))/(2 . 4 ... (df - 2)) c^(df - 2)]
    let term = 1
    let sum = 1
    for (let j = 1; j <= df / 2 - 1; j++) {
      term *= ((2 * j - 1) / (2 * j)) * c2
      sum += term
    }
    return s * sum
  }
  // (2/pi) [theta + sin(theta) (c + (2/3) c^3 + (2 . 4)/(1 . 3 . 5) c^5 + ... + (2 . 4 ... (df - 3))/(1 . 3 ... (df - 2)) c^(df - 2))]
  let term = Math.cos(theta)
  let sum = term
  for (let j = 1; j <= (df - 3) / 2; j++) {
    term *= ((2 * j) / (2 * j + 1)) * c2
    sum += term
  }
  return (2 / Math.PI) * (theta + s * sum)
}

/**
 * Quantile de la loi de Student a `df` degres de liberte (entier >= 1) au niveau `p` (de 0 a 1 exclus), par bissection sur
 * P(|T| < t) jusqu'a la precision des flottants. Symetrique : `studentQuantile(df, 1 - p) = -studentQuantile(df, p)`.
 */
export function studentQuantile(df: number, p: number): number {
  if (!Number.isInteger(df) || df < 1) throw new RangeError(`studentQuantile : df entier >= 1 attendu, recu ${df}`)
  if (!(p > 0 && p < 1)) throw new RangeError(`studentQuantile : p dans ]0, 1[ attendu, recu ${p}`)
  if (p === 0.5) return 0
  if (p < 0.5) return -studentQuantile(df, 1 - p)
  const target = 2 * p - 1
  let lo = 0
  let hi = 1e6
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (mid === lo || mid === hi) break
    if (studentCentral(df, mid) < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Centile `p` (de 0 a 1) de valeurs DEJA triees, par interpolation lineaire de type 7 (h = (n - 1) p), comme `statistics.quantiles(method="inclusive")`. */
export function quantile7(sorted: readonly number[], p: number): number {
  const n = sorted.length
  if (n === 0) throw new RangeError('quantile7 : au moins une valeur attendue')
  if (!(p >= 0 && p <= 1)) throw new RangeError(`quantile7 : p dans [0, 1] attendu, recu ${p}`)
  const h = (n - 1) * p
  const at = Math.floor(h)
  const next = Math.min(at + 1, n - 1)
  return sorted[at]! + (h - at) * (sorted[next]! - sorted[at]!)
}

/** Niveau de l'intervalle de la moyenne : 95 % (D-10). */
const CI_LEVEL = 0.975

/**
 * Agregat de `values` (une valeur par J1 termine) a la main `k` : la moyenne, l'intervalle a 95 % de la MOYENNE (Student, m +/-
 * t_{n-1 ; 0,975} s / sqrt(n)) et les centiles 5 et 95 de type 7 (la dispersion ENTRE J1, une autre bande). Sous deux J1 il n'y a ni
 * ecart type ni intervalle : `lo`, `hi`, `p05` et `p95` sont `null`, jamais 0, comme la reference Python (D-15). Sans valeur :
 * `RangeError` (la moyenne n'agrege qu'apres un J1 termine).
 */
export function aggregate(values: readonly number[], k: number): AvgPoint {
  const n = values.length
  if (n === 0) throw new RangeError('aggregate : au moins un J1 termine attendu')
  let total = 0
  for (const v of values) total += v
  const mean = total / n
  if (n === 1) return { k, n, mean, lo: null, hi: null, p05: null, p95: null }
  let squares = 0
  for (const v of values) squares += (v - mean) ** 2
  const half = (studentQuantile(n - 1, CI_LEVEL) * Math.sqrt(squares / (n - 1))) / Math.sqrt(n)
  const sorted = [...values].sort((a, b) => a - b)
  return {
    k,
    n,
    mean,
    lo: mean - half,
    hi: mean + half,
    p05: quantile7(sorted, AVG_PERCENTILES[0]),
    p95: quantile7(sorted, AVG_PERCENTILES[1]),
  }
}

// ---- Un J1 de la moyenne ----

/** Etat prive d'un J1 en cours : ce qu'il a joue jusqu'ici, jamais publie avant sa derniere main. */
type J1Run = {
  seed: number
  j1: ReturnType<typeof drawJ1>
  scripts: ReturnType<typeof stageTwoScripts>
  counts: Record<AgentId, PatternCounts>
  gain: Record<AgentId, number[]>
  regret: Record<AgentId, number[]>
  explore: Record<AgentId, number>
  posteriors: Map<string, AgentPosterior>
}

const perAgent = <T>(make: () => T): Record<AgentId, T> => Object.fromEntries(AGENT_IDS.map((a) => [a, make()])) as Record<AgentId, T>

/** Un tirage conjoint des six parametres, a l'indice `i` des tirages retenus. */
function jointAt(draws: Record<ParamName, Float64Array>, i: number): JointDraw {
  const theta = { V: 0, D: 0, R: 0 }
  const phi = { V: 0, D: 0, R: 0 }
  for (const c of CARDS) {
    theta[c] = draws[`theta_${c}`][i]!
    phi[c] = draws[`phi_${c}`][i]!
  }
  return { theta, phi }
}

/** Posterior LEGER d'un agent : Gibbs `AVG_GIBBS` quelle que soit la taille des comptes, habille comme un posterior d'agent. */
function lightPosterior(counts: PatternCounts, prior: PriorId, seed: number): AgentPosterior {
  const stats = sufficientStats(counts)
  const g = gibbsPosterior(stats, prior, seed, { ...AVG_GIBBS })
  const kept = g.draws.theta_V.length
  return {
    method: 'gibbs',
    stats,
    moments: momentsOf((p) => g.marginal(p), stats, prior),
    marginal: (p) => g.marginal(p),
    sampleJoint: (rng) => jointAt(g.draws, Math.min(kept - 1, Math.floor(rng.next() * kept))),
    draws: () => g.draws,
  }
}

/** Debut du J1 `j` : sa graine, sa CPD tiree de la loi de generation, ses mains d'etape 1 observees sous Nash et ses scripts d'etape 2. */
function startJ1(base: AvgBase, j: number): J1Run {
  const seed = deriveSeed(base.seed, STREAM_TAGS.avg ^ j)
  const j1 = drawJ1(seed)
  const nash = toNumberCpd(NASH_P2)
  // Comptes de l'etape 1 : meme construction que `countsAt` du module 3, sur les scripts et le J1 de simulation.
  let start: PatternCounts = new Array<number>(PATTERN_SLOTS).fill(0)
  for (const s of stageOneScripts(seed, base.position)) {
    start = addCounts(start, countPatterns([toEstHand(observe(j1, nash, s).observed)]))
  }
  return {
    seed,
    j1,
    scripts: stageTwoScripts(seed, base.hands),
    counts: perAgent(() => [...start]),
    gain: perAgent(() => []),
    regret: perAgent(() => []),
    explore: perAgent(() => 0),
    posteriors: new Map(),
  }
}

/** Une main du J1 `run` pour un agent : sa decision, ce qu'il observe, son gain et son regret cumules. */
function playHand(agent: AgentId, run: J1Run, base: AvgBase, k: number): void {
  const script = run.scripts[k]!
  const { c2, a1 } = openStageTwo(run.j1, script)
  const counts = run.counts[agent]
  const key = counts.join(',')
  let posterior = run.posteriors.get(key)
  if (posterior === undefined) {
    posterior = lightPosterior(counts, base.prior, run.seed)
    run.posteriors.set(key, posterior)
  }
  const decision = agentStep(agent, { k, seed: run.seed, c2, a1, counts, prior: base.prior, posterior, horizon: base.horizon })
  // Resolu sur le J1 de SIMULATION (jamais celui de l'apprenant) : le gain est un gain realise de J2, entier.
  const out = resolveStageTwo(run.j1, script, decision.played)
  run.counts[agent] = addCounts(counts, countPatterns([toEstHand(out.observed)]))
  const previousGain = run.gain[agent].at(-1) ?? 0
  const previousRegret = run.regret[agent].at(-1) ?? 0
  run.gain[agent].push(previousGain + out.played.j2)
  run.regret[agent].push(previousRegret + regretOf(run.j1, c2, a1, decision.played))
  if (decision.explore === true) run.explore[agent] += 1
}

/**
 * Prepare une moyenne : `total = j1Count * hands` etapes, a jouer dans l'ordre 0, 1, 2... `step(i)` joue la main `i mod hands` du
 * J1 `floor(i / hands)` pour les cinq agents ; l'agregat est recalcule a la fin de chaque J1. `result()` rend l'agregat des J1
 * termines (jamais un J1 a moitie joue).
 */
export function createAverageRun(base: AvgBase): { total: number; step(i: number): void; result(): AvgResult } {
  const j1Count = base.j1Count ?? AVG_J1_COUNT
  if (!Number.isInteger(j1Count) || j1Count < 1) throw new RangeError(`createAverageRun : j1Count >= 1 attendu, recu ${j1Count}`)
  if (!Number.isInteger(base.hands) || base.hands < 1) throw new RangeError(`createAverageRun : hands >= 1 attendu, recu ${base.hands}`)
  if (!Number.isInteger(base.position) || base.position < 0) throw new RangeError(`createAverageRun : position >= 0 attendu, recu ${base.position}`)
  const hands = base.hands
  const finished = {
    gain: perAgent<number[][]>(() => []),
    regret: perAgent<number[][]>(() => []),
    explore: perAgent<number[]>(() => []),
  }
  let current: J1Run | null = null
  let next = 0
  let cache: AvgResult | null = null

  const curve = (all: readonly number[][]): AvgPoint[] => {
    const points: AvgPoint[] = []
    for (let k = 0; k < hands; k++) points.push(aggregate(all.map((c) => c[k]!), k + 1))
    return points
  }

  const build = (): AvgResult => {
    const done = finished.gain.plugin.length
    const gain = perAgent<AvgPoint[]>(() => [])
    const regret = perAgent<AvgPoint[]>(() => [])
    const explore = perAgent<AvgPoint | null>(() => null)
    if (done > 0) {
      for (const a of AGENT_IDS) {
        gain[a] = curve(finished.gain[a])
        regret[a] = curve(finished.regret[a])
        explore[a] = a === 'plugin' || a === 'bayes' ? null : aggregate(finished.explore[a], hands)
      }
    }
    return { method: 'sampled', j1Done: done, hands, gain, regret, explore }
  }

  return {
    total: j1Count * hands,
    step(i: number): void {
      if (i !== next || i >= j1Count * hands) throw new RangeError(`createAverageRun : etape ${i} hors d'ordre (attendue : ${next})`)
      const k = i % hands
      if (k === 0) current = startJ1(base, Math.floor(i / hands))
      const run = current!
      for (const a of AGENT_IDS) playHand(a, run, base, k)
      next += 1
      if (k === hands - 1) {
        for (const a of AGENT_IDS) {
          finished.gain[a].push(run.gain[a])
          finished.regret[a].push(run.regret[a])
          finished.explore[a].push(run.explore[a])
        }
        current = null
        cache = null
      }
    },
    result(): AvgResult {
      cache ??= build()
      return cache
    },
  }
}

