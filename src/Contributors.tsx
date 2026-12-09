import type { ReactNode } from 'react'
import { ExternalAnchor } from './ExternalAnchor'
import { JointResult } from './JointResult'
import { repositoryUrl } from './repository'

/** Who has contributed to the repository, as `scripts/contributors.ts` summarizes it at build time. */
export interface ContributorSummary {
  /** The number of GitHub users with commits on the default branch. */
  total: number
  /** The logins of the latest commit authors, most recent first. */
  recent: string[]
}

function counted(count: number, singular: string, plural: string) {
  return { acronym: count.toLocaleString('en'), name: count === 1 ? singular : plural }
}

/**
 * The introduction in `children` and the latest contributors, beside the contributors and the cited papers drawn
 * as the two premises that jointly imply ImpliCrypt. Without a summary, the contributors premise has no count and
 * the list is left out.
 */
export function Contributors({ summary, papers, children }: {
  summary: ContributorSummary | null
  papers: number
  children?: ReactNode
}) {
  const people = summary ? counted(summary.total, 'contributor', 'contributors') : undefined
  const cited = counted(papers, 'paper cited', 'papers cited')
  const claim = `${people ? `${people.acronym} ${people.name}` : 'Contributors'} and ${cited.acronym} ${cited.name} together imply ImpliCrypt`

  return (
    <div className="contributors-layout">
      <div className="contributors-text">
        {children}
        {summary && summary.recent.length > 0 && (
          <>
            <h3 id="recent-contributors-title">Recently contributed</h3>
            <ul className="recent-contributors" aria-labelledby="recent-contributors-title">
              {summary.recent.map((login) => (
                <li key={login}>
                  <ExternalAnchor href={`https://github.com/${encodeURIComponent(login)}`} icon={false}>
                    {login}
                  </ExternalAnchor>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="contribute-links">
          <ExternalAnchor href={`${repositoryUrl}/graphs/contributors`}>All contributors on GitHub</ExternalAnchor>
        </div>
      </div>

      <figure className="hero-graph contributors-graph">
        <JointResult
          premises={[
            { key: 'contributors', kind: 'assumption', ...(people ?? { acronym: 'Contributors' }) },
            { key: 'papers', kind: 'assumption', ...cited },
          ]}
          conclusion={{ key: 'implicrypt', kind: 'primitive', acronym: 'ImpliCrypt' }}
        />
        <figcaption><span className="hero-graph-claim">{claim}</span></figcaption>
      </figure>
    </div>
  )
}
