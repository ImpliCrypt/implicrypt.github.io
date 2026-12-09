import { appendFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import type { Implication } from '../src/catalog'

// Checks that the paper and proof links in the catalog still respond. CI runs it on a schedule,
// not on every push, because a third-party site being down should not block a pull request.

export type LinkStatus = 'ok' | 'broken' | 'unverified'

export interface LinkResult {
  status: LinkStatus
  detail: string
}

export interface CheckOptions {
  fetch?: typeof fetch
  /** Extra attempts after a timeout, network error, 429 or 5xx response. */
  retries?: number
  /** Milliseconds to wait before the first retry. Doubles on each further retry. */
  delay?: number
  /** Milliseconds before a request is abandoned. */
  timeout?: number
}

const USER_AGENT = 'ImpliCrypt link checker (+https://github.com/ImpliCrypt/ImpliCrypt)'

/** Maps each link in the catalog, without its fragment, to the record fields that use it. */
export async function collectLinks(data: string): Promise<Map<string, string[]>> {
  const links = new Map<string, string[]>()
  const files = (await readdir(join(data, 'implications'))).filter((name) => name.endsWith('.json')).sort()
  for (const name of files) {
    const file = `data/implications/${name}`
    const implication = JSON.parse(await readFile(join(data, 'implications', name), 'utf8')) as Implication
    const fields: [string, string | undefined][] = [
      ['/paper/url', implication.paper.url],
      ['/mechanization/paper/url', implication.mechanization?.paper.url],
      ['/mechanization/artifact', implication.mechanization?.artifact],
    ]
    for (const [path, value] of fields) {
      if (value === undefined) continue
      const url = new URL(value)
      url.hash = ''
      const locations = links.get(url.href) ?? []
      locations.push(`${file} ${path}`)
      links.set(url.href, locations)
    }
  }
  return links
}

/**
 * The Handle System API endpoint for a doi.org or hdl.handle.net link. Querying the resolver
 * confirms that the identifier exists without visiting publisher sites that block automated requests.
 */
function handleApiUrl(url: string): string | undefined {
  const match = /^https:\/\/(?:dx\.)?(doi\.org|hdl\.handle\.net)\/([^?#]+)$/i.exec(url)
  return match ? `https://${match[1].toLowerCase()}/api/handles/${match[2]}` : undefined
}

function describeError(error: unknown): string {
  const cause = (error as { cause?: { code?: string; message?: string } }).cause
  return cause?.code ?? cause?.message ?? (error as Error).message ?? String(error)
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
}

export async function checkUrl(url: string, options: CheckOptions = {}): Promise<LinkResult> {
  const { fetch: request = fetch, retries = 2, delay = 2000, timeout = 30_000 } = options
  const api = handleApiUrl(url)
  let last: LinkResult = { status: 'unverified', detail: 'not checked' }

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await new Promise((done) => setTimeout(done, delay * 2 ** (attempt - 1)))

    let response: Response
    try {
      response = await request(api ?? url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeout),
        headers: { 'User-Agent': USER_AGENT, Accept: api ? 'application/json' : '*/*' },
      })
    } catch (error) {
      last = isTimeout(error)
        ? { status: 'unverified', detail: 'timed out' }
        : { status: 'broken', detail: describeError(error) }
      continue
    }

    const { status } = response
    if (api && (status === 200 || status === 404)) {
      const body = (await response.json().catch(() => ({}))) as { responseCode?: number }
      if (body.responseCode === 1) return { status: 'ok', detail: 'identifier resolves' }
      if (body.responseCode === 100) return { status: 'broken', detail: 'identifier not found' }
      return { status: 'unverified', detail: `unexpected resolver response ${body.responseCode ?? status}` }
    }

    await response.body?.cancel().catch(() => {})
    if (status >= 200 && status < 300) return { status: 'ok', detail: `HTTP ${status}` }
    if (status === 404 || status === 410) return { status: 'broken', detail: `HTTP ${status}` }
    // 401 and 403 usually mean a bot wall or paywall rather than a missing page.
    last = { status: 'unverified', detail: `HTTP ${status}` }
    if (status !== 429 && status < 500) break
  }

  return last
}

/** Checks links on different hosts in parallel and links on the same host one at a time. */
export async function checkLinks(urls: Iterable<string>, options: CheckOptions = {}): Promise<Map<string, LinkResult>> {
  const byHost = new Map<string, string[]>()
  for (const url of urls) {
    const host = new URL(url).host
    byHost.set(host, [...(byHost.get(host) ?? []), url])
  }
  const results = new Map<string, LinkResult>()
  await Promise.all([...byHost.values()].map(async (hostUrls) => {
    for (const url of hostUrls) results.set(url, await checkUrl(url, options))
  }))
  return results
}

function table(entries: [string, LinkResult][], links: Map<string, string[]>): string {
  const rows = entries.map(([url, { detail }]) => {
    const used = (links.get(url) ?? []).map((location) => `\`${location}\``).join('<br>')
    return `| ${url.replaceAll('|', '%7C')} | ${detail} | ${used} |`
  })
  return ['| Link | Result | Used in |', '| --- | --- | --- |', ...rows].join('\n')
}

export function formatReport(links: Map<string, string[]>, results: Map<string, LinkResult>): string {
  const entries = [...results].sort(([a], [b]) => a.localeCompare(b))
  const broken = entries.filter(([, result]) => result.status === 'broken')
  const unverified = entries.filter(([, result]) => result.status === 'unverified')
  const lines = [
    '## Paper links',
    '',
    `Checked ${results.size} links: ${broken.length} broken, ${unverified.length} could not be verified.`,
  ]
  if (broken.length) {
    lines.push('', '### Broken', '', 'Replace each link with a working copy of the same paper or proof.', '', table(broken, links))
  }
  if (unverified.length) {
    lines.push(
      '', '### Could not verify', '',
      'These sites refused or did not answer the automated request. Check them in a browser.', '',
      table(unverified, links),
    )
  }
  return `${lines.join('\n')}\n`
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { report: { type: 'string' } },
  })
  // An optional directory argument checks another catalog, as in validate-data.ts.
  const data = positionals[0] ? resolve(positionals[0]) : fileURLToPath(new URL('../data/', import.meta.url))
  const links = await collectLinks(data)
  const results = await checkLinks(links.keys())

  const broken = [...results.values()].filter(({ status }) => status === 'broken').length
  for (const [url, { status, detail }] of [...results].sort(([a], [b]) => a.localeCompare(b))) {
    if (status === 'ok') continue
    console.log(`${status === 'broken' ? 'BROKEN' : 'UNVERIFIED'} ${url} (${detail})`)
    for (const location of links.get(url) ?? []) console.log(`  ${location}`)
  }
  const unverified = [...results.values()].filter(({ status }) => status === 'unverified').length
  console.log(`Checked ${results.size} links: ${broken} broken, ${unverified} could not be verified.`)

  const report = formatReport(links, results)
  if (values.report) await writeFile(values.report, report)
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report)
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `broken=${broken}\n`)
  if (broken) process.exitCode = 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
