import type { Logger, Plugin } from 'vite'
import type { ContributorSummary } from '../src/Contributors'

// Summarizes who has contributed to the repository for the home page. The build asks the GitHub API, so the
// browser never does. When GitHub cannot be reached the summary is null and the build still succeeds, because a
// third-party outage should not block a change.

/** A GitHub account as the contributors and commits endpoints describe it. */
export interface Account {
  login: string
  type: string
}

export interface Commit {
  /** Null when the commit email does not belong to a GitHub account. */
  author: Account | null
}

export interface FetchOptions {
  token?: string
  fetch?: typeof fetch
  /** Milliseconds before a request is abandoned. */
  timeout?: number
}

export const moduleId = 'virtual:contributors'
const resolvedModuleId = `\0${moduleId}`
const pageSize = 100
const recentCount = 8

const isPerson = (account: Account | null | undefined): account is Account => account?.type === 'User'

/** Counts the people among the contributors and lists the latest commit authors, leaving out bots. */
export function summarize(contributors: Account[], commits: Commit[], count = recentCount): ContributorSummary {
  const recent: string[] = []
  for (const { author } of commits) {
    if (recent.length === count) break
    if (isPerson(author) && !recent.includes(author.login)) recent.push(author.login)
  }
  // GitHub caches the contributor list, so a first-time author may appear among the commits first.
  const people = new Set([...contributors.filter(isPerson).map(({ login }) => login), ...recent])
  return { total: people.size, recent }
}

/** Reads the contributors and the latest commits of `owner/name` from the GitHub API. Rejects on any failure. */
export async function fetchContributorSummary(repository: string, options: FetchOptions = {}) {
  const { token, fetch: request = fetch, timeout = 10_000 } = options
  const get = async <T>(path: string): Promise<T> => {
    const response = await request(`https://api.github.com/repos/${repository}/${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'implicrypt-build',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(timeout),
    })
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`)
    return await response.json() as T
  }

  const contributors: Account[] = []
  for (let page = 1; ; page++) {
    const batch = await get<Account[]>(`contributors?per_page=${pageSize}&page=${page}`)
    contributors.push(...batch)
    if (batch.length < pageSize) break
  }
  const commits = await get<Commit[]>(`commits?per_page=${pageSize}`)
  return summarize(contributors, commits)
}

/**
 * Provides `virtual:contributors`, whose default export is the contributor summary of `repository`, or null
 * when GitHub cannot be reached. Tests get null without a network request. Uses `GITHUB_TOKEN` when set.
 */
export function contributors({ repository }: { repository: string }): Plugin {
  let logger: Logger | undefined
  let summary: Promise<ContributorSummary | null> | undefined

  const load = async () => {
    if (process.env.VITEST) return null
    try {
      return await fetchContributorSummary(repository, { token: process.env.GITHUB_TOKEN || undefined })
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      logger?.warn(`Could not read the contributors from GitHub, so the home page leaves them out: ${reason}`)
      return null
    }
  }

  return {
    name: 'implicrypt:contributors',
    configResolved(config) {
      logger = config.logger
    },
    resolveId(id) {
      return id === moduleId ? resolvedModuleId : undefined
    },
    async load(id) {
      if (id !== resolvedModuleId) return
      summary ??= load()
      return `export default ${JSON.stringify(await summary)}`
    },
  }
}
