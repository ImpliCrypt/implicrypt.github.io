import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Contributors } from '../../src/Contributors'
import { repositoryUrl } from '../../src/repository'

const allContributors = /^All contributors on GitHub\s*\(opens in a new tab\)$/

describe('Contributors', () => {
  it('shows the counts as the premises that imply ImpliCrypt', () => {
    render(<Contributors summary={{ total: 1214, recent: ['alice'] }} papers={96} />)
    expect(screen.getByText('1,214 contributors and 96 papers cited together imply ImpliCrypt')).toBeInTheDocument()
  })

  it('uses the singular for one contributor or paper', () => {
    render(<Contributors summary={{ total: 1, recent: ['alice'] }} papers={1} />)
    expect(screen.getByText('1 contributor and 1 paper cited together imply ImpliCrypt')).toBeInTheDocument()
  })

  it('links the latest contributors and the full list on GitHub', () => {
    render(<Contributors summary={{ total: 3, recent: ['bob', 'alice'] }} papers={2} />)
    const list = screen.getByRole('list', { name: 'Recently contributed' })
    const links = within(list).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['https://github.com/bob', 'https://github.com/alice'])
    expect(links[0]).toHaveAccessibleName(/^bob\s*\(opens in a new tab\)$/)
    expect(links[0]).toHaveAttribute('target', '_blank')

    expect(screen.getByRole('link', { name: allContributors }))
      .toHaveAttribute('href', `${repositoryUrl}/graphs/contributors`)
  })

  it('leaves out the count and the list without a summary', () => {
    render(<Contributors summary={null} papers={96} />)
    expect(screen.getByText('Contributors and 96 papers cited together imply ImpliCrypt')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Recently contributed' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: allContributors })).toBeInTheDocument()
  })
})
