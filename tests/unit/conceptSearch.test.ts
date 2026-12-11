import { describe, expect, it } from 'vitest'
import { conceptById } from '../../src/catalog'
import { conceptMatches, conceptOption, namesConcept, normalizeSearch } from '../../src/conceptSearch'

const concept = (id: string) => conceptById.get(id)!

describe('conceptMatches', () => {
  it('matches the name and the aliases, ignoring case', () => {
    expect(conceptMatches(concept('owf'), 'one-way')).toBe(true)
    expect(conceptMatches(concept('owf'), 'owf')).toBe(true)
    expect(conceptMatches(concept('owf'), 'permutation')).toBe(false)
  })

  it('folds diacritics and dash variants', () => {
    expect(normalizeSearch('Diffie–Hellman')).toBe('diffie-hellman')
    expect(conceptMatches(concept('ddh'), 'diffie-hellman')).toBe(true)
  })

  it('needs every word, in any order', () => {
    expect(conceptMatches(concept('ddh'), 'hellman decisional')).toBe(true)
    expect(conceptMatches(concept('ddh'), 'decisional bilinear')).toBe(false)
  })

  it('matches every concept when the search is empty', () => {
    expect(conceptMatches(concept('prg'), '  ')).toBe(true)
  })
})

describe('conceptOption', () => {
  it('adds the acronym when the concept has one', () => {
    expect(conceptOption(concept('owf'))).toBe('One-way functions (OWF)')
    expect(conceptOption(concept('factoring'))).toBe('Integer factorization')
  })
})

describe('namesConcept', () => {
  it('accepts the ID, the name, the label or an alias, but not part of one', () => {
    for (const text of ['owf', 'One-way functions', 'one-way functions (owf)', 'OWF']) {
      expect(namesConcept(concept('owf'), text)).toBe(true)
    }
    expect(namesConcept(concept('owf'), 'one-way')).toBe(false)
    expect(namesConcept(concept('owf'), '')).toBe(false)
  })
})
