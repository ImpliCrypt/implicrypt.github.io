import { conceptAcronym, kindLabel } from './catalog'
import type { Concept } from './catalog'
import { displayedLabel, edgeVariant, isLongName, showsSeal } from './layout'
import type { EdgeVariant } from './layout'
import type { GraphEdge } from './layout'

/**
 * Light-theme colors of the graph in sRGB, converted from the oklch tokens in styles.css.
 * Exports always use them: they print well, and SVG editors and LaTeX do not read oklch.
 */
export const palette = {
  ink: '#131e0f',
  textMuted: '#4d5a45',
  surface: '#fdfef8',
  primitive: '#2d6f00',
  primitiveLine: '#519430',
  primitiveFill: '#eefae5',
  assumption: '#7e4f04',
  assumptionLine: '#b38400',
  assumptionFill: '#fef7dd',
  joint: '#273123',
  jointSoft: '#e9eede',
  resultEdge: '#4d5a45',
  rom: '#a8372e',
  romLine: '#c74c41',
  romSoft: '#ffe9e5',
  separation: '#1f5f8f',
  separationLine: '#377db4',
  separationSoft: '#e3f2ff',
  verified: '#2d6f00',
  verifiedInk: '#fbfcf6',
} as const

export interface ExportOptions {
  edgeLabels: boolean
  /** Link to the exported view, recorded in the file. */
  shareUrl: string
}

/** The small line above a concept name: its acronym, its kind or the context note, as on the canvas. */
export function conceptMeta(concept: Concept, context: boolean) {
  const acronym = conceptAcronym(concept)
  if (context) return { text: acronym ? `${acronym} · Also required` : 'Also required', acronym: false }
  if (acronym) return { text: acronym, acronym: true }
  return { text: kindLabel(concept.kind), acronym: false }
}

export function nameFontSize(name: string) {
  return isLongName(name) ? 15 : 17
}

/** Breaks a name into lines that fit the width, estimating glyph widths from the font size. */
export function wrapText(text: string, width: number, fontSize: number) {
  const maxCharacters = Math.max(1, Math.floor(width / (fontSize * 0.5)))
  const lines: string[] = []
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1)
    if (last !== undefined && last.length + 1 + word.length <= maxCharacters) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

/** The colors of a label pill: plain on the surface, or tinted for random-oracle results and separations. */
export function labelColors(variant: EdgeVariant) {
  if (variant === 'random-oracle') return { text: palette.rom, fill: palette.romSoft, stroke: palette.romLine }
  if (variant === 'separation') return { text: palette.separation, fill: palette.separationSoft, stroke: palette.separationLine }
  return { text: palette.textMuted, fill: palette.surface, stroke: undefined }
}

/** What an edge shows at its label point: label text, a seal, or both. */
export function edgeMark(edge: GraphEdge, edgeLabels: boolean) {
  const label = displayedLabel(edge, edgeLabels)
  const text = typeof label === 'string' ? label : undefined
  const seal = showsSeal(edge)
  const point = edge.data?.labelPoint
  if (!point || (text === undefined && !seal)) return undefined
  return { text, seal, point, variant: edgeVariant(edge.data) }
}

/** A file name for the view, such as `implicrypt-owf`. */
export function exportName(focusId: string | undefined) {
  return `implicrypt-${focusId ?? 'graph'}`
}
