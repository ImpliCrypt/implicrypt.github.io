import { describe, expect, it } from 'vitest'
import {
  citationLabel, conceptById, concepts, implicationById, implications, isSeparation, reductionLabel, separationById,
  separations,
} from '../../src/catalog'
import type { Implication } from '../../src/catalog'

function withAuthors(...authors: string[]): Implication {
  return {
    id: 'example',
    premises: ['owf'],
    conclusion: 'prg',
    statement: 'Example',
    paper: { title: 'Paper', authors, year: 1999, url: 'https://example.org', locator: 'Section 1' },
  }
}

describe('citationLabel', () => {
  it('uses the surname of a single author', () => {
    expect(citationLabel(withAuthors('Oded Regev'))).toBe('Regev 1999')
  })

  it('abbreviates multiple authors', () => {
    expect(citationLabel(withAuthors('Ronald Cramer', 'Victor Shoup'))).toBe('Cramer et al. 1999')
  })

  it('ignores surrounding and repeated whitespace', () => {
    expect(citationLabel(withAuthors('  Johan   Håstad '))).toBe('Håstad 1999')
  })
})

describe('bundled catalog', () => {
  it('loads every concept, implication and separation record', () => {
    expect(concepts.length).toBe(Object.keys(import.meta.glob('../../data/concepts/*.json')).length)
    expect(implications.length).toBe(Object.keys(import.meta.glob('../../data/implications/*.json')).length)
    expect(separations.length).toBe(Object.keys(import.meta.glob('../../data/separations/*.json')).length)
    expect(separations.length).toBeGreaterThan(0)
  })

  it('sorts concepts by name, and implications and separations by ID', () => {
    const names = concepts.map(({ name }) => name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
    for (const results of [implications, separations]) {
      const ids = results.map(({ id }) => id)
      expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b)))
    }
  })

  it('indexes every record by an ID unique across concepts, implications and separations', () => {
    expect(conceptById.size).toBe(concepts.length)
    expect(implicationById.size).toBe(implications.length)
    expect(separationById.size).toBe(separations.length)
    for (const concept of concepts) expect(conceptById.get(concept.id)).toBe(concept)
    for (const result of implications) expect(implicationById.get(result.id)).toBe(result)
    for (const result of separations) expect(separationById.get(result.id)).toBe(result)
    const ids = [...concepts, ...implications, ...separations].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('tells separations from implications', () => {
    for (const result of implications) expect(isSeparation(result)).toBe(false)
    for (const result of separations) {
      expect(isSeparation(result)).toBe(true)
      expect(reductionLabel(result.reduction)).toMatch(/^(Fully black-box|Semi-black-box|Relativizing)$/)
    }
  })

  it('references only known concepts', () => {
    for (const { id, premises, conclusion } of [...implications, ...separations]) {
      for (const reference of [...premises, conclusion]) {
        expect(conceptById.has(reference), `${id} references ${reference}`).toBe(true)
      }
    }
  })

  it('gives every assumption, and no primitive, a quantum status', () => {
    for (const { id, kind, quantum } of concepts) {
      if (kind === 'assumption') expect(quantum, id).toMatch(/^(broken-by-shor|believed-secure)$/)
      else expect(quantum, id).toBeUndefined()
    }
  })

  it('produces a citation label for every implication and separation', () => {
    for (const result of [...implications, ...separations]) expect(citationLabel(result)).toMatch(/^\S+( et al\.)? \d+$/)
  })
})
