// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fetchContributorSummary, summarize } from '../../scripts/contributors'
import type { Account } from '../../scripts/contributors'

const user = (login: string): Account => ({ login, type: 'User' })
const bot: Account = { login: 'dependabot[bot]', type: 'Bot' }

/** A fetch that answers each request with the next handler result and records the requests. */
function fakeFetch(handler: (url: URL) => Response) {
  const requests: { url: URL; headers: Record<string, string> }[] = []
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    requests.push({ url, headers: init?.headers as Record<string, string> })
    return handler(url)
  }) as typeof globalThis.fetch
  return { fetch, requests }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('contributor summary', () => {
  it('counts people and lists the latest distinct commit authors, leaving out bots', () => {
    const summary = summarize(
      [user('alice'), user('bob'), bot],
      [
        { author: user('bob') },
        { author: bot },
        { author: null },
        { author: user('alice') },
        { author: user('bob') },
        { author: user('carol') },
      ],
    )
    // Carol's first commit is not yet in GitHub's cached contributor list.
    expect(summary).toEqual({ total: 3, recent: ['bob', 'alice', 'carol'] })
  })

  it('stops the recent list at the given count', () => {
    const commits = Array.from({ length: 12 }, (_, index) => ({ author: user(`user${index}`) }))
    expect(summarize([], commits).recent).toEqual(commits.slice(0, 8).map(({ author }) => author.login))
    expect(summarize([], commits, 2).recent).toEqual(['user0', 'user1'])
  })

  it('reads every page of contributors and the latest commits', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => user(`user${index}`))
    const { fetch, requests } = fakeFetch((url) => {
      if (url.pathname.endsWith('/contributors')) {
        return json(url.searchParams.get('page') === '1' ? firstPage : [user('last'), bot])
      }
      return json([{ author: user('last') }, { author: user('user3') }])
    })

    const summary = await fetchContributorSummary('owner/repo', { fetch })

    expect(summary).toEqual({ total: 101, recent: ['last', 'user3'] })
    expect(requests.map(({ url }) => `${url.pathname}${url.search}`)).toEqual([
      '/repos/owner/repo/contributors?per_page=100&page=1',
      '/repos/owner/repo/contributors?per_page=100&page=2',
      '/repos/owner/repo/commits?per_page=100',
    ])
    expect(requests[0].headers).not.toHaveProperty('Authorization')
    expect(requests[0].headers['User-Agent']).toBe('implicrypt-build')
  })

  it('authenticates with the token when one is given', async () => {
    const { fetch, requests } = fakeFetch(() => json([]))
    await fetchContributorSummary('owner/repo', { fetch, token: 'secret' })
    expect(requests.every(({ headers }) => headers.Authorization === 'Bearer secret')).toBe(true)
  })

  it.each([403, 500])('rejects when GitHub answers %i', async (status) => {
    const { fetch } = fakeFetch(() => json({ message: 'no' }, status))
    await expect(fetchContributorSummary('owner/repo', { fetch })).rejects.toThrow(String(status))
  })

  it('rejects on a network error', async () => {
    const fetch = (async () => { throw new TypeError('fetch failed') }) as typeof globalThis.fetch
    await expect(fetchContributorSummary('owner/repo', { fetch })).rejects.toThrow('fetch failed')
  })
})
