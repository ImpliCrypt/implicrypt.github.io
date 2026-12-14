// Small catalog records for tests that build their own graphs. They take no catalog, so any test can use them.
import type { Concept, ConceptKind, Paper } from '../src/model'

/** A concept named after its ID in capitals, such as `A` for `a`. */
export function testConcept(id: string, kind: ConceptKind = 'primitive'): Concept {
  return { id, name: id.toUpperCase(), kind, description: `Concept ${id}` }
}

/** A paper by Ada Lovelace from 2000, cited as `Lovelace 2000`. */
export function testPaper(changes: Partial<Paper> = {}): Paper {
  return { title: 'Paper', authors: ['Ada Lovelace'], year: 2000, url: 'https://example.org', locator: 'Theorem 1', ...changes }
}
