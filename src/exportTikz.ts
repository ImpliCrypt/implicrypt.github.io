import { escapeLatex } from './latex'
import {
  andSize, andVariant, conceptSize, edgeDash, edgeVariant, edgeWidth, isLongName, labelPadding, nodeCenter, sealCheck, sealGap,
  sealSize, strikeEnds,
} from './layout'
import type { AndVariant, EdgeVariant, GraphEdge, GraphNode, Layout, PathCommand, Point } from './layout'
import { conceptMeta, edgeMark, palette } from './exportStyle'
import type { ExportOptions } from './exportStyle'

// One layout pixel is half a point, so the 17px concept names match \small in a 10pt document.
const unit = 0.5

function number(value: number) {
  return String(Math.round(value * 10) / 10)
}

function coordinate({ x, y }: Point) {
  return `(${number(x)},${number(y)})`
}

function points(pixels: number) {
  return `${number(pixels * unit)}pt`
}

/** A TikZ dash pattern for an SVG dash array in layout pixels, such as `5 4`. */
function dashPattern(dash: string) {
  return dash.split(' ').map((length, index) => `${index % 2 ? 'off' : 'on'} ${points(Number(length))}`).join(' ')
}

/** A TikZ path for a route. Quadratic curves become the equivalent cubic curves. */
export function tikzPath(commands: PathCommand[]) {
  let current: Point | undefined
  let path = ''
  for (const command of commands) {
    if (command.type !== 'Q') path += command.type === 'M' ? coordinate(command.to) : ` -- ${coordinate(command.to)}`
    else {
      const start = current ?? command.to
      const { control, to } = command
      const first = { x: start.x + (2 / 3) * (control.x - start.x), y: start.y + (2 / 3) * (control.y - start.y) }
      const second = { x: to.x + (2 / 3) * (control.x - to.x), y: to.y + (2 / 3) * (control.y - to.y) }
      path += ` .. controls ${coordinate(first)} and ${coordinate(second)} .. ${coordinate(to)}`
    }
    current = command.to
  }
  return path
}

/** Escapes label text and keeps the space after "et al." from stretching like a sentence end. */
function labelText(text: string) {
  return escapeLatex(text).replace(/al\. /g, 'al.\\ ')
}

function conceptNode(node: GraphNode) {
  const concept = node.data.concept!
  const context = node.data.context === true
  const meta = conceptMeta(concept, context)
  const style = [concept.kind, ...(context ? ['context'] : [])].join(', ')
  const metaColor = concept.kind === 'assumption' ? 'icassumption' : 'icprimitive'
  const metaFont = meta.acronym ? '\\footnotesize' : '\\scriptsize'
  const name = escapeLatex(concept.name)
  const nameFont = isLongName(concept.name) ? '\\footnotesize' : ''
  return `  \\node[${style}] at ${coordinate(nodeCenter(node))} {{${metaFont}\\bfseries\\color{${metaColor}}${escapeLatex(meta.text)}}\\\\`
    + `${nameFont ? `{${nameFont} ${name}}` : name}}; % ${node.id}`
}

const andStyle: Record<AndVariant, string> = { separation: ', separationand', 'random-oracle': ', romand', joint: '' }

function andNode(node: GraphNode) {
  const style = andStyle[andVariant(node.data)]
  return `  \\node[andnode${style}] at ${coordinate(nodeCenter(node))} {AND};`
}

const edgeStyle: Record<EdgeVariant, string> = {
  premise: 'premise',
  'random-oracle': 'result, romresult',
  result: 'result',
  separation: 'result, separation',
}

function edgePath(edge: GraphEdge) {
  const { data } = edge
  if (!data?.commands.length) return undefined
  const path = `  \\draw[${edgeStyle[edgeVariant(data)]}] ${tikzPath(data.commands)}; % ${edge.id}`
  if (!data.strike) return path
  const [start, end] = strikeEnds(data.strike)
  return `${path}\n  \\draw[strike] ${coordinate(start)} -- ${coordinate(end)};`
}

function edgeLabel(edge: GraphEdge, edgeLabels: boolean, index: number) {
  const mark = edgeMark(edge, edgeLabels)
  if (!mark) return undefined
  const { text, seal, point, variant } = mark
  if (text === undefined) return `  \\pic at ${coordinate(point)} {sealring};`

  const style = variant === 'random-oracle' ? 'romcitation' : variant === 'separation' ? 'separationcitation' : 'citation'
  if (!seal) return `  \\node[${style}] at ${coordinate(point)} {${labelText(text)}};`
  // The seal goes in a gap at the start of the label, as on the canvas.
  const name = `label${index}`
  return `  \\node[${style}] (${name}) at ${coordinate(point)} {\\hspace*{${points(sealSize + sealGap)}}${labelText(text)}};\n`
    + `  \\pic at ([xshift=${points(labelPadding[0] + sealSize / 2)}]${name}.west) {seal};`
}

function color(name: string, hex: string) {
  return `\\definecolor{${name}}{HTML}{${hex.slice(1).toUpperCase()}}`
}

/** Draws a laid-out view as a standalone LaTeX document with a TikZ picture that can be copied into a paper. */
export function layoutToTikz(layout: Layout, { edgeLabels, shareUrl }: ExportOptions) {
  const r = sealSize * unit / 2
  const { width: conceptWidth, height: conceptHeight } = conceptSize
  const picture = [
    `\\begin{tikzpicture}[x=${unit}pt, y=-${unit}pt, font=\\sffamily,`,
    `  primitive/.style={draw=icprimitiveline, fill=icprimitivefill, line width=0.75pt, rounded corners=6pt,`,
    `    text=icink, align=left, text width=${points(conceptWidth - 24)}, inner xsep=${points(12)},`,
    `    minimum width=${points(conceptWidth)}, minimum height=${points(conceptHeight)}, font=\\sffamily\\small,
    execute at begin node={\\hyphenpenalty=10000\\exhyphenpenalty=10000}},`,
    `  assumption/.style={primitive, draw=icassumptionline, fill=icassumptionfill},`,
    `  context/.style={dashed},`,
    `  andnode/.style={draw=icjoint, fill=icjointsoft, text=icjoint, line width=0.75pt, rounded corners=${points(andSize.height / 2)},`,
    `    minimum width=${points(andSize.width)}, minimum height=${points(andSize.height)}, inner sep=0pt, font=\\sffamily\\scriptsize\\bfseries},`,
    `  result/.style={draw=icresult, line width=${points(edgeWidth)}, line cap=round, -{Straight Barb[length=3pt, width=5pt]}},`,
    `  premise/.style={draw=icjoint, line width=${points(edgeWidth)}, line cap=round, dash pattern=${dashPattern(edgeDash.premise!)}},`,
    `  citation/.style={fill=icsurface, fill opacity=0.96, text opacity=1, text=ictextmuted, rounded corners=2pt,`,
    `    inner xsep=3pt, inner ysep=2pt, font=\\sffamily\\scriptsize\\bfseries},`,
    `  romresult/.style={draw=icromline, dash pattern=${dashPattern(edgeDash['random-oracle']!)}},`,
    `  romand/.style={draw=icromline},`,
    `  romcitation/.style={citation, draw=icromline, line width=0.5pt, fill=icromsoft, fill opacity=1, text=icrom},`,
    `  separation/.style={draw=icseparationline, dash pattern=${dashPattern(edgeDash.separation!)}},`,
    `  separationand/.style={draw=icseparationline},`,
    `  separationcitation/.style={citation, draw=icseparationline, line width=0.5pt, fill=icseparationsoft, fill opacity=1,`,
    `    text=icseparation},`,
    `  strike/.style={draw=icseparationline, line width=${points(2.2)}, line cap=round},`,
    `  seal/.pic={`,
    `    \\fill[icverified] (0,0) circle (${number(r)}pt);`,
    `    \\draw[icverifiedink, line width=0.8pt, line cap=round, line join=round]`,
    // Pics draw in points with y pointing up, so the check mark flips vertically.
    `      ${sealCheck.map(({ x, y }) => `(${number(x * r)}pt,${number(-y * r)}pt)`).join(' -- ')};},`,
    `  sealring/.pic={\\fill[icsurface] (0,0) circle (${number(r + 1.25)}pt); \\pic {seal};},`,
    `]`,
    color('icink', palette.ink),
    color('ictextmuted', palette.textMuted),
    color('icsurface', palette.surface),
    color('icprimitive', palette.primitive),
    color('icprimitiveline', palette.primitiveLine),
    color('icprimitivefill', palette.primitiveFill),
    color('icassumption', palette.assumption),
    color('icassumptionline', palette.assumptionLine),
    color('icassumptionfill', palette.assumptionFill),
    color('icjoint', palette.joint),
    color('icjointsoft', palette.jointSoft),
    color('icresult', palette.resultEdge),
    color('icrom', palette.rom),
    color('icromline', palette.romLine),
    color('icromsoft', palette.romSoft),
    color('icseparation', palette.separation),
    color('icseparationline', palette.separationLine),
    color('icseparationsoft', palette.separationSoft),
    color('icverified', palette.verified),
    color('icverifiedink', palette.verifiedInk),
    ...layout.edges.map(edgePath),
    ...layout.nodes.map((node) => node.type === 'and' ? andNode(node) : conceptNode(node)),
    ...layout.edges.map((edge, index) => edgeLabel(edge, edgeLabels, index)),
    `\\end{tikzpicture}`,
  ].filter((line) => line !== undefined)

  return [
    '% ImpliCrypt implication graph',
    `% ${shareUrl}`,
    '%',
    '% Compile this file with pdfLaTeX, or copy the picture between the markers into a paper.',
    '% The picture needs \\usepackage{tikz} and \\usetikzlibrary{arrows.meta}.',
    '\\documentclass[tikz, border=4pt]{standalone}',
    '\\usetikzlibrary{arrows.meta}',
    '\\begin{document}',
    '% --- begin ImpliCrypt figure ---',
    ...picture,
    '% --- end ImpliCrypt figure ---',
    '\\end{document}',
    '',
  ].join('\n')
}
