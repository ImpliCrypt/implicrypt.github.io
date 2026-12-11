import { describe, expect, it } from 'vitest'
import {
  concepts as catalogConcepts, implications as catalogImplications, separations as catalogSeparations,
} from '../../src/catalog'
import type { Concept, ConceptKind, Implication, Separation } from '../../src/catalog'
import { visibleGraph } from '../../src/graph'
import type { GraphView, ViewSettings } from '../../src/graph'
import { allSettings } from '../views'

function concept(id: string, kind: ConceptKind = 'primitive'): Concept {
  return { id, name: id.toUpperCase(), kind, description: `Concept ${id}` }
}

function implication(premises: string[], conclusion: string): Implication {
  return {
    id: `${premises.join('-and-')}-to-${conclusion}`,
    premises,
    conclusion,
    statement: `${premises.join(' and ')} imply ${conclusion}`,
    paper: { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: 'Theorem 1' },
  }
}

function separation(premises: string[], conclusion: string): Separation {
  return {
    id: `${premises.join('-and-')}-not-to-${conclusion}`,
    premises,
    conclusion,
    statement: `${premises.join(' and ')} do not imply ${conclusion}`,
    reduction: 'fully-black-box',
    paper: { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: 'Theorem 2' },
  }
}

// a → b ⇄ c, b ∧ d → e → f, with a and f as assumptions.
const concepts = [
  concept('a', 'assumption'), concept('b'), concept('c'), concept('d'), concept('e'), concept('f', 'assumption'),
]
const implications = [
  implication(['a'], 'b'),
  implication(['b'], 'c'),
  implication(['c'], 'b'),
  implication(['b', 'd'], 'e'),
  implication(['e'], 'f'),
]
function view(settings: Partial<ViewSettings> = {}) {
  return visibleGraph(concepts, implications, { ...allSettings, ...settings })
}

function ids(graph: GraphView) {
  return {
    concepts: graph.concepts.map(({ id }) => id).sort(),
    implications: graph.implications.map(({ id }) => id).sort(),
    context: [...graph.context].sort(),
  }
}

describe('visibleGraph without focus', () => {
  it('shows every concept and implication when all kinds are enabled', () => {
    expect(ids(view())).toEqual({
      concepts: ['a', 'b', 'c', 'd', 'e', 'f'],
      implications: ['a-to-b', 'b-and-d-to-e', 'b-to-c', 'c-to-b', 'e-to-f'],
      context: [],
    })
  })

  it('hides implications whose premise or conclusion is filtered out', () => {
    expect(ids(view({ kinds: new Set(['primitive']) }))).toEqual({
      concepts: ['b', 'c', 'd', 'e'],
      implications: ['b-and-d-to-e', 'b-to-c', 'c-to-b'],
      context: [],
    })
  })

  it('hides a joint implication when any one of its premises is filtered out', () => {
    const joint = [concept('x', 'assumption'), concept('y'), concept('z')]
    const graph = visibleGraph(joint, [implication(['x', 'y'], 'z')], {
      kinds: new Set(['primitive']), direction: 'both', depth: Infinity,
    })
    expect(ids(graph)).toEqual({ concepts: ['y', 'z'], implications: [], context: [] })
  })

  it('hides random-oracle results only when they are excluded', () => {
    const rom = { ...implication(['b', 'd'], 'e'), model: 'random-oracle' as const }
    const results = implications.map((result) => (result.id === rom.id ? rom : result))
    const settings = allSettings
    expect(ids(visibleGraph(concepts, results, settings)).implications).toContain(rom.id)
    expect(ids(visibleGraph(concepts, results, { ...settings, randomOracle: true })).implications).toContain(rom.id)

    const standard = visibleGraph(concepts, results, { ...settings, randomOracle: false })
    expect(ids(standard).implications).toEqual(['a-to-b', 'b-to-c', 'c-to-b', 'e-to-f'])
    expect(ids(standard).concepts).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    // Focus does not traverse through a hidden random-oracle result.
    expect(ids(visibleGraph(concepts, results, { ...settings, randomOracle: false, focusId: 'e', direction: 'incoming' })))
      .toEqual({ concepts: ['e'], implications: [], context: [] })
  })

  it('hides quantum-vulnerable assumptions and the results that use them only when they are excluded', () => {
    const quantum = concepts.map((entry) => (entry.id === 'a'
      ? { ...entry, quantum: 'broken-by-shor' as const }
      : entry.id === 'f' ? { ...entry, quantum: 'believed-secure' as const } : entry))
    const settings = allSettings
    expect(ids(visibleGraph(quantum, implications, settings))).toEqual(ids(view()))
    expect(ids(visibleGraph(quantum, implications, { ...settings, quantumBroken: true }))).toEqual(ids(view()))

    // Only the broken assumption and its result go: the primitive it implies stays.
    expect(ids(visibleGraph(quantum, implications, { ...settings, quantumBroken: false }))).toEqual({
      concepts: ['b', 'c', 'd', 'e', 'f'],
      implications: ['b-and-d-to-e', 'b-to-c', 'c-to-b', 'e-to-f'],
      context: [],
    })
    // A hidden focus falls back to the full view.
    expect(ids(visibleGraph(quantum, implications, { ...settings, quantumBroken: false, focusId: 'a' })))
      .toEqual(ids(visibleGraph(quantum, implications, { ...settings, quantumBroken: false })))
  })

  it('returns an empty view when no kind is enabled', () => {
    expect(ids(view({ kinds: new Set() }))).toEqual({ concepts: [], implications: [], context: [] })
  })

  it('falls back to the full view when the focus is hidden or unknown', () => {
    const primitives = new Set<ConceptKind>(['primitive'])
    expect(ids(view({ kinds: primitives, focusId: 'a' }))).toEqual(ids(view({ kinds: primitives })))
    expect(ids(view({ focusId: 'missing' }))).toEqual(ids(view()))
  })
})

describe('visibleGraph with focus', () => {
  it('limits outgoing traversal to the requested depth', () => {
    expect(ids(view({ focusId: 'a', direction: 'outgoing', depth: 1 }))).toEqual({
      concepts: ['a', 'b'],
      implications: ['a-to-b'],
      context: [],
    })
  })

  it('shows the other premises of a joint implication as context in outgoing focus', () => {
    expect(ids(view({ focusId: 'a', direction: 'outgoing', depth: 2 }))).toEqual({
      concepts: ['a', 'b', 'c', 'd', 'e'],
      implications: ['a-to-b', 'b-and-d-to-e', 'b-to-c'],
      context: ['d'],
    })
  })

  it('traverses through conclusions without a depth limit', () => {
    expect(ids(view({ focusId: 'a', direction: 'outgoing' }))).toEqual({
      concepts: ['a', 'b', 'c', 'd', 'e', 'f'],
      implications: ['a-to-b', 'b-and-d-to-e', 'b-to-c', 'c-to-b', 'e-to-f'],
      context: ['d'],
    })
  })

  it('visits every premise of a joint implication in incoming focus', () => {
    expect(ids(view({ focusId: 'e', direction: 'incoming', depth: 1 }))).toEqual({
      concepts: ['b', 'd', 'e'],
      implications: ['b-and-d-to-e'],
      context: [],
    })
    expect(ids(view({ focusId: 'e', direction: 'incoming' }))).toEqual({
      concepts: ['a', 'b', 'c', 'd', 'e'],
      implications: ['a-to-b', 'b-and-d-to-e', 'b-to-c', 'c-to-b'],
      context: [],
    })
  })

  it('combines both directions and never marks a visited concept as context', () => {
    expect(ids(view({ focusId: 'b', direction: 'both', depth: 1 }))).toEqual({
      concepts: ['a', 'b', 'c', 'd', 'e'],
      implications: ['a-to-b', 'b-and-d-to-e', 'b-to-c', 'c-to-b'],
      context: ['d'],
    })
    expect(ids(view({ focusId: 'd', direction: 'both', depth: 1 }))).toEqual({
      concepts: ['b', 'd', 'e'],
      implications: ['b-and-d-to-e'],
      context: ['b'],
    })
  })

  it('terminates on cycles and keeps both directions of the cycle', () => {
    expect(ids(view({ focusId: 'c', direction: 'outgoing' }))).toEqual({
      concepts: ['b', 'c', 'd', 'e', 'f'],
      implications: ['b-and-d-to-e', 'b-to-c', 'c-to-b', 'e-to-f'],
      context: ['d'],
    })
  })
})

describe('visibleGraph with separations', () => {
  // The graph above with g → i and the separations b ↛ g, g ↛ f, e ↛ c, h ↛ b and b ∧ d ↛ i, where h is an
  // assumption.
  const extended = [...concepts, concept('g'), concept('h', 'assumption'), concept('i')]
  const linked = [...implications, implication(['g'], 'i')]
  const separations = [
    separation(['b'], 'g'), separation(['g'], 'f'), separation(['e'], 'c'), separation(['h'], 'b'), separation(['b', 'd'], 'i'),
  ]
  function separated(settings: Partial<ViewSettings> = {}, concepts = extended) {
    const graph = visibleGraph(concepts, linked, { ...allSettings, ...settings }, separations)
    return { ...ids(graph), separations: graph.separations.map(({ id }) => id).sort() }
  }
  const all = ['b-and-d-not-to-i', 'b-not-to-g', 'e-not-to-c', 'g-not-to-f', 'h-not-to-b']

  it('shows every separation in the full view, and none when they are switched off', () => {
    expect(separated().separations).toEqual(all)
    expect(separated({ separations: true }).separations).toEqual(all)
    const hidden = separated({ separations: false })
    expect(hidden.separations).toEqual([])
    expect(hidden.concepts).toEqual(separated().concepts)
    expect(hidden.implications).toEqual(separated().implications)
  })

  it('hides a separation when a display setting hides one of its concepts', () => {
    expect(separated({ kinds: new Set(['primitive']) }).separations).toEqual(['b-and-d-not-to-i', 'b-not-to-g', 'e-not-to-c'])
    const quantum = extended.map((entry) => entry.id === 'h' ? { ...entry, quantum: 'broken-by-shor' as const } : entry)
    expect(separated({ quantumBroken: false }, quantum).separations).not.toContain('h-not-to-b')
    expect(separated({ quantumBroken: true }, quantum).separations).toContain('h-not-to-b')
  })

  it('adds the conclusion of a separation from the focus in outgoing focus without following it', () => {
    expect(separated({ focusId: 'b', direction: 'outgoing' })).toEqual({
      // g → i is not followed, since only a separation reaches g, and g ↛ f is left out for the same reason.
      concepts: ['b', 'c', 'd', 'e', 'f', 'g', 'i'],
      implications: ['b-and-d-to-e', 'b-to-c', 'c-to-b', 'e-to-f'],
      context: ['d'],
      // e ↛ c joins two concepts that the implications already reach.
      separations: ['b-and-d-not-to-i', 'b-not-to-g', 'e-not-to-c'],
    })
  })

  it('adds the premises of a separation into the focus in incoming focus', () => {
    expect(separated({ focusId: 'b', direction: 'incoming' })).toEqual({
      concepts: ['a', 'b', 'c', 'h'],
      implications: ['a-to-b', 'b-to-c', 'c-to-b'],
      context: [],
      separations: ['h-not-to-b'],
    })
  })

  it('shows the other premises of a joint separation from the focus as context', () => {
    expect(separated({ focusId: 'd', direction: 'outgoing', depth: 1 })).toEqual({
      concepts: ['b', 'd', 'e', 'i'],
      implications: ['b-and-d-to-e'],
      context: ['b'],
      separations: ['b-and-d-not-to-i'],
    })
  })

  it('combines both directions around the focus', () => {
    expect(separated({ focusId: 'b', direction: 'both', depth: 1 }).separations)
      .toEqual(['b-and-d-not-to-i', 'b-not-to-g', 'e-not-to-c', 'h-not-to-b'])
  })
})

describe('visibleGraph on the bundled catalog', () => {
  const settings = allSettings

  it('shows DDH as an additional prerequisite when focusing on UOWHF outgoing', () => {
    const graph = visibleGraph(catalogConcepts, catalogImplications, {
      ...settings, focusId: 'uowhf', direction: 'outgoing',
    })
    expect(graph.context).toEqual(new Set(['ddh']))
    expect(graph.implications.map(({ id }) => id)).toContain('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
    expect(graph.concepts.map(({ id }) => id)).toEqual(expect.arrayContaining(['ddh', 'uowhf', 'ind-cca2-pke']))
  })

  it('keeps only post-quantum assumptions and their results when quantum-vulnerable ones are hidden', () => {
    const graph = visibleGraph(catalogConcepts, catalogImplications, { ...settings, direction: 'both', quantumBroken: false })
    const conceptIds = graph.concepts.map(({ id }) => id)
    const resultIds = graph.implications.map(({ id }) => id)
    expect(graph.concepts.filter(({ kind }) => kind === 'assumption').map(({ id }) => id)).toEqual(['decisional-lwe'])
    expect(conceptIds).toEqual(expect.arrayContaining(['owf', 'uowhf', 'ind-cca2-pke']))
    expect(resultIds).toEqual(expect.arrayContaining(['decisional-lwe-to-leveled-fhe-brakerski-2011', 'owf-to-prg-hastad-1999']))
    expect(resultIds).not.toContain('ddh-to-prf-naor-2004')
    expect(resultIds).not.toContain('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')

    // UOWHF no longer leads to IND-CCA2 through DDH, so DDH is not shown as context.
    const focused = visibleGraph(catalogConcepts, catalogImplications, {
      ...settings, focusId: 'uowhf', direction: 'outgoing', quantumBroken: false,
    })
    expect(focused.context).toEqual(new Set())
    expect(focused.implications.map(({ id }) => id)).not.toContain('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
  })

  it('shows the separations from OWF in outgoing focus', () => {
    const graph = visibleGraph(catalogConcepts, catalogImplications, {
      ...settings, focusId: 'owf', direction: 'outgoing',
    }, catalogSeparations)
    expect(graph.separations.map(({ id }) => id)).toContain('owf-not-to-crhf-simon-1998')
    expect(graph.concepts.map(({ id }) => id)).toContain('crhf')
  })

  it('includes both directions of the OWF ⇄ PRG equivalence', () => {
    const graph = visibleGraph(catalogConcepts, catalogImplications, {
      ...settings, focusId: 'owf', direction: 'both', depth: 1,
    })
    expect(graph.implications.map(({ id }) => id)).toEqual(expect.arrayContaining(['owf-to-prg-hastad-1999', 'prg-to-owf-goldreich-2005']))
  })
})
