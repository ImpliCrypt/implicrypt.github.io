import { render as renderElement, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AboutPage } from '../../src/AboutPage'

const render = () => renderElement(<MemoryRouter initialEntries={['/about']}><AboutPage /></MemoryRouter>)

describe('AboutPage', () => {
  it('names the maintainers and links to their pages', () => {
    render()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('About')
    expect(document.title).toBe('About · ImpliCrypt')
    expect(screen.getByRole('link', { name: /^Davide Carnemolla/ })).toHaveAttribute('href', 'https://herbrant.github.io')
    expect(screen.getByRole('link', { name: /^Francesco Migliaro/ })).toHaveAttribute('href', 'https://pur2all.github.io')
  })

  it('points to the form, the graph and the maintainers for suggestions and corrections', () => {
    render()
    const section = screen.getByRole('region', { name: 'Suggestions and corrections' })
    expect(within(section).getByRole('link', { name: 'Suggest a result' })).toHaveAttribute('href', '/suggest')
    expect(within(section).getByRole('link', { name: 'graph' })).toHaveAttribute('href', '/graph')
    expect(within(section).getByText('davide.carnemolla (at) phd.unict.it')).not.toHaveAttribute('href')
    expect(within(section).getByText('migliaro (at) irif.fr')).not.toHaveAttribute('href')
    expect(section.querySelector('a[href^="mailto:"]')).toBeNull()
  })

  it('lists the steps of a pull request in order', () => {
    render()
    const steps = within(screen.getByRole('list', { name: 'How to submit a pull request' })).getAllByRole('listitem')
    expect(steps).toHaveLength(8)
    expect(steps[0]).toHaveTextContent(/^Sign in to GitHub/)
    expect(steps[3]).toHaveTextContent('npm ci')
    expect(steps[4]).toHaveTextContent('npm run validate:data')
    expect(steps[7]).toHaveTextContent(/Open pull request/)
  })
})
