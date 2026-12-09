// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkLinks, checkUrl, collectLinks, formatReport } from '../../scripts/check-links'

const paper = (url: string) => ({ title: 'Paper', authors: ['Author'], year: 2000, url, locator: 'Theorem 1' })

const implication = (id: string, url: string, extra: object = {}) => ({
  id, premises: ['owf'], conclusion: 'prg', statement: 'Statement.', paper: paper(url), ...extra,
})

/** A fetch stub that answers each call with the next response, or throws it if it is an error. */
function stub(...answers: (Response | Error)[]) {
  return vi.fn<typeof fetch>(async () => {
    const answer = answers.shift()
    if (!answer) throw new Error('unexpected request')
    if (answer instanceof Error) throw answer
    return answer
  })
}

const status = (code: number) => new Response(null, { status: code })
const handle = (responseCode: number, code = responseCode === 1 ? 200 : 404) =>
  new Response(JSON.stringify({ responseCode }), { status: code })
const networkError = (code: string) => Object.assign(new TypeError('fetch failed'), { cause: { code } })

const fast = { delay: 0 }

describe('collectLinks', () => {
  let data: string

  beforeEach(async () => {
    data = await mkdtemp(join(tmpdir(), 'implicrypt-links-'))
    await mkdir(join(data, 'implications'))
    await mkdir(join(data, 'separations'))
  })

  afterEach(async () => {
    await rm(data, { recursive: true, force: true })
  })

  it('collects every link field without fragments and merges duplicates', async () => {
    const mechanization = {
      tool: 'EasyCrypt',
      paper: paper('https://example.org/formal.pdf'),
      artifact: 'https://example.org/proof',
    }
    await writeFile(join(data, 'implications/a.json'), JSON.stringify(
      implication('a', 'https://example.org/paper.pdf#page=3', { mechanization }),
    ))
    await writeFile(join(data, 'implications/b.json'), JSON.stringify(implication('b', 'https://example.org/paper.pdf')))
    await writeFile(join(data, 'implications/notes.txt'), 'ignored')
    await writeFile(join(data, 'separations/c.json'), JSON.stringify(
      implication('c', 'https://example.org/paper.pdf', { reduction: 'fully-black-box' }),
    ))

    expect(await collectLinks(data)).toEqual(new Map([
      ['https://example.org/paper.pdf', [
        'data/implications/a.json /paper/url', 'data/implications/b.json /paper/url', 'data/separations/c.json /paper/url',
      ]],
      ['https://example.org/formal.pdf', ['data/implications/a.json /mechanization/paper/url']],
      ['https://example.org/proof', ['data/implications/a.json /mechanization/artifact']],
    ]))
  })
})

describe('checkUrl', () => {
  it('accepts a successful response', async () => {
    const fetch = stub(status(200))
    expect(await checkUrl('https://example.org/paper.pdf', { ...fast, fetch })).toEqual({ status: 'ok', detail: 'HTTP 200' })
    expect(fetch).toHaveBeenCalledWith('https://example.org/paper.pdf', expect.objectContaining({ redirect: 'follow' }))
  })

  it.each([404, 410])('reports HTTP %i as broken without retrying', async (code) => {
    const fetch = stub(status(code))
    expect(await checkUrl('https://example.org/gone', { ...fast, fetch })).toEqual({ status: 'broken', detail: `HTTP ${code}` })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('reports a refused request as unverified without retrying', async () => {
    const fetch = stub(status(403))
    expect(await checkUrl('https://example.org/walled', { ...fast, fetch })).toEqual({ status: 'unverified', detail: 'HTTP 403' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('retries server errors and accepts a later success', async () => {
    const fetch = stub(status(503), status(200))
    expect(await checkUrl('https://example.org/flaky', { ...fast, fetch })).toEqual({ status: 'ok', detail: 'HTTP 200' })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('reports persistent server errors as unverified', async () => {
    const fetch = stub(status(502), status(502), status(502))
    expect(await checkUrl('https://example.org/down', { ...fast, fetch })).toEqual({ status: 'unverified', detail: 'HTTP 502' })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('reports a persistent network error as broken after retrying', async () => {
    const error = networkError('ENOTFOUND')
    const fetch = stub(error, error, error)
    expect(await checkUrl('https://gone.example/paper.pdf', { ...fast, fetch })).toEqual({ status: 'broken', detail: 'ENOTFOUND' })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('reports a persistent timeout as unverified', async () => {
    const timeout = new DOMException('The operation timed out.', 'TimeoutError')
    const fetch = stub(timeout, timeout, timeout)
    expect(await checkUrl('https://slow.example/paper.pdf', { ...fast, fetch })).toEqual({ status: 'unverified', detail: 'timed out' })
  })

  it('checks DOI links through the resolver API', async () => {
    const fetch = stub(handle(1))
    expect(await checkUrl('https://doi.org/10.1145/100216.100269', { ...fast, fetch })).toEqual({
      status: 'ok', detail: 'identifier resolves',
    })
    expect(fetch).toHaveBeenCalledWith('https://doi.org/api/handles/10.1145/100216.100269', expect.anything())
  })

  it('reports an unknown DOI or handle as broken', async () => {
    expect(await checkUrl('https://dx.doi.org/10.1000/missing', { ...fast, fetch: stub(handle(100)) })).toEqual({
      status: 'broken', detail: 'identifier not found',
    })
    const fetch = stub(handle(100))
    expect(await checkUrl('https://hdl.handle.net/1721.1/0', { ...fast, fetch })).toMatchObject({ status: 'broken' })
    expect(fetch).toHaveBeenCalledWith('https://hdl.handle.net/api/handles/1721.1/0', expect.anything())
  })
})

describe('report', () => {
  it('lists broken and unverified links with the fields that use them', async () => {
    const links = new Map([
      ['https://a.example/ok', ['data/implications/a.json /paper/url']],
      ['https://b.example/gone', ['data/implications/b.json /paper/url', 'data/implications/c.json /paper/url']],
      ['https://c.example/walled', ['data/implications/d.json /mechanization/artifact']],
    ])
    const codes: Record<string, number> = { 'https://a.example/ok': 200, 'https://b.example/gone': 404 }
    const request = vi.fn<typeof fetch>(async (url) => status(codes[String(url)] ?? 403))
    const report = formatReport(links, await checkLinks(links.keys(), { ...fast, fetch: request }))

    expect(report).toContain('Checked 3 links: 1 broken, 1 could not be verified.')
    expect(report).toContain(
      '| https://b.example/gone | HTTP 404 | `data/implications/b.json /paper/url`<br>`data/implications/c.json /paper/url` |',
    )
    expect(report).toContain('### Could not verify')
    expect(report).toContain('| https://c.example/walled | HTTP 403 |')
    expect(report).not.toContain('a.example')
  })
})
