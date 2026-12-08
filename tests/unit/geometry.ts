import type { AtlasEdge, AtlasNode } from '../../src/layout'

type Point = { x: number; y: number }
type Segment = [Point, Point]

/** Approximates an SVG path made of M, L and Q commands as a polyline. */
export function pathPoints(path: string): Point[] {
  const tokens = path.trim().split(/\s+/)
  const points: Point[] = []
  let cursor = 0
  const read = (): Point => ({ x: Number(tokens[cursor++]), y: Number(tokens[cursor++]) })
  while (cursor < tokens.length) {
    const command = tokens[cursor++]
    if (command === 'M' || command === 'L') points.push(read())
    else if (command === 'Q') {
      const start = points[points.length - 1]
      const [control, end] = [read(), read()]
      for (let step = 1; step <= 8; step++) {
        const t = step / 8
        const a = (1 - t) ** 2
        const b = 2 * (1 - t) * t
        points.push({ x: a * start.x + b * control.x + t * t * end.x, y: a * start.y + b * control.y + t * t * end.y })
      }
    } else throw new Error(`Unsupported path command ${command}`)
  }
  return points
}

function segments(points: Point[]): Segment[] {
  return points.slice(1).map((point, index) => [points[index], point])
}

function cross(o: Point, a: Point, b: Point) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

function properlyIntersect([p1, p2]: Segment, [q1, q2]: Segment) {
  const d1 = cross(q1, q2, p1)
  const d2 = cross(q1, q2, p2)
  const d3 = cross(p1, p2, q1)
  const d4 = cross(p1, p2, q2)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/** Counts pairs of edges that cross, ignoring edges that share an endpoint. */
export function countCrossings(edges: AtlasEdge[]) {
  const routes = edges.map((edge) => ({ edge, segments: segments(pathPoints(edge.data!.path)) }))
  let crossings = 0
  for (const [index, a] of routes.entries()) {
    for (const b of routes.slice(index + 1)) {
      const shared = [a.edge.source, a.edge.target].some((id) => id === b.edge.source || id === b.edge.target)
      if (shared) continue
      if (a.segments.some((s) => b.segments.some((t) => properlyIntersect(s, t)))) crossings++
    }
  }
  return crossings
}

export function overlaps(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

export function nodeBox(node: AtlasNode) {
  return { ...node.position, width: node.width!, height: node.height! }
}
