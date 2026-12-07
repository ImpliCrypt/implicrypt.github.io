import { Position } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import { citationLabel, concepts, implicationById, implications } from '../../src/catalog'
import type { ConceptKind } from '../../src/catalog'
import { visibleGraph } from '../../src/graph'
import type { GraphView } from '../../src/graph'
import { layoutGraph } from '../../src/layout'

const allKinds: ReadonlySet<ConceptKind> = new Set(['primitive', 'assumption'])
const fullView = visibleGraph(concepts, implications, { kinds: allKinds, direction: 'both', depth: Infinity })

function viewOf(...resultIds: string[]): GraphView {
  const results = resultIds.map((id) => implicationById.get(id)!)
  const used = new Set(results.flatMap(({ premises, conclusion }) => [...premises, conclusion]))
  return { concepts: concepts.filter(({ id }) => used.has(id)), implications: results, context: new Set() }
}

describe('layoutGraph', () => {
  it('draws a single-premise implication as one edge without an AND node', () => {
    const { nodes, edges } = layoutGraph(viewOf('prf-to-prp'), 'LR')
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

  it('routes joint premises through an AND node that shares the proof with all its edges', () => {
    const id = 'ddh-and-uowhf-to-ind-cca2'
    const { nodes, edges } = layoutGraph(viewOf(id), 'LR')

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

  it('marks random-oracle results on every edge and on the AND node', () => {
    const concept = (id: string) => ({ id, name: id, kind: 'primitive' as const, description: id })
    const paper = { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: '§1' }
    const single = { id: 'a-to-c', premises: ['a'], conclusion: 'c', statement: 's', paper, model: 'random-oracle' as const }
    const joint = { ...single, id: 'a-and-b-to-c', premises: ['a', 'b'] }
    const { nodes, edges } = layoutGraph({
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

  it('leaves standard-model results unmarked', () => {
    const [edge] = layoutGraph(viewOf('prf-to-prp'), 'LR').edges
    expect(edge.className).toBeUndefined()
    expect(edge.data?.randomOracle).toBe(false)
    expect(edge.label).not.toMatch(/ROM/)
  })

  it('marks context concepts as additional prerequisites', () => {
    const view = visibleGraph(concepts, implications, {
      kinds: allKinds, focusId: 'uowhf', direction: 'outgoing', depth: Infinity,
    })
    const { nodes } = layoutGraph(view, 'LR')
    const ddh = nodes.find(({ id }) => id === 'ddh')!
    expect(ddh.data.context).toBe(true)
    expect(ddh.ariaLabel).toMatch(/additional prerequisite/)
    expect(nodes.find(({ id }) => id === 'uowhf')?.data.context).toBe(false)
  })

  it.each([
    ['LR', Position.Right, Position.Left],
    ['TB', Position.Bottom, Position.Top],
  ] as const)('positions every node and routes every edge in %s orientation', (orientation, source, target) => {
    const { nodes, edges } = layoutGraph(fullView, orientation)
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

  it('keeps the nodes apart', () => {
    const { nodes } = layoutGraph(fullView, 'LR')
    for (const [index, a] of nodes.entries()) {
      for (const b of nodes.slice(index + 1)) {
        const overlapX = a.position.x < b.position.x + b.width! && b.position.x < a.position.x + a.width!
        const overlapY = a.position.y < b.position.y + b.height! && b.position.y < a.position.y + a.height!
        expect(overlapX && overlapY, `${a.id} overlaps ${b.id}`).toBe(false)
      }
    }
  })

  it('draws the two directions of a reciprocal pair as distinct curves', () => {
    const { edges } = layoutGraph(viewOf('owf-to-prg', 'prg-to-owf'), 'LR')
    const [forward, backward] = ['owf-to-prg', 'prg-to-owf'].map((id) => edges.find((edge) => edge.id === id)!)
    expect(forward.data?.path).toContain(' Q ')
    expect(backward.data?.path).toContain(' Q ')
    expect(forward.data?.path).not.toBe(backward.data?.path)
  })

  it('handles an empty view', () => {
    expect(layoutGraph({ concepts: [], implications: [], context: new Set() }, 'TB')).toEqual({ nodes: [], edges: [] })
  })
})
