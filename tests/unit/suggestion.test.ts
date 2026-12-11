import Ajv2020 from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import implicationSchema from '../../data/schema/implication.schema.json'
import separationSchema from '../../data/schema/separation.schema.json'
import { conceptById, implicationById, implications, separationById, separations } from '../../src/catalog'
import type { Implication, Result, Separation } from '../../src/catalog'
import { repositoryUrl } from '../../src/repository'
import {
  buildRecord, changedFields, draftFromResult, draftId, draftIssues, editResultUrl, emptyDraft, maxPrefillUrlLength,
  newResultUrl, recordJson, recordPath,
} from '../../src/suggestion'
import type { ResultDraft } from '../../src/suggestion'

const files = import.meta.glob<string>('../../data/implications/*.json', { query: '?raw', import: 'default', eager: true })
const separationFiles = import.meta.glob<string>('../../data/separations/*.json', { query: '?raw', import: 'default', eager: true })
const ajv = new Ajv2020({ allErrors: true })
const validateSchema = ajv.compile(implicationSchema)
const validateSeparation = ajv.compile(separationSchema)
const catalog = { concepts: conceptById, implications: implicationById, separations: separationById }

/** The record a draft describes, with the ID the form gives it, keeping `editing` when it still fits. */
const build = (value: ResultDraft, editing?: string) => buildRecord(value, draftId(value, { ...catalog, editing }))
/** The implication a draft describes. Most tests here build implications. */
const buildImplication = (value: ResultDraft) => build(value) as Implication
/** The draft of a catalog record, rebuilt as a correction of it. */
const rebuild = (result: Result, value = draftFromResult(result)) => build(value, result.id)

function draft(changes: Partial<ResultDraft> = {}): ResultDraft {
  const base = emptyDraft()
  return {
    ...base,
    premises: ['owf'],
    conclusion: 'crhf',
    statement: 'An example statement.',
    paper: { bibtex: bibtex(), url: 'https://example.org/paper.pdf', locator: 'Theorem 1' },
    ...changes,
  }
}

/** A BibTeX entry of the example paper, with fields added, replaced or, when undefined, removed. */
function bibtex(changes: Record<string, string | undefined> = {}, type = 'misc') {
  const fields = { author: 'Lovelace, Ada and Alan Turing', title: 'An Example Paper', year: '1999', ...changes }
  const lines = Object.entries(fields).filter(([, value]) => value !== undefined).map(([name, value]) => `  ${name} = {${value}},`)
  return `@${type}{lovelace1999example,\n${lines.join('\n')}\n}`
}

const withPaper = (changes: Partial<ResultDraft['paper']>) => draft({ paper: { ...draft().paper, ...changes } })
const withEntry = (changes: Record<string, string | undefined>, type?: string) => withPaper({ bibtex: bibtex(changes, type) })
const fields = (value: ResultDraft, editing?: string) =>
  draftIssues(value, { ...catalog, editing }).map(({ field }) => field)

describe('draftId', () => {
  const id = (changes: Partial<ResultDraft>, editing?: string) => draftId(draft(changes), { ...catalog, editing })

  it('names the result after its premises, conclusion, first author and year', () => {
    expect(id({})).toBe('owf-to-crhf-lovelace-1999')
    expect(id({ premises: ['uowhf', 'ddh'], conclusion: 'ind-cca2-pke' })).toBe('ddh-and-uowhf-to-ind-cca2-pke-lovelace-1999')
    expect(id({ relation: 'separation' })).toBe('owf-not-to-crhf-lovelace-1999')
    expect(id({ paper: { ...draft().paper, bibtex: bibtex({ author: 'H{\\aa}stad, Johan and others' }) } })).toBe('owf-to-crhf-hastad-1999')
  })

  it('skips empty premise rows and waits for the concepts, an author and a year', () => {
    expect(id({ premises: ['', 'owf', ''] })).toBe('owf-to-crhf-lovelace-1999')
    expect(id({ premises: [''] })).toBe('')
    expect(id({ conclusion: '' })).toBe('')
    expect(id({ paper: { ...draft().paper, bibtex: bibtex({ year: undefined }) } })).toBe('')
    expect(id({ paper: { ...draft().paper, bibtex: bibtex({ year: '1999a' }) } })).toBe('')
    expect(id({ paper: { ...draft().paper, bibtex: '' } })).toBe('')
  })

  it('adds a letter when another result already has the ID, whatever its kind', () => {
    const owfToPrg = implicationById.get('owf-to-prg-hastad-1999')!
    const again = { ...draftFromResult(owfToPrg), statement: 'Another proof.' }
    expect(draftId(again, catalog)).toBe('owf-to-prg-hastad-1999-b')
    const simon = draftFromResult(separationById.get('owf-not-to-crhf-simon-1998')!)
    expect(draftId(simon, catalog)).toBe('owf-not-to-crhf-simon-1998-b')
  })

  it('keeps the ID of a corrected record until its concepts, first author or year change', () => {
    const original = implicationById.get('owf-to-prg-hastad-1999')!
    const correction = { ...draftFromResult(original), statement: 'A corrected statement.' }
    expect(draftId(correction, { ...catalog, editing: original.id })).toBe(original.id)
    expect(draftId({ ...correction, conclusion: 'crhf' }, { ...catalog, editing: original.id })).toBe('owf-to-crhf-hastad-1999')
    expect(draftId(correction, { ...catalog, editing: 'owf-to-prg-hastad-1999-b' })).toBe('owf-to-prg-hastad-1999-b')
  })
})

describe('buildRecord', () => {
  it('rebuilds every catalog record with the same values and key order', () => {
    expect(Object.keys(files)).toHaveLength(implications.length)
    expect(Object.keys(separationFiles)).toHaveLength(separations.length)
    for (const [path, text] of Object.entries({ ...files, ...separationFiles })) {
      const record = JSON.parse(text) as Result
      expect(JSON.stringify(rebuild(record)), path).toBe(JSON.stringify(record))
    }
  })

  it('formats the record like the catalog files', () => {
    for (const text of [files['../../data/implications/owf-to-prg-hastad-1999.json'], separationFiles['../../data/separations/owf-not-to-crhf-simon-1998.json']]) {
      expect(recordJson(rebuild(JSON.parse(text) as Result))).toBe(text)
    }
  })

  it('writes a separation with its reduction class, without a model or a mechanization', () => {
    const mechanization = { tool: 'EasyCrypt' as const, paper: draft().paper, artifact: '', scope: '' }
    const value = draft({
      relation: 'separation', reduction: 'semi-black-box', randomOracle: true,
      machineChecked: true, mechanization,
    })
    const record = build(value) as Separation
    expect(Object.keys(record)).toEqual(['id', 'premises', 'conclusion', 'statement', 'reduction', 'paper'])
    expect(record.reduction).toBe('semi-black-box')
    expect(draftIssues(value, catalog)).toEqual([])
    expect(validateSeparation(record), JSON.stringify(validateSeparation.errors)).toBe(true)
  })

  it('trims the text, writes each author first name first and leaves out empty optional fields', () => {
    const record = buildImplication(draft({
      statement: '  An example\n statement.  ',
      paper: { ...draft().paper, bibtex: bibtex({ author: 'Lovelace,   Ada and\n Alan  Turing', howpublished: '' }) },
    }))
    expect(record).toEqual({
      id: 'owf-to-crhf-lovelace-1999',
      premises: ['owf'],
      conclusion: 'crhf',
      statement: 'An example statement.',
      paper: {
        title: 'An Example Paper',
        authors: ['Ada Lovelace', 'Alan Turing'],
        year: 1999,
        url: 'https://example.org/paper.pdf',
        locator: 'Theorem 1',
        type: 'misc',
      },
    })
  })

  it('takes the bibliographic fields from the BibTeX entry', () => {
    const record = buildImplication(withEntry({
      author: 'Cramer, Ronald and Victor Shoup', title: 'A {P}ractical {P}ublic {K}ey {C}ryptosystem',
      booktitle: 'Advances in Cryptology --- {CRYPTO} \'98', pages: '13--25', doi: '10.1007/BFb0055717',
    }, 'InProceedings'))
    expect(record.paper).toEqual({
      title: 'A Practical Public Key Cryptosystem',
      authors: ['Ronald Cramer', 'Victor Shoup'],
      year: 1999,
      url: 'https://example.org/paper.pdf',
      locator: 'Theorem 1',
      type: 'inproceedings',
      venue: 'Advances in Cryptology — CRYPTO ’98',
      doi: '10.1007/BFb0055717',
      pages: '13–25',
    })
  })

  it('accepts a DOI written as a link', () => {
    expect(buildImplication(withEntry({ doi: 'https://doi.org/10.1007/BFb0055717' })).paper.doi).toBe('10.1007/BFb0055717')
    expect(buildImplication(withEntry({ doi: 'doi: 10.1007/BFb0055717' })).paper.doi).toBe('10.1007/BFb0055717')
  })

  it('links to the url or the DOI of the entry when the link is empty, and leaves out a DOI the link gives', () => {
    const fromUrl = buildImplication(withPaper({ url: '', bibtex: bibtex({ url: 'https://example.org/a\\_b.pdf', doi: '10.1007/BFb0055717' }) }))
    expect(fromUrl.paper.url).toBe('https://example.org/a_b.pdf')
    expect(fromUrl.paper.doi).toBe('10.1007/BFb0055717')
    const fromDoi = buildImplication(withPaper({ url: '', bibtex: bibtex({ doi: '10.1007/BFb0055717' }) }))
    expect(fromDoi.paper.url).toBe('https://doi.org/10.1007/BFb0055717')
    expect(fromDoi.paper.doi).toBeUndefined()
    const typed = buildImplication(withPaper({ url: 'https://doi.org/10.1007/bfb0055717', bibtex: bibtex({ doi: '10.1007/BFb0055717' }) }))
    expect(typed.paper.doi).toBeUndefined()
    expect(fields(withPaper({ url: '', bibtex: bibtex({ url: 'https://example.org/paper.pdf' }) }))).toEqual([])
  })

  it('includes the model and the mechanization only when they are switched on', () => {
    const mechanization = {
      tool: 'EasyCrypt' as const,
      paper: { ...draft().paper, bibtex: bibtex({ title: 'A Formal Proof' }) },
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
      paper: { ...draft().paper, bibtex: bibtex({ booktitle: 'CRYPTO ’98', doi: '10.1007/BFb0055717', pages: '13--25' }, 'inproceedings') },
      machineChecked: true,
      mechanization: {
        tool: 'Isabelle/HOL',
        paper: { ...draft().paper, bibtex: bibtex({ journal: 'J. Cryptology' }, 'article') },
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
  it('asks a separation for the class of reductions it rules out', () => {
    const separation = draft({ relation: 'separation' })
    expect(fields(separation)).toEqual(['reduction'])
    expect(fields({ ...separation, reduction: 'non-black-box' as ResultDraft['reduction'] })).toEqual(['reduction'])
    expect(fields({ ...separation, reduction: 'relativizing' })).toEqual([])
    // A separation has no mechanization to check, even if the draft kept one switched on.
    expect(fields({ ...separation, reduction: 'relativizing', machineChecked: true })).toEqual([])
  })

  it('asks for every required field of an empty draft', () => {
    expect(fields(emptyDraft())).toEqual([
      'premises.0', 'conclusion', 'statement',
      'paper.bibtex', 'paper.url', 'paper.locator',
    ])
  })

  it('checks the premises against the catalog and the conclusion', () => {
    expect(fields(draft({ premises: ['owf', 'missing', 'owf', 'crhf', ''] }))).toEqual([
      'premises.1', 'premises.2', 'premises.3', 'premises.4',
    ])
    expect(draftIssues(draft({ premises: ['crhf'] }), catalog)[0].message).toBe('The premise cannot also be the conclusion.')
    expect(fields(draft({ conclusion: 'missing' }))).toEqual(['conclusion'])
  })

  it('checks the paper link and the year, DOI and pages of the entry', () => {
    expect(fields(withPaper({ url: 'http://example.org/paper.pdf' }))).toEqual(['paper.url'])
    expect(fields(withPaper({ url: 'https://user:secret@example.org/paper.pdf' }))).toEqual(['paper.url'])
    expect(fields(withEntry({ year: '1999a' }))).toEqual(['paper.bibtex'])
    expect(fields(withEntry({ year: '0' }))).toEqual(['paper.bibtex'])
    expect(fields(withEntry({ doi: '10.1007' }))).toEqual(['paper.bibtex'])
    const doiLink = { url: 'https://doi.org/10.1145/100216.100269' }
    expect(fields(withPaper({ ...doiLink, bibtex: bibtex({ doi: '10.1007/BFb0055717' }) }))).toEqual(['paper.bibtex'])
    expect(fields(withPaper({ ...doiLink, bibtex: bibtex({ doi: '10.1145/100216.100269' }) }))).toEqual([])
    expect(fields(withEntry({ pages: '13 to 25' }))).toEqual(['paper.bibtex'])
  })

  it('reports one problem of the entry at a time', () => {
    const message = (value: ResultDraft) => draftIssues(value, catalog).map(({ message }) => message)
    expect(message(withEntry({ title: undefined, author: undefined, year: undefined }))).toEqual(['Add a title field to the BibTeX entry.'])
    expect(message(withEntry({ author: 'others' }))).toEqual(['Add an author field to the BibTeX entry, with the names joined by “and”.'])
    expect(message(withEntry({ year: undefined }))).toEqual(['Add a year field to the BibTeX entry.'])
    expect(message(withPaper({ bibtex: 'An Example Paper, 1999' })))
      .toEqual(['Paste a BibTeX entry that starts with @, such as @article{…}.'])
    expect(message(withPaper({ bibtex: `${bibtex()}\n${bibtex()}` }))).toEqual(['Paste only one BibTeX entry.'])
    expect(message(withPaper({ bibtex: '@misc{key, title = {An Example' }))).toEqual(['Fix the BibTeX entry: a brace is not closed.'])
    expect(message(withPaper({ bibtex: '@misc{key, journal = jcrypt}' })))
      .toEqual(['Replace the macro jcrypt in the BibTeX entry with its text.'])
  })

  it('accepts only safe positive integer years for both papers', () => {
    for (const year of ['9007199254740993', '9'.repeat(310)]) {
      const value = withEntry({ year })
      value.machineChecked = true
      value.mechanization = { ...value.mechanization, tool: 'Coq', paper: value.paper }
      expect(fields(value)).toEqual(['paper.bibtex', 'mechanization.paper.bibtex'])
    }
    expect(fields(withEntry({ year: String(Number.MAX_SAFE_INTEGER) }))).toEqual([])
  })

  it('checks the mechanization only when it is switched on', () => {
    const off = draft({ mechanization: { ...emptyDraft().mechanization, artifact: 'not a link' } })
    expect(fields(off)).toEqual([])
    expect(fields({ ...off, machineChecked: true })).toEqual([
      'mechanization.tool', 'mechanization.paper.bibtex', 'mechanization.paper.url', 'mechanization.paper.locator',
      'mechanization.artifact',
    ])
  })
})

describe('GitHub links', () => {
  it('opens a new catalog file with its name and contents filled in', () => {
    const record = buildImplication(withEntry({ author: 'H{\\aa}stad, Johan', pages: '13--25' }))
    const { url, prefilled } = newResultUrl(record)
    expect(prefilled).toBe(true)
    expect(url.startsWith(`${repositoryUrl}/new/main/data/implications?`)).toBe(true)
    const params = new URL(url).searchParams
    expect(params.get('filename')).toBe('owf-to-crhf-hastad-1999.json')
    expect(params.get('value')).toBe(recordJson(record))
    expect(url).not.toContain('+')
  })

  it('fills in only the file name when the record is too long for a link', () => {
    const record = buildImplication(draft({ statement: 'Long statement. '.repeat(400) }))
    const { url, prefilled } = newResultUrl(record)
    expect(prefilled).toBe(false)
    expect(url).toBe(`${repositoryUrl}/new/main/data/implications?filename=owf-to-crhf-lovelace-1999.json`)
    expect(url.length).toBeLessThan(maxPrefillUrlLength)
  })

  it('opens the editor of an existing file', () => {
    expect(editResultUrl('owf-to-prg-hastad-1999')).toBe(`${repositoryUrl}/edit/main/data/implications/owf-to-prg-hastad-1999.json`)
    expect(editResultUrl('owf-not-to-crhf-simon-1998', 'separation'))
      .toBe(`${repositoryUrl}/edit/main/data/separations/owf-not-to-crhf-simon-1998.json`)
  })

  it('puts a separation in its own directory', () => {
    const record = build(draft({ relation: 'separation', reduction: 'relativizing' }))
    const { url, prefilled } = newResultUrl(record)
    expect(prefilled).toBe(true)
    expect(url.startsWith(`${repositoryUrl}/new/main/data/separations?`)).toBe(true)
    expect(new URL(url).searchParams.get('value')).toBe(recordJson(record))
    expect(recordPath(record.id, 'separation')).toBe('data/separations/owf-not-to-crhf-lovelace-1999.json')
    expect(recordPath('', 'separation')).toBe('data/separations/….json')
  })
})

describe('changedFields', () => {
  const original = implicationById.get('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')!
  const separation = separationById.get('owf-not-to-crhf-simon-1998')!

  it('finds no change in an untouched record', () => {
    expect(changedFields(original, rebuild(original))).toEqual([])
    expect(changedFields(separation, rebuild(separation))).toEqual([])
  })

  it('names the changed fields', () => {
    const changed = draftFromResult(original)
    changed.statement = 'A corrected statement.'
    changed.paper.locator = 'Theorem 2'
    changed.premises = ['ddh']
    expect(changedFields(original, rebuild(original, changed)))
      .toEqual(['ID', 'premises', 'statement', 'paper proof location'])
    expect(changedFields(original, rebuild(original, { ...draftFromResult(original), machineChecked: false })))
      .toEqual(['machine-checked proof'])
  })

  it('names a changed reduction class', () => {
    expect(changedFields(separation, rebuild(separation, { ...draftFromResult(separation), reduction: 'semi-black-box' })))
      .toEqual(['ruled-out reductions'])
  })
})
