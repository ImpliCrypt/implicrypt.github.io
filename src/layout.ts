import type { ELK, ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk.bundled.js'
import { Position } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import { citationLabel, isMachineChecked, isRandomOracle } from './catalog'
import type { Concept } from './catalog'
import type { GraphView, Orientation } from './graph'

export type Point = { x: number; y: number }
/** A laid-out box measured from its center. */
type Box = Point & { width: number; height: number }
/** A drawing command of an edge route. Only straight lines and quadratic curves occur. */
export type PathCommand =
  | { type: 'M' | 'L'; to: Point }
  | { type: 'Q'; control: Point; to: Point }
type EdgeRoute = { path: string; commands: PathCommand[]; labelPoint?: Point }

const rankSeparation = 100
const labelledLayerSeparation = 36

// Edge labels render at 12px with 6px × 4px padding, on the canvas and in the exports. Their text width is
// estimated at 7px per character.
export const labelFontSize = 12
export const labelCharacterWidth = 7
export const labelHeight = 22
export const labelPadding: [x: number, y: number] = [6, 4]

/** Random-oracle labels are bolder, to go with their red badge. */
export function labelFontWeight(randomOracle: boolean) {
  return randomOracle ? 760 : 650
}

export type GraphNode = Node<
  { concept?: Concept; resultId?: string; context?: boolean; randomOracle?: boolean; machineChecked?: boolean },
  'concept' | 'and'
>

export type GraphEdge = Edge<
  EdgeRoute & { resultId: string; part: 'premise' | 'result'; randomOracle: boolean; machineChecked: boolean },
  'implication'
>

export type Layout = { nodes: GraphNode[]; edges: GraphEdge[] }

/** How an edge is drawn: a joint premise into an AND node, or a result arrow in either proof model. */
export type EdgeVariant = 'premise' | 'random-oracle' | 'result'

export function edgeVariant(data: GraphEdge['data']): EdgeVariant {
  if (data?.part === 'premise') return 'premise'
  return data?.randomOracle ? 'random-oracle' : 'result'
}

/** Dash pattern of each edge variant in layout pixels. Standard results are solid. */
export const edgeDash: Record<EdgeVariant, string | undefined> = {
  premise: '5 4',
  'random-oracle': '10 4 1 4',
  result: undefined,
}
export const edgeWidth = 1.8

// Names longer than this wrap to a third line at the default size, so they get a smaller font.
const longName = 32

export function isLongName(name: string) {
  return name.length > longName
}

/** Size of a concept node and of an AND node. */
export const conceptSize = { width: 204, height: 70 }
export const andSize = { width: 66, height: 38 }

/** Diameter of the seal that marks a machine-checked result, and its gap to the label text. */
export const sealSize = 14
export const sealGap = 4
/** The check mark inside the seal, in fractions of its radius from the center, with y pointing down. */
export const sealCheck: Point[] = [{ x: -0.42, y: 0.02 }, { x: -0.12, y: 0.32 }, { x: 0.45, y: -0.28 }]

/** The center of a laid-out node. */
export function nodeCenter({ position, width = 0, height = 0 }: GraphNode): Point {
  return { x: position.x + width / 2, y: position.y + height / 2 }
}

/**
 * The label text shown on an edge. Random-oracle results keep a ROM badge even when citation labels are off.
 * Machine-checked results also carry a seal, which `ImplicationEdge` draws next to this text.
 */
export function displayedLabel(edge: GraphEdge, edgeLabels: boolean) {
  return edgeLabels ? edge.label : edgeVariant(edge.data) === 'random-oracle' ? 'ROM' : undefined
}

/** Whether an edge shows the machine-checked seal: only result arrows do, so joint premises stay plain. */
export function showsSeal(edge: GraphEdge) {
  return edge.data?.part === 'result' && edge.data.machineChecked
}

/** The width of an edge label: its padded text, with room for a seal before it, or the seal alone. */
export function labelWidth(text: string | undefined, seal: boolean) {
  if (text === undefined) return sealSize + 6
  return text.length * labelCharacterWidth + labelPadding[0] * 2 + (seal ? sealSize + sealGap : 0)
}

function interpolate(start: Point, end: Point, fraction: number): Point {
  return {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
  }
}

function svgPoint({ x, y }: Point) {
  return `${x} ${y}`
}

/** The SVG path data of a route, as drawn on the canvas and in the SVG export. */
export function toSvgPath(commands: PathCommand[]) {
  return commands.map((command) => command.type === 'Q'
    ? `Q ${svgPoint(command.control)} ${svgPoint(command.to)}`
    : `${command.type} ${svgPoint(command.to)}`).join(' ')
}

function roundedRoute(points: Point[]): EdgeRoute {
  const middle = (points.length - 1) / 2
  let labelPoint = interpolate(points[Math.floor(middle)], points[Math.ceil(middle)], 0.5)
  const commands: PathCommand[] = [{ type: 'M', to: points[0] }]

  for (let index = 1; index < points.length - 1; index++) {
    const [previous, corner, next] = [points[index - 1], points[index], points[index + 1]]
    const incoming = Math.hypot(previous.x - corner.x, previous.y - corner.y)
    const outgoing = Math.hypot(next.x - corner.x, next.y - corner.y)
    const trim = Math.min(36, incoming / 2, outgoing / 2)
    if (trim === 0) continue

    const entry = interpolate(corner, previous, trim / incoming)
    const exit = interpolate(corner, next, trim / outgoing)
    commands.push({ type: 'L', to: entry }, { type: 'Q', control: corner, to: exit })
    if (index === middle) labelPoint = interpolate(interpolate(entry, exit, 0.5), corner, 0.5)
  }

  commands.push({ type: 'L', to: points[points.length - 1] })
  return { path: toSvgPath(commands), commands, labelPoint }
}

function reciprocalRoute(source: Box, target: Box, horizontal: boolean): EdgeRoute | undefined {
  const axis = horizontal ? 'x' : 'y'
  const crossAxis = horizontal ? 'y' : 'x'
  const size = horizontal ? 'width' : 'height'
  const direction = Math.sign(target[axis] - source[axis])
  const start = source[axis] + direction * source[size] / 2
  const end = target[axis] - direction * target[size] / 2
  const gap = (end - start) * direction

  // Keep the entire pair in the clear gap between adjacent layers.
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
  const commands: PathCommand[] = [{ type: 'M', to: point(0, port) }, { type: 'Q', control, to: point(1, port) }]
  // Place citations outside the arc so the curve remains visible with labels on.
  const labelPoint = point(0.5, port + rise + (horizontal ? 23 : 64))
  return { path: toSvgPath(commands), commands, labelPoint }
}

let engine: Promise<ELK> | undefined

// ELK is large, so it loads in its own chunk on the first layout instead of with the graph page.
function elk() {
  engine ??= import('elkjs/lib/elk.bundled.js').then(({ default: Engine }) => new Engine())
  return engine
}

/**
 * Options for ELK Layered, the layer-based algorithm of Schulze, Spönemann and von Hanxleden,
 * "Drawing layered graphs with port constraints" (JVLC 2014).
 */
function layoutOptions(orientation: Orientation, edgeLabels: boolean): Record<string, string> {
  return {
    'elk.algorithm': 'layered',
    'elk.direction': orientation === 'LR' ? 'RIGHT' : 'DOWN',
    'elk.edgeRouting': 'POLYLINE',
    // Break cycles such as owf ↔ prg greedily and settle ties with the node order below, which helps keep
    // the relative order of concepts stable across focus views (Domrös and von Hanxleden 2022).
    'elk.layered.cycleBreaking.strategy': 'GREEDY_MODEL_ORDER',
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
    'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    'elk.layered.crossingMinimization.greedySwitch.type': 'TWO_SIDED',
    'elk.layered.thoroughness': '20',
    'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    'elk.edgeLabels.placement': 'CENTER',
    'elk.spacing.nodeNode': '36',
    // Centered labels get a layer of their own between the nodes they connect, which already widens the gap.
    'elk.layered.spacing.nodeNodeBetweenLayers': String(edgeLabels ? labelledLayerSeparation : rankSeparation),
    'elk.spacing.edgeNode': '24',
    'elk.spacing.edgeEdge': '30',
    'elk.layered.spacing.edgeNodeBetweenLayers': '24',
    'elk.layered.spacing.edgeEdgeBetweenLayers': '16',
    'elk.spacing.edgeLabel': '4',
    'elk.randomSeed': '1',
  }
}

export async function layoutGraph(view: GraphView, orientation: Orientation, edgeLabels = false): Promise<Layout> {
  const horizontal = orientation === 'LR'
  // Assumptions first, then primitives, each in catalog order. ELK uses this order to break ties.
  const ordered = [
    ...view.concepts.filter(({ kind }) => kind === 'assumption'),
    ...view.concepts.filter(({ kind }) => kind !== 'assumption'),
  ]
  const nodes: GraphNode[] = ordered.map((concept) => ({
    id: concept.id,
    type: 'concept',
    position: { x: 0, y: 0 },
    ...conceptSize,
    ariaLabel: `${concept.name}, ${concept.kind}${view.context.has(concept.id) ? ', additional prerequisite' : ''}`,
    data: { concept, context: view.context.has(concept.id) },
  }))
  const edges: GraphEdge[] = []

  for (const result of view.implications) {
    const jointId = `and:${result.id}`
    const joint = result.premises.length > 1
    const label = citationLabel(result)
    const randomOracle = isRandomOracle(result)
    const machineChecked = isMachineChecked(result)
    const proof = `${label}${randomOracle ? ' in the random oracle model' : ''}${machineChecked ? ', machine-checked' : ''}`

    if (joint) {
      nodes.push({
        id: jointId,
        type: 'and',
        position: { x: 0, y: 0 },
        ...andSize,
        ariaLabel: `All ${result.premises.length} premises required for ${proof}`,
        data: { resultId: result.id, randomOracle, machineChecked },
      })
      for (const premise of result.premises) {
        edges.push({
          id: `${jointId}:${premise}`,
          source: premise,
          target: jointId,
          type: 'implication',
          ariaLabel: `Required premise for ${proof}`,
          data: { path: '', commands: [], resultId: result.id, part: 'premise', randomOracle, machineChecked },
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
      ariaLabel: `Implication proved ${randomOracle ? 'in the random oracle model ' : ''}by ${label}`
        + (machineChecked ? ', with a machine-checked proof' : ''),
      data: { path: '', commands: [], resultId: result.id, part: 'result', randomOracle, machineChecked },
    })
  }

  if (!nodes.length) return { nodes, edges }

  // AND nodes take every premise through one port and emit the result from the opposite side,
  // so the joint premises meet at a single point.
  const inputPort = (id: string) => `${id}:in`
  const outputPort = (id: string) => `${id}:out`
  const graph: ElkNode = {
    id: 'root',
    layoutOptions: layoutOptions(orientation, edgeLabels),
    children: nodes.map((node) => ({
      id: node.id,
      width: node.width,
      height: node.height,
      ...(node.type === 'and' && {
        layoutOptions: { 'elk.portConstraints': 'FIXED_SIDE' },
        ports: [
          { id: inputPort(node.id), layoutOptions: { 'elk.port.side': horizontal ? 'WEST' : 'NORTH' } },
          { id: outputPort(node.id), layoutOptions: { 'elk.port.side': horizontal ? 'EAST' : 'SOUTH' } },
        ],
      }),
    })),
    edges: edges.map((edge): ElkExtendedEdge => {
      const label = displayedLabel(edge, edgeLabels)
      const text = typeof label === 'string' ? label : undefined
      const seal = showsSeal(edge)
      return {
        id: edge.id,
        sources: [edge.source.startsWith('and:') ? outputPort(edge.source) : edge.source],
        targets: [edge.target.startsWith('and:') ? inputPort(edge.target) : edge.target],
        labels: text !== undefined || seal
          // ELK skips labels with empty text, so a seal without text gets a placeholder; only its size matters.
          ? [{ text: text ?? 'seal', width: labelWidth(text, seal), height: labelHeight }]
          : undefined,
      }
    }),
  }

  const laidOut = await (await elk()).layout(graph)
  const boxes = new Map((laidOut.children ?? []).map(({ id, x = 0, y = 0, width = 0, height = 0 }) => [
    id,
    { x: x + width / 2, y: y + height / 2, width, height },
  ]))
  const routes = new Map((laidOut.edges ?? []).map((edge) => [edge.id, edge]))

  for (const node of nodes) {
    const { x, y } = boxes.get(node.id)!
    node.position = { x: x - node.width! / 2, y: y - node.height! / 2 }
    node.sourcePosition = horizontal ? Position.Right : Position.Bottom
    node.targetPosition = horizontal ? Position.Left : Position.Top
  }

  const between = (source: string, target: string) =>
    edges.filter((edge) => edge.source === source && edge.target === target).length
  for (const edge of edges) {
    const reciprocal = edge.source !== edge.target
      && between(edge.source, edge.target) === 1
      && between(edge.target, edge.source) === 1
    const route = reciprocal
      ? reciprocalRoute(boxes.get(edge.source)!, boxes.get(edge.target)!, horizontal)
      : undefined
    if (route) {
      Object.assign(edge.data!, route)
      continue
    }

    const { sections = [], labels = [] } = routes.get(edge.id) ?? {}
    const points = sections.flatMap(({ startPoint, bendPoints = [], endPoint }, index) =>
      [...(index === 0 ? [startPoint] : []), ...bendPoints, endPoint])
    // An edge without a route stays undrawn instead of failing the whole layout.
    if (points.length < 2) continue
    Object.assign(edge.data!, roundedRoute(points))
    const [label] = labels
    if (label?.x !== undefined && label.y !== undefined) {
      edge.data!.labelPoint = { x: label.x + (label.width ?? 0) / 2, y: label.y + (label.height ?? 0) / 2 }
    }
  }

  return { nodes, edges }
}
