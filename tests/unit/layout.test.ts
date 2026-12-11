import { Position } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import { citationLabel, concepts, implicationById, implications, separations } from '../../src/catalog'
import type { Separation } from '../../src/catalog'
import { visibleGraph } from '../../src/graph'
import {
  displayedLabel, edgeVariant, layoutGraph, nodeCenter, showsSeal, showsStrike, strikeEnds, strikeLength,
} from '../../src/layout'
import type { Layout } from '../../src/layout'
import { allSettings } from '../views'
import { countCrossings, nodeBox, overlaps, pathPoints } from './geometry'
import { viewOf } from './views'

const fullView = visibleGraph(concepts, implications, allSettings)
const separatedView = visibleGraph(concepts, implications, allSettings, separations)

/** The distance from a point to the closest point of an SVG path. */
function distanceToPath(path: string, { x, y }: { x: number; y: number }) {
  const points = pathPoints(path)
  let best = Infinity
  for (let index = 1; index < points.length; index++) {
    const [a, b] = [points[index - 1], points[index]]
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, Math.hypot(a.x + t * dx - x, a.y + t * dy - y))
  }
  return best
}

describe('layoutGraph', () => {
  it('draws a single-premise implication as one edge without an AND node', async () => {
    const { nodes, edges } = await layoutGraph(viewOf('prf-to-prp-luby-1988'), 'LR')
    expect(nodes.map(({ id, type }) => [id, type]).sort()).toEqual([['prf', 'concept'], ['prp', 'concept']])
    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({
      id: 'prf-to-prp-luby-1988',
      source: 'prf',
      target: 'prp',
      label: citationLabel(implicationById.get('prf-to-prp-luby-1988')!),
      data: { resultId: 'prf-to-prp-luby-1988', part: 'result' },
    })
  })

  it('routes joint premises through an AND node that shares the proof with all its edges', async () => {
    const id = 'ddh-and-uowhf-to-ind-cca2-pke-cramer-1998'
    const { nodes, edges } = await layoutGraph(viewOf(id), 'LR')

    const and = nodes.find((node) => node.type === 'and')
    expect(and).toMatchObject({ id: `and:${id}`, data: { resultId: id } })
    expect(and?.ariaLabel).toMatch(/All 2 premises required/)

    expect(edges.map(({ id, source, target, data }) => ({ id, source, target, part: data?.part })).sort(
      (a, b) => a.id.localeCompare(b.id),
    )).toEqual([
      { id: `and:${id}:ddh`, source: 'ddh', target: `and:${id}`, part: 'premise' },
      { id: `and:${id}:uowhf`, source: 'uowhf', target: `and:${id}`, part: 'premise' },
      { id, source: `and:${id}`, target: 'ind-cca2-pke', part: 'result' },
    ])
    for (const edge of edges) expect(edge.data?.resultId).toBe(id)
  })

  it('marks random-oracle results on every edge and on the AND node', async () => {
    const concept = (id: string) => ({ id, name: id, kind: 'primitive' as const, description: id })
    const paper = { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: '§1' }
    const single = { id: 'a-to-c', premises: ['a'], conclusion: 'c', statement: 's', paper, model: 'random-oracle' as const }
    const joint = { ...single, id: 'a-and-b-to-c', premises: ['a', 'b'] }
    const { nodes, edges } = await layoutGraph({
      concepts: ['a', 'b', 'c'].map(concept), implications: [single, joint], separations: [], context: new Set(),
    }, 'LR')

    const result = edges.find(({ id }) => id === single.id)!
    expect(result).toMatchObject({
      label: 'Lovelace 2000 · ROM',
      className: 'is-random-oracle',
      data: { randomOracle: true, part: 'result' },
    })
    expect(result.ariaLabel).toMatch(/random oracle model/)
    expect(nodes.find(({ id }) => id === `and:${joint.id}`)?.data.randomOracle).toBe(true)
    for (const edge of edges) expect(edge.data?.randomOracle).toBe(true)
  })

  it('marks machine-checked result arrows with a seal that keeps room even without label text', async () => {
    const concept = (id: string) => ({ id, name: id, kind: 'primitive' as const, description: id })
    const paper = { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: '§1' }
    const mechanization = { tool: 'EasyCrypt' as const, paper }
    const checked = { id: 'a-to-c', premises: ['a'], conclusion: 'c', statement: 's', paper, mechanization }
    const both = { ...checked, id: 'b-to-c', premises: ['b'], model: 'random-oracle' as const }
    const joint = { ...checked, id: 'a-and-b-to-c', premises: ['a', 'b'] }
    const { nodes, edges } = await layoutGraph({
      concepts: ['a', 'b', 'c'].map(concept), implications: [checked, both, joint], separations: [], context: new Set(),
    }, 'LR')
    const byId = (id: string) => edges.find((edge) => edge.id === id)!

    expect(byId(checked.id)).toMatchObject({ label: 'Lovelace 2000', data: { machineChecked: true } })
    expect(byId(checked.id).ariaLabel).toMatch(/machine-checked proof/)
    expect(byId(both.id).label).toBe('Lovelace 2000 · ROM')
    expect(displayedLabel(byId(checked.id), false)).toBeUndefined()
    expect(displayedLabel(byId(both.id), false)).toBe('ROM')
    // The seal is placed like a label, so the arrow gets a label point even when no text is shown.
    const point = byId(checked.id).data!.labelPoint!
    const [source, target] = ['a', 'c'].map((id) => nodes.find((node) => node.id === id)!)
    expect(point.x).toBeGreaterThan(source.position.x + source.width!)
    expect(point.x).toBeLessThan(target.position.x)
    expect(showsSeal(byId(joint.id))).toBe(true)
    expect(showsSeal(byId(`and:${joint.id}:a`))).toBe(false)
    expect(nodes.find(({ id }) => id === `and:${joint.id}`)?.data.machineChecked).toBe(true)
  })

  it('leaves results without a machine-checked proof unsealed', async () => {
    const [plain] = (await layoutGraph(viewOf('prf-to-prp-luby-1988'), 'LR')).edges
    expect(plain.data?.machineChecked).toBe(false)
    expect(showsSeal(plain)).toBe(false)
  })

  it('leaves standard-model results unmarked', async () => {
    const [edge] = (await layoutGraph(viewOf('prf-to-prp-luby-1988'), 'LR')).edges
    expect(edge.className).toBeUndefined()
    expect(edge.data?.randomOracle).toBe(false)
    expect(edge.label).not.toMatch(/ROM/)
  })

  it('marks context concepts as additional prerequisites', async () => {
    const view = visibleGraph(concepts, implications, { ...allSettings, focusId: 'uowhf', direction: 'outgoing' })
    const { nodes } = await layoutGraph(view, 'LR')
    const ddh = nodes.find(({ id }) => id === 'ddh')!
    expect(ddh.data.context).toBe(true)
    expect(ddh.ariaLabel).toMatch(/additional prerequisite/)
    expect(nodes.find(({ id }) => id === 'uowhf')?.data.context).toBe(false)
  })

  it.each([
    ['LR', Position.Right, Position.Left],
    ['TB', Position.Bottom, Position.Top],
  ] as const)('positions every node and routes every edge in %s orientation', async (orientation, source, target) => {
    const { nodes, edges } = await layoutGraph(fullView, orientation)
    expect(nodes).toHaveLength(fullView.concepts.length + fullView.implications.filter(
      ({ premises }) => premises.length > 1,
    ).length)

    for (const node of nodes) {
      expect(Number.isFinite(node.position.x) && Number.isFinite(node.position.y)).toBe(true)
      expect(node.sourcePosition).toBe(source)
      expect(node.targetPosition).toBe(target)
    }
    for (const edge of edges) expect(edge.data?.path).toMatch(/^M -?\d/)
  })

  it('keeps the nodes apart', async () => {
    const { nodes } = await layoutGraph(fullView, 'LR')
    for (const [index, a] of nodes.entries()) {
      for (const b of nodes.slice(index + 1)) {
        expect(overlaps(nodeBox(a), nodeBox(b)), `${a.id} overlaps ${b.id}`).toBe(false)
      }
    }
  })

  it.each(['LR', 'TB'] as const)('keeps citation labels off the nodes in %s orientation', async (orientation) => {
    const { nodes, edges } = await layoutGraph(fullView, orientation, true)
    for (const edge of edges.filter(({ data }) => data?.part === 'result')) {
      const text = String(edge.label)
      const { x, y } = edge.data!.labelPoint!
      // A slightly narrower box than the rendered label, so the check tolerates the width estimate.
      const label = { x: x - text.length * 3, y: y - 8, width: text.length * 6, height: 16 }
      for (const node of nodes) {
        expect(overlaps(label, nodeBox(node)), `${edge.id} label covers ${node.id}`).toBe(false)
      }
    }
  })

  it('brings the joint premises into the AND node at a single point', async () => {
    const id = 'ddh-and-uowhf-to-ind-cca2-pke-cramer-1998'
    for (const orientation of ['LR', 'TB'] as const) {
      const { edges } = await layoutGraph(fullView, orientation)
      const ends = edges.filter(({ target }) => target === `and:${id}`).map(({ data }) => pathPoints(data!.path).at(-1))
      expect(ends).toHaveLength(2)
      expect(ends[1]).toEqual(ends[0])
    }
  })

  // Dagre drew 20 (LR) and 22 (TB) crossing pairs for the full catalog before the move to ELK Layered.
  it.each(['LR', 'TB'] as const)('keeps edge crossings low in %s orientation', async (orientation) => {
    for (const edgeLabels of [false, true]) {
      const { edges } = await layoutGraph(fullView, orientation, edgeLabels)
      expect(countCrossings(edges)).toBeLessThanOrEqual(6)
    }
  })

  it('lays out the same view identically every time', async () => {
    const [first, second] = await Promise.all([layoutGraph(fullView, 'LR', true), layoutGraph(fullView, 'LR', true)])
    expect(second).toEqual(first)
  })

  it('draws the two directions of a reciprocal pair as distinct curves', async () => {
    const { edges } = await layoutGraph(viewOf('owf-to-prg-hastad-1999', 'prg-to-owf-goldreich-2005'), 'LR')
    const [forward, backward] = ['owf-to-prg-hastad-1999', 'prg-to-owf-goldreich-2005'].map((id) => edges.find((edge) => edge.id === id)!)
    expect(forward.data?.path).toContain(' Q ')
    expect(backward.data?.path).toContain(' Q ')
    expect(forward.data?.path).not.toBe(backward.data?.path)
  })

  it('handles an empty view', async () => {
    expect(await layoutGraph({ concepts: [], implications: [], separations: [], context: new Set() }, 'TB'))
      .toEqual({ nodes: [], edges: [] })
  })
})

describe('layoutGraph with separations', () => {
  it.each([false, true])('draws a separation as a struck arrow on its route, with citation labels %s', async (labels) => {
    const id = 'owf-not-to-crhf-simon-1998'
    const { nodes, edges } = await layoutGraph(viewOf(id), 'LR', labels)
    expect(nodes.map(({ id: nodeId }) => nodeId).sort()).toEqual(['crhf', 'owf'])
    expect(edges).toHaveLength(1)
    const [edge] = edges
    const separation = viewOf(id).separations[0]
    expect(edge).toMatchObject({
      id,
      source: 'owf',
      target: 'crhf',
      label: `${citationLabel(separation)} · Relativizing`,
      className: 'is-separation',
      data: { resultId: id, part: 'result', separation: true, randomOracle: false, machineChecked: false },
    })
    expect(edge.ariaLabel).toMatch(/^Separation shown by .*, ruling out relativizing reductions$/)
    expect(edgeVariant(edge.data)).toBe('separation')
    expect(showsStrike(edge)).toBe(true)
    expect(showsSeal(edge)).toBe(false)
    expect(displayedLabel(edge, false)).toBeUndefined()

    // The bar sits on the route, crossing it, whether or not the label is beside it.
    const strike = edge.data!.strike!
    expect(distanceToPath(edge.data!.path, strike)).toBeLessThan(0.5)
    const [start, end] = strikeEnds(strike)
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeCloseTo(strikeLength)
    expect(distanceToPath(edge.data!.path, start)).toBeGreaterThan(strikeLength / 3)
  })

  it('routes the premises of a joint separation through an AND node marked as a separation', async () => {
    const concept = (conceptId: string) => ({ id: conceptId, name: conceptId, kind: 'primitive' as const, description: conceptId })
    const paper = { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: '§1' }
    const joint: Separation = {
      id: 'a-and-b-not-to-c', premises: ['a', 'b'], conclusion: 'c', statement: 's', reduction: 'relativizing', paper,
    }
    const { nodes, edges } = await layoutGraph({
      concepts: ['a', 'b', 'c'].map(concept), implications: [], separations: [joint], context: new Set(),
    }, 'LR')
    expect(nodes.find(({ id }) => id === `and:${joint.id}`)?.data).toMatchObject({ resultId: joint.id, separation: true })
    expect(edges.map(({ id, data }) => [id, data?.part, edgeVariant(data)]).sort()).toEqual([
      ['a-and-b-not-to-c', 'result', 'separation'],
      ['and:a-and-b-not-to-c:a', 'premise', 'premise'],
      ['and:a-and-b-not-to-c:b', 'premise', 'premise'],
    ])
    expect(edges.find(({ id }) => id === joint.id)?.label).toBe('Lovelace 2000 · Relativizing')
    expect(edges.filter(showsStrike).map(({ id }) => id)).toEqual([joint.id])
  })

  it('draws an implication and the separation in the opposite direction as distinct curves', async () => {
    const pair = ['trapdoor-permutation-to-ind-cpa-pke-goldreich-2005', 'ind-cpa-pke-not-to-trapdoor-permutation-gertner-2001']
    const { edges } = await layoutGraph(viewOf(...pair), 'LR')
    const [forward, backward] = pair.map((id) => edges.find((edge) => edge.id === id)!)
    expect(forward.data?.path).toContain(' Q ')
    expect(backward.data?.path).toContain(' Q ')
    expect(forward.data?.path).not.toBe(backward.data?.path)
    expect(distanceToPath(backward.data!.path, backward.data!.strike!)).toBeLessThan(0.5)
  })

  it.each(['LR', 'TB'] as const)('keeps the nodes apart and the crossings low in %s orientation', async (orientation) => {
    for (const edgeLabels of [false, true]) {
      const { nodes, edges } = await layoutGraph(separatedView, orientation, edgeLabels)
      for (const [index, a] of nodes.entries()) {
        for (const b of nodes.slice(index + 1)) {
          expect(overlaps(nodeBox(a), nodeBox(b)), `${a.id} overlaps ${b.id}`).toBe(false)
        }
      }
      expect(countCrossings(edges)).toBeLessThanOrEqual(8)
    }
  })

  it.each(['LR', 'TB'] as const)('keeps every implication pointing the same way in %s orientation', async (orientation) => {
    const axis = orientation === 'LR' ? 'x' : 'y'
    const directions = ({ nodes, edges }: Layout) => new Map(edges
      .filter(({ data }) => data?.part === 'result' && !data.separation)
      .map(({ id, source, target }) => {
        const [from, to] = [source, target].map((nodeId) => nodeCenter(nodes.find((node) => node.id === nodeId)!))
        return [id, to[axis] > from[axis]]
      }))
    const layouts = await Promise.all([fullView, separatedView].map((view) => layoutGraph(view, orientation)))
    expect(directions(layouts[1])).toEqual(directions(layouts[0]))
  })
})
