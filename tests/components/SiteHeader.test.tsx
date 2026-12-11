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
    const home = screen.getByRole('link', { name: 'ImpliCrypt' })
    expect(home).toHaveAttribute('href', '/')
    expect(home).toHaveAttribute('aria-current', 'page')
    unmount()

    render(<SiteHeader current="graph" />)
    expect(screen.getByRole('link', { name: 'ImpliCrypt' })).not.toHaveAttribute('aria-current')
  })

  it('links to the About page and marks it as current there', () => {
    const { unmount } = render(<SiteHeader current="home" />)
    const about = screen.getByRole('link', { name: 'About' })
    expect(about).toHaveAttribute('href', '/about')
    expect(about).not.toHaveAttribute('aria-current')
    unmount()

    render(<SiteHeader current="about" />)
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'ImpliCrypt' })).not.toHaveAttribute('aria-current')
  })

  it('opens the repository in a new tab', () => {
    render(<SiteHeader current="graph" />)
    const repository = screen.getByRole('link', { name: /GitHub\s*repository \(opens in a new tab\)/ })
    expect(repository).toHaveAttribute('target', '_blank')
    expect(repository).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it('applies and remembers the chosen theme', async () => {
    const user = userEvent.setup()
    render(<SiteHeader current="graph" />)
    const system = screen.getByRole('button', { name: 'System theme' })
    const dark = screen.getByRole('button', { name: 'Dark theme' })
    expect(system).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(dark)
    expect(dark).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('implicrypt-theme')).toBe('dark')

    await user.click(system)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('implicrypt-theme')).toBeNull()
  })

  it('restores a stored theme', () => {
    localStorage.setItem('implicrypt-theme', 'dark')
    render(<SiteHeader current="graph" />)
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
