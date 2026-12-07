import dagre from '@dagrejs/dagre'
import type { Node as DagreNode } from '@dagrejs/dagre'
import { Position } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import { citationLabel, isRandomOracle } from './catalog'
import type { Concept } from './catalog'
import type { GraphView, Orientation } from './graph'

type Point = { x: number; y: number }
type EdgeRoute = { path: string; labelPoint?: Point }

const rankSeparation = 100

export type AtlasNode = Node<
  { concept?: Concept; resultId?: string; context?: boolean; randomOracle?: boolean },
  'concept' | 'and'
>

export type AtlasEdge = Edge<
  EdgeRoute & { resultId: string; part: 'premise' | 'result'; randomOracle: boolean },
  'implication'
>

function interpolate(start: Point, end: Point, fraction: number): Point {
  return {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
  }
}

function svgPoint({ x, y }: Point) {
  return `${x} ${y}`
}

function roundedRoute(points: Point[]): EdgeRoute {
  const middle = (points.length - 1) / 2
  let labelPoint = interpolate(points[Math.floor(middle)], points[Math.ceil(middle)], 0.5)
  let path = `M ${svgPoint(points[0])}`

  for (let index = 1; index < points.length - 1; index++) {
    const [previous, corner, next] = [points[index - 1], points[index], points[index + 1]]
    const incoming = Math.hypot(previous.x - corner.x, previous.y - corner.y)
    const outgoing = Math.hypot(next.x - corner.x, next.y - corner.y)
    const trim = Math.min(36, incoming / 2, outgoing / 2)
    if (trim === 0) continue

    const entry = interpolate(corner, previous, trim / incoming)
    const exit = interpolate(corner, next, trim / outgoing)
    path += ` L ${svgPoint(entry)} Q ${svgPoint(corner)} ${svgPoint(exit)}`
    if (index === middle) labelPoint = interpolate(interpolate(entry, exit, 0.5), corner, 0.5)
  }

  path += ` L ${svgPoint(points[points.length - 1])}`
  return { path, labelPoint }
}

function reciprocalRoute(source: DagreNode, target: DagreNode, horizontal: boolean): EdgeRoute | undefined {
  const axis = horizontal ? 'x' : 'y'
  const crossAxis = horizontal ? 'y' : 'x'
  const size = horizontal ? 'width' : 'height'
  const direction = Math.sign(target[axis] - source[axis])
  const start = source[axis] + direction * source[size] / 2
  const end = target[axis] - direction * target[size] / 2
  const gap = (end - start) * direction

  // Keep the entire pair in the clear gap between adjacent ranks.
  if (gap <= 0 || gap > rankSeparation) return

  const port = horizontal ? 11 : 18
  const rise = 14
  const stagger = target[crossAxis] - source[crossAxis]
  const inset = Math.sign(stagger) * Math.min(Math.abs(stagger) / 2, horizontal ? 10 : 24)
  const crossStart = source[crossAxis] + inset
  const crossEnd = target[crossAxis] - inset
  const point = (fraction: number, offset: number): Point => {
    const along = start + (end - start) * fraction
    const across = crossStart + (crossEnd - crossStart) * fraction - direction * offset
    return horizontal ? { x: along, y: across } : { x: across, y: along }
  }

  const control = point(0.5, port + 2 * rise)
  const path = `M ${svgPoint(point(0, port))} Q ${svgPoint(control)} ${svgPoint(point(1, port))}`
  // Place citations outside the arc so the curve remains visible with labels on.
  const labelPoint = point(0.5, port + rise + (horizontal ? 23 : 64))
  return { path, labelPoint }
}

export function layoutGraph(view: GraphView, orientation: Orientation) {
  const engine = new dagre.graphlib.Graph({ multigraph: true })
  engine.setGraph({
    rankdir: orientation,
    nodesep: 36,
    ranksep: rankSeparation,
    edgesep: 30,
    acyclicer: 'greedy',
    ranker: 'tight-tree',
  })
  engine.setDefaultEdgeLabel(() => ({}))

  const nodes: AtlasNode[] = view.concepts.map((concept) => ({
    id: concept.id,
    type: 'concept',
    position: { x: 0, y: 0 },
    width: 204,
    height: 70,
    ariaLabel: `${concept.name}, ${concept.kind}${view.context.has(concept.id) ? ', additional prerequisite' : ''}`,
    data: { concept, context: view.context.has(concept.id) },
  }))
  const edges: AtlasEdge[] = []

  for (const result of view.implications) {
    const jointId = `and:${result.id}`
    const joint = result.premises.length > 1
    const label = citationLabel(result)
    const randomOracle = isRandomOracle(result)
    const proof = randomOracle ? `${label} in the random oracle model` : label

    if (joint) {
      nodes.push({
        id: jointId,
        type: 'and',
        position: { x: 0, y: 0 },
        width: 66,
        height: 38,
        ariaLabel: `All ${result.premises.length} premises required for ${proof}`,
        data: { resultId: result.id, randomOracle },
      })
      for (const premise of result.premises) {
        edges.push({
          id: `${jointId}:${premise}`,
          source: premise,
          target: jointId,
          type: 'implication',
          ariaLabel: `Required premise for ${proof}`,
          data: { path: '', resultId: result.id, part: 'premise', randomOracle },
        })
      }
    }

    edges.push({
      id: result.id,
      source: joint ? jointId : result.premises[0],
      target: result.conclusion,
      type: 'implication',
      label: randomOracle ? `${label} · ROM` : label,
      className: randomOracle ? 'is-random-oracle' : undefined,
      ariaLabel: randomOracle
        ? `Implication proved in the random oracle model by ${label}`
        : `Implication proved by ${label}`,
      data: { path: '', resultId: result.id, part: 'result', randomOracle },
    })
  }

  for (const node of nodes) engine.setNode(node.id, { width: node.width!, height: node.height! })
  for (const edge of edges) {
    engine.setEdge(edge.source, edge.target, { width: 0, height: 0 }, edge.id)
  }
  if (nodes.length) dagre.layout(engine)

  const horizontal = orientation === 'LR'
  for (const node of nodes) {
    const { x, y } = engine.node(node.id)
    node.position = { x: x - node.width! / 2, y: y - node.height! / 2 }
    node.sourcePosition = horizontal ? Position.Right : Position.Bottom
    node.targetPosition = horizontal ? Position.Left : Position.Top
  }
  for (const edge of edges) {
    const { points } = engine.edge(edge.source, edge.target, edge.id)
    const reciprocal = edge.source !== edge.target
      && engine.outEdges(edge.source, edge.target)?.length === 1
      && engine.outEdges(edge.target, edge.source)?.length === 1
    const route = reciprocal
      ? reciprocalRoute(engine.node(edge.source), engine.node(edge.target), horizontal)
      : undefined
    Object.assign(edge.data!, route ?? roundedRoute(points))
  }

  return { nodes, edges }
}
