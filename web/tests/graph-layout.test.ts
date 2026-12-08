import { describe, expect, it } from 'vitest'
import { PARENTS } from '../src/core/kuhn/network'
import {
  BYPASS,
  H,
  POS,
  ROW_GAP,
  VIEWBOX,
  W,
  arcPoints,
  arrivalPoint,
  compactPath,
  nodeBox,
  pathFrom,
  type Box,
  type Point,
  type Variable,
} from '../src/ui/graphLayout'

const VARIABLES = Object.keys(PARENTS) as Variable[]
const EDGES = VARIABLES.flatMap((child) =>
  (PARENTS[child] as readonly Variable[]).map((parent) => ({ parent, child })),
)

// Reference : la fonction arcPath de la phase 1 (NetworkFigure.svelte), copiee telle quelle.
function arcPathPhase1(parent: Variable, child: Variable): string {
  const a = POS[parent]
  const b = POS[child]
  if (a.y === b.y) {
    return a.x < b.x ? `M${a.x + W / 2},${a.y} H${b.x - W / 2}` : `M${a.x - W / 2},${a.y} H${b.x + W / 2}`
  }
  if (a.x === b.x) {
    if (b.y - a.y === ROW_GAP) return `M${a.x},${a.y + H / 2} V${b.y - H / 2}`
    const left = a.x - W / 2 - BYPASS
    return `M${a.x - W / 2},${a.y} H${left} V${b.y} H${b.x - W / 2}`
  }
  const side = b.x < a.x ? -1 : 1
  return `M${a.x},${a.y + H / 2} V${b.y} H${b.x - (side * W) / 2}`
}

/** Points d'un tracé M / H / V / L (relit la geometrie, sans dependre de l'ecriture). */
function pointsOf(path: string): Point[] {
  const points: Point[] = []
  let x = 0
  let y = 0
  for (const token of path.trim().split(/\s+/)) {
    const cmd = token[0]
    const rest = token.slice(1)
    if (cmd === 'M' || cmd === 'L') {
      const [px, py] = rest.split(',').map(Number)
      x = px!
      y = py!
    } else if (cmd === 'H') {
      x = Number(rest)
    } else if (cmd === 'V') {
      y = Number(rest)
    } else {
      throw new Error(`commande inattendue : ${token}`)
    }
    points.push({ x, y })
  }
  return points
}

const edgeName = (e: { parent: Variable; child: Variable }) => `${e.parent}-${e.child}`

function onBoundary(p: Point, box: Box): boolean {
  const inX = p.x >= box.x && p.x <= box.x + box.width
  const inY = p.y >= box.y && p.y <= box.y + box.height
  const onX = p.x === box.x || p.x === box.x + box.width
  const onY = p.y === box.y || p.y === box.y + box.height
  return (onX && inY) || (onY && inX)
}

describe('graphLayout : tracé des arcs de la phase 1', () => {
  it('le reseau a bien les cinq arcs de PARENTS attendus par la phase 1 (sept en tout)', () => {
    expect(EDGES).toHaveLength(7)
  })

  for (const edge of EDGES) {
    it(`${edgeName(edge)} : pathFrom(arcPoints) a la meme geometrie que arcPath, ecrit M puis L`, () => {
      const written = pathFrom(arcPoints(edge.parent, edge.child))
      expect(written).toMatch(/^M-?\d+(\.\d+)?,-?\d+(\.\d+)?( L-?\d+(\.\d+)?,-?\d+(\.\d+)?)+$/)
      expect(pointsOf(written)).toEqual(pointsOf(arcPathPhase1(edge.parent, edge.child)))
    })

    it(`${edgeName(edge)} : compactPath reproduit l attribut d de la phase 1 a l octet pres`, () => {
      expect(compactPath(arcPoints(edge.parent, edge.child))).toBe(arcPathPhase1(edge.parent, edge.child))
    })

    it(`${edgeName(edge)} : le trace inverse commence au point d arrivee de l arc`, () => {
      const points = arcPoints(edge.parent, edge.child)
      const arrival = arrivalPoint(edge.parent, edge.child)
      expect(arrival).toEqual(points[points.length - 1])
      const reversed = pathFrom([...points].reverse())
      expect(pointsOf(reversed)[0]).toEqual(arrival)
      expect(pointsOf(reversed).at(-1)).toEqual(points[0])
    })

    it(`${edgeName(edge)} : commence sur le bord du parent et finit sur le bord de l enfant`, () => {
      const points = arcPoints(edge.parent, edge.child)
      expect(onBoundary(points[0]!, nodeBox(edge.parent))).toBe(true)
      expect(onBoundary(points[points.length - 1]!, nodeBox(edge.child))).toBe(true)
    })
  }
})

describe('graphLayout : boites et cadre', () => {
  it('aucune boite de noeud n en recoupe une autre', () => {
    for (const [i, a] of VARIABLES.entries()) {
      for (const b of VARIABLES.slice(i + 1)) {
        const p = nodeBox(a)
        const q = nodeBox(b)
        const overlap =
          p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height
        expect(overlap, `${a} et ${b}`).toBe(false)
      }
    }
  })

  it('les boites sont centrees sur POS et font W x H', () => {
    for (const v of VARIABLES) {
      expect(nodeBox(v)).toEqual({ x: POS[v].x - W / 2, y: POS[v].y - H / 2, width: W, height: H })
    }
  })

  it('boites et points d arcs restent dans le viewBox', () => {
    expect(VIEWBOX).toEqual({ width: 360, height: 272 })
    const inside = (p: Point) => p.x >= 0 && p.x <= VIEWBOX.width && p.y >= 0 && p.y <= VIEWBOX.height
    for (const v of VARIABLES) {
      const b = nodeBox(v)
      expect(inside({ x: b.x, y: b.y }), v).toBe(true)
      expect(inside({ x: b.x + b.width, y: b.y + b.height }), v).toBe(true)
    }
    for (const edge of EDGES) {
      for (const p of arcPoints(edge.parent, edge.child)) expect(inside(p), edgeName(edge)).toBe(true)
    }
  })
})
