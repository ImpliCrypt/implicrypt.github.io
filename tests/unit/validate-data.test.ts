// @vitest-environment node
import { execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const run = promisify(execFile)
const script = fileURLToPath(new URL('../../scripts/validate-data.ts', import.meta.url))
const schemas = fileURLToPath(new URL('../../data/schema/', import.meta.url))

async function validate(directory?: string) {
  try {
    const { stdout, stderr } = await run(process.execPath, directory ? [script, directory] : [script])
    return { code: 0, output: stdout + stderr }
  } catch (error) {
    const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string }
    return { code, output: stdout + stderr }
  }
}

const concept = (id: string, extra: object = {}) => ({
  id, name: id.toUpperCase(), kind: 'primitive', description: `Concept ${id}`, ...extra,
})

const implication = (extra: object = {}) => ({
  id: 'owf-to-prg-hastad-1999',
  premises: ['owf'],
  conclusion: 'prg',
  statement: 'One-way functions imply pseudorandom generators.',
  paper: {
    title: 'A pseudorandom generator from any one-way function',
    authors: ['Johan Håstad'],
    year: 1999,
    url: 'https://example.org/paper.pdf',
    locator: 'Theorem 1',
  },
  ...extra,
})

const separation = (extra: object = {}) => ({
  id: 'owf-not-to-prg-hastad-1999',
  premises: ['owf'],
  conclusion: 'prg',
  statement: 'One-way functions do not imply pseudorandom generators through black-box constructions.',
  reduction: 'fully-black-box',
  paper: { ...implication().paper, title: 'A separation', locator: 'Theorem 2' },
  ...extra,
})

let data: string

async function write(file: string, record: unknown) {
  await writeFile(join(data, file), typeof record === 'string' ? record : JSON.stringify(record))
}

beforeEach(async () => {
  data = await mkdtemp(join(tmpdir(), 'implicrypt-data-'))
  await cp(schemas, join(data, 'schema'), { recursive: true })
  await mkdir(join(data, 'concepts'))
  await mkdir(join(data, 'implications'))
  await mkdir(join(data, 'separations'))
  await write('concepts/owf.json', concept('owf'))
  await write('concepts/prg.json', concept('prg'))
  await write('implications/owf-to-prg-hastad-1999.json', implication())
})

afterEach(async () => {
  await rm(data, { recursive: true, force: true })
})

describe('validate-data', () => {
  it('accepts the repository catalog', async () => {
    const { code, output } = await validate()
    expect(code).toBe(0)
    expect(output).toMatch(/^Validated \d+ concepts, \d+ implications and \d+ separations\./)
  })

  it('accepts a valid fixture catalog', async () => {
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 1 implications and 0 separations.\n' })
  })

  it('accepts a random-oracle result', async () => {
    await write('implications/owf-to-prg-hastad-1999.json', implication({ model: 'random-oracle' }))
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 1 implications and 0 separations.\n' })
  })

  it('accepts a machine-checked result', async () => {
    const mechanization = { tool: 'EasyCrypt', paper: implication().paper, artifact: 'https://example.org/proof', scope: 'x' }
    await write('implications/owf-to-prg-hastad-1999.json', implication({ mechanization }))
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 1 implications and 0 separations.\n' })
  })

  it('accepts bibliographic metadata', async () => {
    const paper = {
      ...implication().paper, url: 'https://doi.org/10.1137/S0097539793244708',
      type: 'article', venue: 'SIAM Journal on Computing', doi: '10.1137/s0097539793244708', pages: '1364–1396',
    }
    await write('implications/owf-to-prg-hastad-1999.json', implication({ paper }))
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 1 implications and 0 separations.\n' })
  })

  it('accepts a separation', async () => {
    await write('separations/owf-not-to-prg-hastad-1999.json', separation())
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 1 implications and 1 separations.\n' })
  })

  it('accepts an assumption with a quantum status', async () => {
    await write('concepts/owf.json', concept('owf', { kind: 'assumption', quantum: 'broken-by-shor' }))
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 1 implications and 0 separations.\n' })
  })

  it('accepts a letter suffix that tells apart results with the same ID', async () => {
    const id = 'owf-to-prg-hastad-1999-b'
    await write(`implications/${id}.json`, implication({ id, statement: 'Another proof.' }))
    expect(await validate(data)).toEqual({ code: 0, output: 'Validated 2 concepts, 2 implications and 0 separations.\n' })
  })

  it('rejects joint premises out of alphabetical order', async () => {
    await write('concepts/crhf.json', concept('crhf'))
    const id = 'owf-and-crhf-to-prg-hastad-1999'
    await write(`implications/${id}.json`, implication({ id, premises: ['owf', 'crhf'] }))
    const { code, output } = await validate(data)
    expect(code).toBe(1)
    expect(output).toContain(`data/implications/${id}.json /id — must be "crhf-and-owf-to-prg-hastad-1999"`)
  })

  const mechanization = (extra: object = {}) => ({ tool: 'EasyCrypt', paper: implication().paper, ...extra })

  it.each([
    ['an ID that differs from the filename', 'concepts/owf.json', concept('one-way'), '/id — must match the filename'],
    ['malformed JSON', 'concepts/owf.json', '{ "id": "owf", ', 'data/concepts/owf.json'],
    ['an unknown property', 'concepts/owf.json', concept('owf', { notes: 'x' }), '/notes — must NOT have additional properties'],
    ['a missing property', 'concepts/owf.json', { id: 'owf', name: 'OWF', kind: 'primitive' }, '/description — must have required property'],
    ['an unknown kind', 'concepts/owf.json', concept('owf', { kind: 'protocol' }), '/kind — must be equal to one of the allowed values'],
    ['an assumption without a quantum status', 'concepts/owf.json', concept('owf', { kind: 'assumption' }),
      "/quantum — must have required property 'quantum'"],
    ['a primitive with a quantum status', 'concepts/owf.json', concept('owf', { quantum: 'believed-secure' }),
      '/quantum — must NOT be present'],
    ['an unknown quantum status', 'concepts/owf.json', concept('owf', { kind: 'assumption', quantum: 'unknown' }),
      '/quantum — must be equal to one of the allowed values'],
    ['an unknown premise', 'implications/owf-to-prg-hastad-1999.json', implication({ premises: ['crhf'] }), '/premises/0 — unknown concept "crhf"'],
    ['an unknown conclusion', 'implications/owf-to-prg-hastad-1999.json', implication({ conclusion: 'prf' }), '/conclusion — unknown concept "prf"'],
    ['an unknown proof model', 'implications/owf-to-prg-hastad-1999.json', implication({ model: 'generic-group' }),
      '/model — must be equal to one of the allowed values'],
    ['an ID without the first author and year', 'implications/owf-to-prg.json', implication({ id: 'owf-to-prg' }),
      'data/implications/owf-to-prg.json /id — must be "owf-to-prg-hastad-1999"'],
    ['an ID with another year', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, year: 1990 } }), '/id — must be "owf-to-prg-hastad-1990"'],
    ['a separation ID without "not"', 'separations/owf-to-prg-hastad-1999-b.json', separation({ id: 'owf-to-prg-hastad-1999-b' }),
      '/id — must be "owf-not-to-prg-hastad-1999"'],
    ['a letter suffix without a result to tell apart', 'separations/owf-not-to-prg-hastad-1999-b.json',
      separation({ id: 'owf-not-to-prg-hastad-1999-b' }), '/id — must be "owf-not-to-prg-hastad-1999"'],
    ['an implication ID used by a concept', 'implications/prg.json', implication({ id: 'prg' }), 'ID "prg" is already used by a concept'],
    ['an HTTP paper URL', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, url: 'http://example.org/paper.pdf' } }), '/paper/url'],
    ['a paper URL with credentials', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, url: 'https://user:secret@example.org/paper.pdf' } }),
      '/paper/url — must be a valid HTTPS URL without credentials'],
    ['an unknown proof tool', 'implications/owf-to-prg-hastad-1999.json', implication({ mechanization: mechanization({ tool: 'Agda' }) }),
      '/mechanization/tool — must be equal to one of the allowed values'],
    ['a mechanization without a paper', 'implications/owf-to-prg-hastad-1999.json', implication({ mechanization: { tool: 'Coq' } }),
      '/mechanization/paper — must have required property'],
    ['an unknown mechanization property', 'implications/owf-to-prg-hastad-1999.json',
      implication({ mechanization: mechanization({ notes: 'x' }) }), '/mechanization/notes — must NOT have additional properties'],
    ['an HTTP mechanization paper URL', 'implications/owf-to-prg-hastad-1999.json',
      implication({ mechanization: mechanization({ paper: { ...implication().paper, url: 'http://example.org/proof.pdf' } }) }),
      '/mechanization/paper/url'],
    ['an artifact URL with credentials', 'implications/owf-to-prg-hastad-1999.json',
      implication({ mechanization: mechanization({ artifact: 'https://user:secret@example.org/proof' }) }),
      '/mechanization/artifact — must be a valid HTTPS URL without credentials'],
    ['an unknown entry type', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, type: 'thesis' } }), '/paper/type — must be equal to one of the allowed values'],
    ['invalid percent encoding in a DOI link', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, url: 'https://doi.org/10.1007/abc%' } }),
      'data/implications/owf-to-prg-hastad-1999.json /paper/url — invalid percent encoding'],
    ['an unsafe paper year', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, year: Number.MAX_SAFE_INTEGER + 1 } }), '/paper/year — must be <='],
    ['a DOI with its resolver prefix', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, doi: 'https://doi.org/10.1145/6490.6503' } }), '/paper/doi — must match pattern'],
    ['a page range that is not numeric', 'implications/owf-to-prg-hastad-1999.json',
      implication({ paper: { ...implication().paper, pages: 'pp. 1–10' } }), '/paper/pages — must match pattern'],
    ['a DOI that differs from the DOI link', 'implications/owf-to-prg-hastad-1999.json',
      implication({ mechanization: mechanization({ paper: { ...implication().paper, url: 'https://doi.org/10.1145/6490.6503', doi: '10.1145/1' } }) }),
      '/mechanization/paper/doi — differs from the DOI in the URL "10.1145/6490.6503"'],
    ['a premise equal to the conclusion', 'implications/owf-to-prg-hastad-1999.json', implication({ premises: ['owf', 'prg'] }),
      '/premises/1 — must differ from the conclusion'],
    ['a concept name used by another concept', 'concepts/prg.json', concept('prg', { name: 'owf' }),
      '/name — duplicate name "owf", also used by data/concepts/owf.json'],
    ['a separation without a reduction class', 'separations/owf-not-to-prg-hastad-1999.json', separation({ reduction: undefined }),
      "/reduction — must have required property 'reduction'"],
    ['an unknown reduction class', 'separations/owf-not-to-prg-hastad-1999.json', separation({ reduction: 'non-black-box' }),
      '/reduction — must be equal to one of the allowed values'],
    ['a separation with a proof model', 'separations/owf-not-to-prg-hastad-1999.json', separation({ model: 'random-oracle' }),
      '/model — must NOT have additional properties'],
    ['a separation with an unknown conclusion', 'separations/owf-not-to-prg-hastad-1999.json', separation({ conclusion: 'crhf' }),
      '/conclusion — unknown concept "crhf"'],
    ['a separation from its own conclusion', 'separations/owf-not-to-prg-hastad-1999.json', separation({ premises: ['prg'] }),
      '/premises/0 — must differ from the conclusion'],
    ['a separation ID that differs from the filename', 'separations/owf-not-to-prg-hastad-1999.json', separation({ id: 'owf-not-prg' }),
      'data/separations/owf-not-to-prg-hastad-1999.json /id — must match the filename'],
    ['a separation ID used by an implication', 'separations/owf-to-prg-hastad-1999.json', separation({ id: 'owf-to-prg-hastad-1999' }),
      'data/separations/owf-to-prg-hastad-1999.json /id — ID "owf-to-prg-hastad-1999" is already used by an implication'],
    ['a separation ID used by a concept', 'separations/owf.json', separation({ id: 'owf' }),
      'data/separations/owf.json /id — ID "owf" is already used by a concept'],
    ['a separation paper URL over HTTP', 'separations/owf-not-to-prg-hastad-1999.json',
      separation({ paper: { ...implication().paper, url: 'http://example.org/paper.pdf' } }), 'data/separations/owf-not-to-prg-hastad-1999.json /paper/url'],
  ])('rejects %s', async (_, file, record, message) => {
    await write(file, record)
    const { code, output } = await validate(data)
    expect(code).toBe(1)
    expect(output).toContain(message)
  })
})
