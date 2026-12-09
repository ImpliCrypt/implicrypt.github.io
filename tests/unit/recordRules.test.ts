import { describe, expect, it } from 'vitest'
import conceptSchema from '../../data/schema/concept.schema.json'
import implicationSchema from '../../data/schema/implication.schema.json'
import separationSchema from '../../data/schema/separation.schema.json'
import {
  doiPattern, idPattern, isPaperUrl, pagesPattern, paperTypes, proofTools, reductionClasses,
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
