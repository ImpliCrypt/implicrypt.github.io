import {
  andVariant, edgeDash, edgeVariant, edgeWidth, labelCharacterWidth, labelFontSize, labelFontWeight, labelHeight, labelPadding,
  labelWidth, sealCheck, sealGap, sealSize, strikeEnds, tintedLabel, toSvgPath,
} from './layout'
import type { AndVariant, EdgeVariant, GraphEdge, GraphNode, Layout, Point } from './layout'
import { conceptMeta, edgeMark, labelColors, nameFontSize, palette, wrapText } from './exportStyle'
import type { ExportOptions } from './exportStyle'

const fontFamily = "Lato, 'Helvetica Neue', Helvetica, Arial, sans-serif"
const margin = 16

function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
}

function number(value: number) {
  return String(Math.round(value * 100) / 100)
}

function attributes(values: Record<string, string | number | undefined>) {
  return Object.entries(values)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ` ${name}="${typeof value === 'number' ? number(value) : escapeXml(value!)}"`)
    .join('')
}

function element(name: string, values: Record<string, string | number | undefined>, children?: string) {
  return children === undefined ? `<${name}${attributes(values)}/>` : `<${name}${attributes(values)}>${children}</${name}>`
}

/** The check seal of `Seal` in Seal.tsx, centered on a point. */
function seal({ x, y }: Point, ring: boolean) {
  const r = sealSize / 2
  return element('g', { transform: `translate(${number(x)} ${number(y)})` }, [
    element('circle', {
      r, fill: palette.verified,
      stroke: ring ? palette.surface : undefined, 'stroke-width': ring ? 2.5 : undefined, 'paint-order': ring ? 'stroke' : undefined,
    }),
    element('path', {
      d: sealCheck.map(({ x: dx, y: dy }, index) => `${index ? 'L' : 'M'} ${number(dx * r)} ${number(dy * r)}`).join(' '),
      fill: 'none', stroke: palette.verifiedInk, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }),
  ].join(''))
}

function conceptNode(node: GraphNode) {
  const concept = node.data.concept!
  const context = node.data.context === true
  const assumption = concept.kind === 'assumption'
  const { x, y } = node.position
  const width = node.width!
  const height = node.height!
  const meta = conceptMeta(concept, context)
  const metaSize = meta.acronym ? 15 : 12
  const nameSize = nameFontSize(concept.name)
  const lineHeight = nameSize * 1.12
  const lines = wrapText(concept.name, width - 24, nameSize)
  const top = y + (height - (metaSize + 4 + lines.length * lineHeight)) / 2
  const metaColor = assumption ? palette.assumption : palette.primitive
  const markColor = assumption ? palette.assumptionLine : palette.primitiveLine
  const markCenter = { x: x + 12 + 4.5, y: top + metaSize / 2 }
  const mark = assumption
    ? element('rect', {
      x: markCenter.x - 4, y: markCenter.y - 4, width: 8, height: 8, rx: 2, fill: markColor,
      transform: `rotate(45 ${number(markCenter.x)} ${number(markCenter.y)})`,
    })
    : element('circle', { cx: markCenter.x, cy: markCenter.y, r: 4.5, fill: markColor })

  return element('g', { 'data-id': node.id }, [
    element('rect', {
      x: x + 0.75, y: y + 0.75, width: width - 1.5, height: height - 1.5, rx: 12,
      fill: assumption ? palette.assumptionFill : palette.primitiveFill,
      stroke: markColor, 'stroke-width': 1.5, 'stroke-dasharray': context ? '6 4' : undefined,
    }),
    mark,
    element('text', {
      x: x + 12 + 9 + 6, y: top + metaSize * 0.82, fill: metaColor, 'font-size': metaSize,
      'font-weight': meta.acronym ? 760 : 680,
    }, escapeXml(meta.text)),
    element('text', { x: x + 12, fill: palette.ink, 'font-size': nameSize, 'font-weight': 620 }, lines.map((line, index) =>
      element('tspan', { x: x + 12, y: top + metaSize + 4 + index * lineHeight + nameSize * 0.86 }, escapeXml(line))).join('')),
  ].join(''))
}

const andStroke: Record<AndVariant, string> = {
  separation: palette.separationLine,
  'random-oracle': palette.romLine,
  joint: palette.joint,
}

function andNode(node: GraphNode) {
  const { x, y } = node.position
  const width = node.width!
  const height = node.height!
  const stroke = andStroke[andVariant(node.data)]
  return element('g', { 'data-id': node.id }, [
    element('rect', {
      x: x + 0.75, y: y + 0.75, width: width - 1.5, height: height - 1.5, rx: (height - 1.5) / 2,
      fill: palette.jointSoft, stroke, 'stroke-width': 1.5,
    }),
    element('text', {
      x: x + width / 2, y: y + height / 2 + 5, 'text-anchor': 'middle', fill: palette.joint,
      'font-size': 14, 'font-weight': 760, 'letter-spacing': 0.7,
    }, 'AND'),
  ].join(''))
}

const edgeStroke: Record<EdgeVariant, string> = {
  premise: palette.joint,
  'random-oracle': palette.romLine,
  result: palette.resultEdge,
  separation: palette.separationLine,
}

/** Arrowhead markers of the result arrows. Joint premises end at their AND node without one. */
const arrowMarkers = { result: 'arrow', 'random-oracle': 'arrow-rom', separation: 'arrow-separation' } as const

function edgePath(edge: GraphEdge) {
  const { data } = edge
  if (!data?.commands.length) return ''
  const variant = edgeVariant(data)
  return element('path', {
    'data-id': edge.id,
    d: toSvgPath(data.commands),
    fill: 'none',
    stroke: edgeStroke[variant],
    'stroke-width': edgeWidth,
    'stroke-linecap': 'round',
    'stroke-dasharray': edgeDash[variant],
    'marker-end': variant === 'premise' ? undefined : `url(#${arrowMarkers[variant]})`,
  })
}

/** The bar across a separation arrow, as `Strike` in Strike.tsx draws it. */
function edgeStrike(edge: GraphEdge) {
  const strike = edge.data?.strike
  if (!strike) return ''
  const [start, end] = strikeEnds(strike)
  return element('path', {
    d: `M ${number(start.x)} ${number(start.y)} L ${number(end.x)} ${number(end.y)}`,
    stroke: palette.separationLine, 'stroke-width': 2.2, 'stroke-linecap': 'round',
  })
}

function edgeLabel(edge: GraphEdge, edgeLabels: boolean) {
  const mark = edgeMark(edge, edgeLabels)
  if (!mark) return ''
  const { text, seal: sealed, point, variant } = mark
  if (text === undefined) return seal(point, true)

  const [paddingX] = labelPadding
  const textWidth = text.length * labelCharacterWidth
  const width = labelWidth(text, sealed)
  const left = point.x - width / 2
  const tinted = tintedLabel(variant)
  const colors = labelColors(variant)
  return element('g', {}, [
    element('rect', {
      x: left, y: point.y - labelHeight / 2, width, height: labelHeight, rx: 4,
      fill: colors.fill,
      'fill-opacity': tinted ? undefined : 0.96,
      stroke: colors.stroke,
      'stroke-width': tinted ? 1 : undefined,
    }),
    sealed ? seal({ x: left + paddingX + sealSize / 2, y: point.y }, false) : '',
    element('text', {
      x: left + paddingX + (sealed ? sealSize + sealGap : 0), y: point.y + 4.2,
      fill: colors.text, 'font-size': labelFontSize,
      'font-weight': labelFontWeight(tinted),
      textLength: textWidth, lengthAdjust: 'spacingAndGlyphs',
    }, escapeXml(text)),
  ].join(''))
}

function arrowMarker(id: string, color: string) {
  return element('marker', {
    id, viewBox: '-10 -10 20 20', refX: 0, refY: 0, markerWidth: 24, markerHeight: 24,
    markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse',
  }, element('polyline', {
    points: '-5,-4 0,0 -5,4', fill: 'none', stroke: color, 'stroke-width': 1.5,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  }))
}

/** The extent of everything drawn: nodes, routes, which may bend outside the nodes, and labels. */
function bounds({ nodes, edges }: Layout) {
  const points: Point[] = []
  for (const { position, width = 0, height = 0 } of nodes) {
    points.push(position, { x: position.x + width, y: position.y + height })
  }
  for (const { data } of edges) {
    for (const command of data?.commands ?? []) points.push(command.to, ...(command.type === 'Q' ? [command.control] : []))
    if (data?.labelPoint) {
      const { x, y } = data.labelPoint
      points.push({ x: x - 120, y: y - labelHeight }, { x: x + 120, y: y + labelHeight })
    }
  }
  const xs = points.map(({ x }) => x)
  const ys = points.map(({ y }) => y)
  const minX = Math.min(...xs) - margin
  const minY = Math.min(...ys) - margin
  return { x: minX, y: minY, width: Math.max(...xs) + margin - minX, height: Math.max(...ys) + margin - minY }
}

/** Draws a laid-out view as a standalone SVG document, without HTML or external resources. */
export function layoutToSvg(layout: Layout, { edgeLabels, shareUrl }: ExportOptions) {
  const box = bounds(layout)
  const concepts = layout.nodes.filter(({ type }) => type === 'concept').length
  const results = layout.edges.filter(({ data }) => data?.part === 'result' && !data.separation).length
  const separations = layout.edges.filter(({ data }) => data?.part === 'result' && data.separation).length
  const counts = `${concepts} concepts and ${results} results${separations ? `, with ${separations} separations` : ''}`
  return `<?xml version="1.0" encoding="UTF-8"?>\n${element('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `${number(box.x)} ${number(box.y)} ${number(box.width)} ${number(box.height)}`,
    width: box.width,
    height: box.height,
    'font-family': fontFamily,
  }, [
    '',
    element('title', {}, 'ImpliCrypt implication graph'),
    element('desc', {}, escapeXml(`${counts}. Exported from ${shareUrl}`)),
    element('defs', {}, arrowMarker(arrowMarkers.result, edgeStroke.result)
      + arrowMarker(arrowMarkers['random-oracle'], edgeStroke['random-oracle'])
      + arrowMarker(arrowMarkers.separation, edgeStroke.separation)),
    element('g', { class: 'edges' }, layout.edges.map((edge) => edgePath(edge) + edgeStrike(edge)).join('')),
    element('g', { class: 'nodes' }, layout.nodes.map((node) => node.type === 'and' ? andNode(node) : conceptNode(node)).join('\n')),
    element('g', { class: 'labels' }, layout.edges.map((edge) => edgeLabel(edge, edgeLabels)).join('')),
    '',
  ].join('\n'))}\n`
}
