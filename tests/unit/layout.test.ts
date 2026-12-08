import { Position } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import { citationLabel, concepts, implicationById, implications } from '../../src/catalog'
import type { ConceptKind } from '../../src/catalog'
import { visibleGraph } from '../../src/graph'
import type { GraphView } from '../../src/graph'
import { displayedLabel, layoutGraph, showsSeal } from '../../src/layout'
import { countCrossings, nodeBox, overlaps, pathPoints } from './geometry'

const allKinds: ReadonlySet<ConceptKind> = new Set(['primitive', 'assumption'])
const fullView = visibleGraph(concepts, implications, { kinds: allKinds, direction: 'both', depth: Infinity })

function viewOf(...resultIds: string[]): GraphView {
  const results = resultIds.map((id) => implicationById.get(id)!)
  const used = new Set(results.flatMap(({ premises, conclusion }) => [...premises, conclusion]))
  return { concepts: concepts.filter(({ id }) => used.has(id)), implications: results, context: new Set() }
}

describe('layoutGraph', () => {
  it('draws a single-premise implication as one edge without an AND node', async () => {
    const { nodes, edges } = await layoutGraph(viewOf('prf-to-prp'), 'LR')
    expect(nodes.map(({ id, type }) => [id, type]).sort()).toEqual([['prf', 'concept'], ['prp', 'concept']])
    expect(edges).toHaveLength(1)
    expect(edges[0]).toMatchObject({
      id: 'prf-to-prp',
      source: 'prf',
      target: 'prp',
      label: citationLabel(implicationById.get('prf-to-prp')!),
      data: { resultId: 'prf-to-prp', part: 'result' },
    })
  })

  it('routes joint premises through an AND node that shares the proof with all its edges', async () => {
    const id = 'ddh-and-uowhf-to-ind-cca2'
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
      concepts: ['a', 'b', 'c'].map(concept), implications: [single, joint], context: new Set(),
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
      concepts: ['a', 'b', 'c'].map(concept), implications: [checked, both, joint], context: new Set(),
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
    const [plain] = (await layoutGraph(viewOf('prf-to-prp'), 'LR')).edges
    expect(plain.data?.machineChecked).toBe(false)
    expect(showsSeal(plain)).toBe(false)
  })

  it('leaves standard-model results unmarked', async () => {
    const [edge] = (await layoutGraph(viewOf('prf-to-prp'), 'LR')).edges
    expect(edge.className).toBeUndefined()
    expect(edge.data?.randomOracle).toBe(false)
    expect(edge.label).not.toMatch(/ROM/)
  })

  it('marks context concepts as additional prerequisites', async () => {
    const view = visibleGraph(concepts, implications, {
      kinds: allKinds, focusId: 'uowhf', direction: 'outgoing', depth: Infinity,
    })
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
    const id = 'ddh-and-uowhf-to-ind-cca2'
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
    const { edges } = await layoutGraph(viewOf('owf-to-prg', 'prg-to-owf'), 'LR')
    const [forward, backward] = ['owf-to-prg', 'prg-to-owf'].map((id) => edges.find((edge) => edge.id === id)!)
    expect(forward.data?.path).toContain(' Q ')
    expect(backward.data?.path).toContain(' Q ')
    expect(forward.data?.path).not.toBe(backward.data?.path)
  })

  it('handles an empty view', async () => {
    expect(await layoutGraph({ concepts: [], implications: [], context: new Set() }, 'TB')).toEqual({ nodes: [], edges: [] })
  })
})
