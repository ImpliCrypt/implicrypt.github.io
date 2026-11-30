import dagre from '@dagrejs/dagre'
import { MarkerType, Position } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import { citationLabel } from './catalog'
import type { Concept } from './catalog'
import type { GraphView, Orientation } from './graph'

type Point = { x: number; y: number }

export type AtlasNode = Node<
  { concept?: Concept; resultId?: string; context?: boolean },
  'concept' | 'and'
>

export type AtlasEdge = Edge<
  { points: Point[]; labelPoint: Point | undefined; resultId: string; part: 'premise' | 'result' },
  'implication'
>

export function layoutGraph(view: GraphView, orientation: Orientation) {
  const engine = new dagre.graphlib.Graph({ multigraph: true })
  engine.setGraph({
    rankdir: orientation,
    nodesep: 36,
    ranksep: 100,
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

    if (joint) {
      nodes.push({
        id: jointId,
        type: 'and',
        position: { x: 0, y: 0 },
        width: 66,
        height: 38,
        ariaLabel: `All ${result.premises.length} premises required for ${label}`,
        data: { resultId: result.id },
      })
      for (const premise of result.premises) {
        edges.push({
          id: `${jointId}:${premise}`,
          source: premise,
          target: jointId,
          type: 'implication',
          ariaLabel: `Required premise for ${label}`,
          data: { points: [], labelPoint: undefined, resultId: result.id, part: 'premise' },
        })
      }
    }

    edges.push({
      id: result.id,
      source: joint ? jointId : result.premises[0],
      target: result.conclusion,
      type: 'implication',
      label,
      ariaLabel: `Implication proved by ${label}`,
      markerEnd: { type: MarkerType.ArrowClosed, width: 17, height: 17, color: '#596882' },
      data: { points: [], labelPoint: undefined, resultId: result.id, part: 'result' },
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
    edge.data!.points = points
    if (edge.label) {
      const middle = (points.length - 1) / 2
      const before = points[Math.floor(middle)]
      const after = points[Math.ceil(middle)]
      edge.data!.labelPoint = { x: (before.x + after.x) / 2, y: (before.y + after.y) / 2 }
    }
  }

  return { nodes, edges }
}
