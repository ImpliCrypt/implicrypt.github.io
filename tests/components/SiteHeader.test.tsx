import { render as renderElement, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { SiteHeader } from '../../src/SiteHeader'

const render = (element: ReactElement) => renderElement(<MemoryRouter>{element}</MemoryRouter>)

describe('SiteHeader', () => {
  it('marks the current page', () => {
    const { unmount } = render(<SiteHeader current="atlas" />)
    expect(screen.getByRole('link', { name: 'CryptoAtlas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'About' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about')
    unmount()

    render(<SiteHeader current="about" />)
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page')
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
