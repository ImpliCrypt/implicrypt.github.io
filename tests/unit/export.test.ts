import { describe, expect, it } from 'vitest'
import { concepts, implications } from '../../src/catalog'
import { layoutToSvg } from '../../src/exportSvg'
import { wrapText } from '../../src/exportStyle'
import { layoutToTikz, tikzPath } from '../../src/exportTikz'
import { visibleGraph } from '../../src/graph'
import { layoutGraph } from '../../src/layout'
import { allSettings } from '../views'
import { viewOf } from './catalogViews'

const shareUrl = 'https://implicrypt.example/#/graph?labels=1'

function parseSvg(svg: string) {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml')
  expect(document.querySelector('parsererror')).toBeNull()
  return document
}

describe('SVG export', () => {
  it('draws every concept, AND node and result of the full graph as plain SVG', async () => {
    const view = visibleGraph(concepts, implications, allSettings)
    const layout = await layoutGraph(view, 'LR', true)
    const svg = parseSvg(layoutToSvg(layout, { edgeLabels: true, shareUrl }))

    const ids = [...svg.querySelectorAll('.nodes > g')].map((node) => node.getAttribute('data-id'))
    expect(ids).toEqual(layout.nodes.map(({ id }) => id))
    expect(ids).toContain('and:ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
    expect(svg.querySelectorAll('.edges path')).toHaveLength(layout.edges.length)
    expect(svg.querySelector('foreignObject')).toBeNull()
    expect(svg.querySelector('desc')?.textContent).toContain(shareUrl)
    // Colors are plain sRGB, since SVG editors and LaTeX converters do not read oklch or CSS variables.
    expect(svg.documentElement.outerHTML).not.toMatch(/oklch|var\(/)
  })

  it('marks random-oracle results and machine-checked proofs', async () => {
    const layout = await layoutGraph(viewOf('bdh-to-ibe-boneh-2003', 'ddh-and-uowhf-to-ind-cca2-pke-cramer-1998'), 'LR')
    const svg = parseSvg(layoutToSvg(layout, { edgeLabels: false, shareUrl }))

    expect(svg.querySelector('[data-id="bdh-to-ibe-boneh-2003"]')?.getAttribute('marker-end')).toBe('url(#arrow-rom)')
    expect(svg.querySelector('[data-id="ddh-and-uowhf-to-ind-cca2-pke-cramer-1998"]')?.getAttribute('marker-end')).toBe('url(#arrow)')
    expect(svg.querySelector('[data-id="and:ddh-and-uowhf-to-ind-cca2-pke-cramer-1998:ddh"]')?.getAttribute('stroke-dasharray')).toBe('5 4')
    const labels = svg.querySelector('.labels')!
    expect(labels.textContent).toBe('ROM')
    // The machine-checked result shows only its seal when citation labels are off.
    expect(labels.querySelectorAll('circle')).toHaveLength(1)
  })

  it('draws separations as dashed, struck arrows with their own marker and label colors', async () => {
    const id = 'owf-not-to-crhf-simon-1998'
    for (const edgeLabels of [false, true]) {
      const layout = await layoutGraph(viewOf(id, 'owf-to-prg-hastad-1999'), 'LR', edgeLabels)
      const svg = parseSvg(layoutToSvg(layout, { edgeLabels, shareUrl }))
      const arrow = svg.querySelector(`[data-id="${id}"]`)!
      expect(arrow.getAttribute('marker-end')).toBe('url(#arrow-separation)')
      expect(arrow.getAttribute('stroke-dasharray')).toBe('8 5')
      expect(svg.querySelector('#arrow-separation')).not.toBeNull()
      // The bar follows the arrow in the edges group.
      expect(arrow.nextElementSibling?.getAttribute('d')).toMatch(/^M [\d.-]+ [\d.-]+ L [\d.-]+ [\d.-]+$/)
      expect(svg.querySelector('desc')?.textContent).toContain('3 concepts and 1 results, with 1 separations')
      const labels = svg.querySelector('.labels')!
      expect(labels.textContent).toBe(edgeLabels ? 'Håstad et al. 1999Simon 1998 · Relativizing' : '')
    }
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
  it('draws separations with their own style and a bar', async () => {
    const layout = await layoutGraph(viewOf('owf-not-to-crhf-simon-1998'), 'LR', true)
    const picture = layoutToTikz(layout, { edgeLabels: true, shareUrl })
    expect(picture).toContain('\\definecolor{icseparationline}{HTML}{')
    expect(picture).toMatch(/\\draw\[result, separation\] [^\n]+; % owf-not-to-crhf-simon-1998\n  \\draw\[strike\] \([\d.-]+,[\d.-]+\) -- \([\d.-]+,[\d.-]+\);/)
    expect(picture).toContain('\\node[separationcitation] at')
    expect(picture).toContain('Simon 1998 · Relativizing')
  })

  it('turns quadratic curves into the equivalent cubic curves', () => {
    expect(tikzPath([
      { type: 'M', to: { x: 0, y: 0 } },
      { type: 'L', to: { x: 30, y: 0 } },
      { type: 'Q', control: { x: 60, y: 0 }, to: { x: 60, y: 30 } },
    ])).toBe('(0,0) -- (30,0) .. controls (50,0) and (60,10) .. (60,30)')
  })

  it('writes a standalone document with a picture that can be copied into a paper', async () => {
    const layout = await layoutGraph(viewOf('bdh-to-ibe-boneh-2003', 'ddh-and-uowhf-to-ind-cca2-pke-cramer-1998'), 'TB', true)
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
    expect(picture).not.toContain('\\draw[strike]')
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
