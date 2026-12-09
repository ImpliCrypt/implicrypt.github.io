import Ajv2020 from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import implicationSchema from '../../data/schema/implication.schema.json'
import { conceptById, implicationById, implications } from '../../src/catalog'
import type { Implication } from '../../src/catalog'
import { repositoryUrl } from '../../src/repository'
import {
  buildImplication, changedFields, draftFromImplication, draftIssues, editResultUrl, emptyDraft, maxPrefillUrlLength,
  newResultUrl, recordJson, suggestedId,
} from '../../src/suggestion'
import type { ResultDraft } from '../../src/suggestion'

const files = import.meta.glob<string>('../../data/implications/*.json', { query: '?raw', import: 'default', eager: true })
const validateSchema = new Ajv2020({ allErrors: true }).compile(implicationSchema)
const catalog = { concepts: conceptById, implications: implicationById }

function draft(changes: Partial<ResultDraft> = {}): ResultDraft {
  const base = emptyDraft()
  return {
    ...base,
    id: 'owf-to-crhf',
    premises: ['owf'],
    conclusion: 'crhf',
    statement: 'An example statement.',
    paper: {
      ...base.paper,
      title: 'An Example Paper',
      authors: 'Ada Lovelace\nAlan Turing',
      year: '1999',
      url: 'https://example.org/paper.pdf',
      locator: 'Theorem 1',
    },
    ...changes,
  }
}

const withPaper = (changes: Partial<ResultDraft['paper']>) => draft({ paper: { ...draft().paper, ...changes } })
const fields = (value: ResultDraft, editing?: string) =>
  draftIssues(value, { ...catalog, editing }).map(({ field }) => field)

describe('suggestedId', () => {
  it('names the result after its premises and conclusion', () => {
    expect(suggestedId(['owf'], 'prg')).toBe('owf-to-prg')
    expect(suggestedId(['ddh', 'uowhf'], 'ind-cca2-pke')).toBe('ddh-and-uowhf-to-ind-cca2-pke')
  })

  it('skips empty premise rows and waits for a conclusion', () => {
    expect(suggestedId(['', 'owf', ''], 'prg')).toBe('owf-to-prg')
    expect(suggestedId([''], 'prg')).toBe('')
    expect(suggestedId(['owf'], '')).toBe('')
  })
})

describe('buildImplication', () => {
  it('rebuilds every catalog record with the same values and key order', () => {
    expect(Object.keys(files)).toHaveLength(implications.length)
    for (const [path, text] of Object.entries(files)) {
      const record = JSON.parse(text) as Implication
      expect(JSON.stringify(buildImplication(draftFromImplication(record))), path).toBe(JSON.stringify(record))
    }
  })

  it('formats the record like the catalog files', () => {
    const text = files['../../data/implications/owf-to-prg.json']
    expect(recordJson(buildImplication(draftFromImplication(JSON.parse(text) as Implication)))).toBe(text)
  })

  it('trims the text, lists one author per line and leaves out empty optional fields', () => {
    const record = buildImplication(draft({
      statement: '  An example\n statement.  ',
      paper: { ...draft().paper, authors: '\n Ada   Lovelace \n\nAlan Turing\n', venue: '  ', pages: '' },
    }))
    expect(record).toEqual({
      id: 'owf-to-crhf',
      premises: ['owf'],
      conclusion: 'crhf',
      statement: 'An example statement.',
      paper: {
        title: 'An Example Paper',
        authors: ['Ada Lovelace', 'Alan Turing'],
        year: 1999,
        url: 'https://example.org/paper.pdf',
        locator: 'Theorem 1',
      },
    })
  })

  it('accepts a DOI pasted as a link', () => {
    expect(buildImplication(withPaper({ doi: 'https://doi.org/10.1007/BFb0055717' })).paper.doi).toBe('10.1007/BFb0055717')
    expect(buildImplication(withPaper({ doi: 'doi: 10.1007/BFb0055717' })).paper.doi).toBe('10.1007/BFb0055717')
  })

  it('includes the model and the mechanization only when they are switched on', () => {
    const mechanization = {
      tool: 'EasyCrypt' as const,
      paper: { ...draft().paper, title: 'A Formal Proof' },
      artifact: 'https://github.com/example/proof',
      scope: '',
    }
    expect(buildImplication(draft({ mechanization })).mechanization).toBeUndefined()
    const record = buildImplication(draft({ randomOracle: true, machineChecked: true, mechanization }))
    expect(Object.keys(record)).toEqual(['id', 'premises', 'conclusion', 'statement', 'model', 'paper', 'mechanization'])
    expect(record.model).toBe('random-oracle')
    expect(record.mechanization).toEqual({
      tool: 'EasyCrypt',
      paper: { ...record.paper, title: 'A Formal Proof' },
      artifact: 'https://github.com/example/proof',
    })
  })

  it('writes records that satisfy the schema', () => {
    const minimal = draft()
    const complete = draft({
      premises: ['ddh', 'uowhf'],
      conclusion: 'ind-cca2-pke',
      randomOracle: true,
      paper: { ...draft().paper, type: 'inproceedings', venue: 'CRYPTO ’98', doi: '10.1007/BFb0055717', pages: '13–25' },
      machineChecked: true,
      mechanization: {
        tool: 'Isabelle/HOL',
        paper: { ...draft().paper, type: 'article' },
        artifact: 'https://github.com/example/proof',
        scope: 'Only for one-bit messages.',
      },
    })
    for (const value of [minimal, complete]) {
      expect(draftIssues(value, catalog)).toEqual([])
      expect(validateSchema(buildImplication(value)), JSON.stringify(validateSchema.errors)).toBe(true)
    }
  })
})

describe('draftIssues', () => {
  it('asks for every required field of an empty draft', () => {
    expect(fields(emptyDraft())).toEqual([
      'premises.0', 'conclusion', 'statement', 'id',
      'paper.title', 'paper.authors', 'paper.year', 'paper.url', 'paper.locator',
    ])
  })

  it('checks the premises against the catalog and the conclusion', () => {
    expect(fields(draft({ premises: ['owf', 'missing', 'owf', 'crhf', ''] }))).toEqual([
      'premises.1', 'premises.2', 'premises.3', 'premises.4',
    ])
    expect(draftIssues(draft({ premises: ['crhf'] }), catalog)[0].message).toBe('The premise cannot also be the conclusion.')
    expect(fields(draft({ conclusion: 'missing' }))).toEqual(['conclusion'])
  })

  it('rejects malformed and taken IDs, except the ID of the corrected record', () => {
    expect(fields(draft({ id: 'OWF to CRHF' }))).toEqual(['id'])
    expect(fields(draft({ id: 'owf--crhf' }))).toEqual(['id'])
    expect(fields(draft({ id: 'owf-to-prg' }))).toEqual(['id'])
    expect(fields(draft({ id: 'owf' }))).toEqual(['id'])
    expect(fields(draft({ id: 'owf-to-prg' }), 'owf-to-prg')).toEqual([])
  })

  it('checks the paper link, year, DOI and pages', () => {
    expect(fields(withPaper({ url: 'http://example.org/paper.pdf' }))).toEqual(['paper.url'])
    expect(fields(withPaper({ url: 'https://user:secret@example.org/paper.pdf' }))).toEqual(['paper.url'])
    expect(fields(withPaper({ year: '1999a' }))).toEqual(['paper.year'])
    expect(fields(withPaper({ year: '0' }))).toEqual(['paper.year'])
    expect(fields(withPaper({ doi: '10.1007' }))).toEqual(['paper.doi'])
    expect(fields(withPaper({ url: 'https://doi.org/10.1145/100216.100269', doi: '10.1007/BFb0055717' })))
      .toEqual(['paper.doi'])
    expect(fields(withPaper({ url: 'https://doi.org/10.1145/100216.100269', doi: '10.1145/100216.100269' }))).toEqual([])
    expect(fields(withPaper({ pages: '13 to 25' }))).toEqual(['paper.pages'])
  })

  it('checks the mechanization only when it is switched on', () => {
    const off = draft({ mechanization: { ...emptyDraft().mechanization, artifact: 'not a link' } })
    expect(fields(off)).toEqual([])
    expect(fields({ ...off, machineChecked: true })).toEqual([
      'mechanization.tool', 'mechanization.paper.title', 'mechanization.paper.authors', 'mechanization.paper.year',
      'mechanization.paper.url', 'mechanization.paper.locator', 'mechanization.artifact',
    ])
  })
})

describe('GitHub links', () => {
  it('opens a new catalog file with its name and contents filled in', () => {
    const record = buildImplication(withPaper({ authors: 'Johan Håstad', pages: '13–25' }))
    const { url, prefilled } = newResultUrl(record)
    expect(prefilled).toBe(true)
    expect(url.startsWith(`${repositoryUrl}/new/main/data/implications?`)).toBe(true)
    const params = new URL(url).searchParams
    expect(params.get('filename')).toBe('owf-to-crhf.json')
    expect(params.get('value')).toBe(recordJson(record))
    expect(url).not.toContain('+')
  })

  it('fills in only the file name when the record is too long for a link', () => {
    const record = buildImplication(draft({ statement: 'Long statement. '.repeat(400) }))
    const { url, prefilled } = newResultUrl(record)
    expect(prefilled).toBe(false)
    expect(url).toBe(`${repositoryUrl}/new/main/data/implications?filename=owf-to-crhf.json`)
    expect(url.length).toBeLessThan(maxPrefillUrlLength)
  })

  it('opens the editor of an existing file', () => {
    expect(editResultUrl('owf-to-prg')).toBe(`${repositoryUrl}/edit/main/data/implications/owf-to-prg.json`)
  })
})

describe('changedFields', () => {
  const original = implicationById.get('ddh-and-uowhf-to-ind-cca2')!

  it('finds no change in an untouched record', () => {
    expect(changedFields(original, buildImplication(draftFromImplication(original)))).toEqual([])
  })

  it('names the changed fields', () => {
    const changed = draftFromImplication(original)
    changed.statement = 'A corrected statement.'
    changed.paper.locator = 'Theorem 2'
    changed.premises = ['ddh']
    expect(changedFields(original, buildImplication(changed))).toEqual(['premises', 'statement', 'paper proof location'])
    expect(changedFields(original, buildImplication({ ...draftFromImplication(original), machineChecked: false })))
      .toEqual(['machine-checked proof'])
  })
})
