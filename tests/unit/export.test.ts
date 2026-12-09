import { describe, expect, it } from 'vitest'
import { concepts, implicationById, implications } from '../../src/catalog'
import type { ConceptKind } from '../../src/catalog'
import { layoutToSvg } from '../../src/exportSvg'
import { wrapText } from '../../src/exportStyle'
import { layoutToTikz, tikzPath } from '../../src/exportTikz'
import { visibleGraph } from '../../src/graph'
import type { GraphView } from '../../src/graph'
import { layoutGraph } from '../../src/layout'

const allKinds: ReadonlySet<ConceptKind> = new Set(['primitive', 'assumption'])
const shareUrl = 'https://implicrypt.example/#/graph?labels=1'

function viewOf(...resultIds: string[]): GraphView {
  const results = resultIds.map((id) => implicationById.get(id)!)
  const used = new Set(results.flatMap(({ premises, conclusion }) => [...premises, conclusion]))
  return { concepts: concepts.filter(({ id }) => used.has(id)), implications: results, context: new Set() }
}

function parseSvg(svg: string) {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml')
  expect(document.querySelector('parsererror')).toBeNull()
  return document
}

describe('SVG export', () => {
  it('draws every concept, AND node and result of the full graph as plain SVG', async () => {
    const view = visibleGraph(concepts, implications, { kinds: allKinds, direction: 'both', depth: Infinity })
    const layout = await layoutGraph(view, 'LR', true)
    const svg = parseSvg(layoutToSvg(layout, { edgeLabels: true, shareUrl }))

    const ids = [...svg.querySelectorAll('.nodes > g')].map((node) => node.getAttribute('data-id'))
    expect(ids).toEqual(layout.nodes.map(({ id }) => id))
    expect(ids).toContain('and:ddh-and-uowhf-to-ind-cca2')
    expect(svg.querySelectorAll('.edges path')).toHaveLength(layout.edges.length)
    expect(svg.querySelector('foreignObject')).toBeNull()
    expect(svg.querySelector('desc')?.textContent).toContain(shareUrl)
    // Colors are plain sRGB, since SVG editors and LaTeX converters do not read oklch or CSS variables.
    expect(svg.documentElement.outerHTML).not.toMatch(/oklch|var\(/)
  })

  it('marks random-oracle results and machine-checked proofs', async () => {
    const layout = await layoutGraph(viewOf('bdh-to-ibe', 'ddh-and-uowhf-to-ind-cca2'), 'LR')
    const svg = parseSvg(layoutToSvg(layout, { edgeLabels: false, shareUrl }))

    expect(svg.querySelector('[data-id="bdh-to-ibe"]')?.getAttribute('marker-end')).toBe('url(#arrow-rom)')
    expect(svg.querySelector('[data-id="ddh-and-uowhf-to-ind-cca2"]')?.getAttribute('marker-end')).toBe('url(#arrow)')
    expect(svg.querySelector('[data-id="and:ddh-and-uowhf-to-ind-cca2:ddh"]')?.getAttribute('stroke-dasharray')).toBe('5 4')
    const labels = svg.querySelector('.labels')!
    expect(labels.textContent).toBe('ROM')
    // The machine-checked result shows only its seal when citation labels are off.
    expect(labels.querySelectorAll('circle')).toHaveLength(1)
  })

  it('wraps concept names to the node width', () => {
    const name = 'Indistinguishability under adaptive chosen-ciphertext attack'
    const lines = wrapText(name, 180, 15)
    expect(lines.join(' ')).toBe(name)
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) expect(line.length * 15 * 0.5).toBeLessThanOrEqual(180)
  })
})

describe('TikZ export', () => {
  it('turns quadratic curves into the equivalent cubic curves', () => {
    expect(tikzPath([
      { type: 'M', to: { x: 0, y: 0 } },
      { type: 'L', to: { x: 30, y: 0 } },
      { type: 'Q', control: { x: 60, y: 0 }, to: { x: 60, y: 30 } },
    ])).toBe('(0,0) -- (30,0) .. controls (50,0) and (60,10) .. (60,30)')
  })

  it('writes a standalone document with a picture that can be copied into a paper', async () => {
    const layout = await layoutGraph(viewOf('bdh-to-ibe', 'ddh-and-uowhf-to-ind-cca2'), 'TB', true)
    const tex = layoutToTikz(layout, { edgeLabels: true, shareUrl })

    expect(tex).toMatch(/^% ImpliCrypt implication graph\n% https:\/\/implicrypt\.example/)
    expect(tex).toContain('\\documentclass[tikz, border=4pt]{standalone}')
    const picture = tex.slice(tex.indexOf('% --- begin ImpliCrypt figure ---'), tex.indexOf('% --- end ImpliCrypt figure ---'))
    expect(picture).toMatch(/\\begin\{tikzpicture\}[\s\S]*\\end\{tikzpicture\}/)
    expect(picture).toContain('\\definecolor{icprimitive}{HTML}{')
    expect(picture.match(/\\draw\[(?:result|premise)/g)).toHaveLength(layout.edges.length)
    expect(picture).toContain('\\node[andnode] at')
    expect(picture).toContain('\\draw[result, romresult]')
    expect(picture).toContain('{\\footnotesize\\bfseries\\color{icassumption}DDH}\\\\Decisional Diffie--Hellman}')
    expect(picture).toMatch(/\\node\[citation\] \(label\d+\) at [^{]+\{\\hspace\*\{9pt\}Cramer et al\.\\ 1998\};/)
    expect(picture).toContain('{seal};')
    // Braces must balance, or LaTeX stops at the first unclosed group.
    let depth = 0
    for (const character of picture.replace(/\\[{}]/g, '')) {
      if (character === '{') depth++
      if (character === '}') depth--
      expect(depth).toBeGreaterThanOrEqual(0)
    }
    expect(depth).toBe(0)
  })
})
