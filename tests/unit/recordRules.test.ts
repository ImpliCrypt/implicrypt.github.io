import { describe, expect, it } from 'vitest'
import conceptSchema from '../../data/schema/concept.schema.json'
import implicationSchema from '../../data/schema/implication.schema.json'
import separationSchema from '../../data/schema/separation.schema.json'
import {
  doiPattern, idPattern, isPaperUrl, pagesPattern, paperTypes, proofTools, reductionClasses, resultId, uniqueResultId,
} from '../../src/recordRules'

const { $defs: defs, properties } = implicationSchema
// `RegExp` escapes slashes in its source, so compare the schema patterns in the same form.
const source = (pattern: string) => new RegExp(pattern).source

describe('record rules', () => {
  it('match the patterns of the JSON schemas', () => {
    expect(idPattern.source).toBe(source(defs.id.pattern))
    expect(idPattern.source).toBe(source(conceptSchema.properties.id.pattern))
    expect(doiPattern.source).toBe(source(defs.paper.properties.doi.pattern))
    expect(pagesPattern.source).toBe(source(defs.paper.properties.pages.pattern))
  })

  it('list the entry types and proof assistants of the implication schema', () => {
    expect(paperTypes).toEqual(defs.paper.properties.type.enum)
    expect(proofTools).toEqual(properties.mechanization.properties.tool.enum)
  })

  it('list the reduction classes of the separation schema, which shares the definitions of the implication schema', () => {
    expect(reductionClasses).toEqual(separationSchema.properties.reduction.enum)
    // The schemas cannot reference each other, so the validator can compile each one alone. They must not drift.
    expect(separationSchema.$defs).toEqual(defs)
    for (const key of ['id', 'premises', 'conclusion', 'statement', 'paper'] as const) {
      expect(separationSchema.properties[key]).toEqual(properties[key])
    }
  })

  it('accept HTTPS links without credentials only', () => {
    expect(isPaperUrl('https://eprint.iacr.org/2005/187')).toBe(true)
    expect(isPaperUrl('http://eprint.iacr.org/2005/187')).toBe(false)
    expect(isPaperUrl('https://user:secret@example.org/paper.pdf')).toBe(false)
    expect(isPaperUrl('https://example.org/a paper.pdf')).toBe(false)
    expect(isPaperUrl('https://')).toBe(false)
  })
})

describe('result IDs', () => {
  const paper = (authors: string[], year = 1999) => ({ authors, year })

  it('join the sorted premises, the conclusion, the first author and the year', () => {
    expect(resultId(['owf'], 'prg', paper(['Johan Håstad', 'Russell Impagliazzo']))).toBe('owf-to-prg-hastad-1999')
    expect(resultId(['uowhf', 'ddh'], 'ind-cca2-pke', paper(['Ronald Cramer'], 1998)))
      .toBe('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
    expect(resultId(['owf'], 'crhf', paper(['Daniel R. Simon'], 1998), true)).toBe('owf-not-to-crhf-simon-1998')
  })

  it('fold the surname to ASCII letters, as citation keys do', () => {
    expect(resultId(['dlog'], 'crhf', paper(['Torben Pryds Pedersen']))).toBe('dlog-to-crhf-pedersen-1999')
    expect(resultId(['dlog'], 'crhf', paper(['Ivan Damgård']))).toBe('dlog-to-crhf-damgard-1999')
    expect(resultId(['dlog'], 'crhf', paper(['Hugo O’Neill-Krawczyk']))).toBe('dlog-to-crhf-oneillkrawczyk-1999')
    expect(resultId(['dlog'], 'crhf', paper(['李']))).toBe('dlog-to-crhf-anonymous-1999')
  })

  it('stay empty while a part is missing', () => {
    expect(resultId(['', 'owf'], 'prg', paper(['Ada Lovelace']))).toBe('owf-to-prg-lovelace-1999')
    expect(resultId([''], 'prg', paper(['Ada Lovelace']))).toBe('')
    expect(resultId(['owf'], '', paper(['Ada Lovelace']))).toBe('')
    expect(resultId(['owf'], 'prg', paper([]))).toBe('')
    expect(resultId(['owf'], 'prg', paper(['Ada Lovelace'], 0))).toBe('')
  })

  it('take the first free letter when another record has the ID', () => {
    const taken = new Set(['owf-to-prg-hastad-1999', 'owf-to-prg-hastad-1999-b'])
    expect(uniqueResultId('owf-to-prg-hastad-1999', (id) => taken.has(id))).toBe('owf-to-prg-hastad-1999-c')
    expect(uniqueResultId('owf-to-prf-hastad-1999', (id) => taken.has(id))).toBe('owf-to-prf-hastad-1999')
    expect(uniqueResultId('', () => true)).toBe('')
  })
})
