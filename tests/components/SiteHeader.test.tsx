import { render as renderElement, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { SiteHeader } from '../../src/SiteHeader'

const render = (element: ReactElement) => renderElement(<MemoryRouter>{element}</MemoryRouter>)

describe('SiteHeader', () => {
  it('links the wordmark to the home page', () => {
    const { unmount } = render(<SiteHeader current="home" />)
    const home = screen.getByRole('link', { name: 'CryptoAtlas' })
    expect(home).toHaveAttribute('href', '/')
    expect(home).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('link', { name: 'About' })).not.toBeInTheDocument()
    unmount()

    render(<SiteHeader current="atlas" />)
    expect(screen.getByRole('link', { name: 'CryptoAtlas' })).not.toHaveAttribute('aria-current')
  })

  it('opens the repository in a new tab', () => {
    render(<SiteHeader current="atlas" />)
    const repository = screen.getByRole('link', { name: /GitHub\s*repository \(opens in a new tab\)/ })
    expect(repository).toHaveAttribute('target', '_blank')
    expect(repository).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it('applies and remembers the chosen theme', async () => {
    const user = userEvent.setup()
    render(<SiteHeader current="atlas" />)
    const system = screen.getByRole('button', { name: 'System theme' })
    const dark = screen.getByRole('button', { name: 'Dark theme' })
    expect(system).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(dark)
    expect(dark).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('cryptoatlas-theme')).toBe('dark')

    await user.click(system)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('cryptoatlas-theme')).toBeNull()
  })

  it('restores a stored theme', () => {
    localStorage.setItem('cryptoatlas-theme', 'dark')
    render(<SiteHeader current="atlas" />)
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
