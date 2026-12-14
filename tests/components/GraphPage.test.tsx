import { ReactFlowProvider } from '@xyflow/react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import type { Location } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { GraphPage } from '../../src/GraphPage'
import { concepts, implications, separations } from '../../src/catalog'
import type { ViewSettings } from '../../src/graph'
import * as layout from '../../src/layout'
import { countsText } from '../views'

let currentLocation: Location | undefined

function LocationProbe() {
  currentLocation = useLocation()
  return null
}

function renderGraphPage(url = '/graph') {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[url]}>
      <ReactFlowProvider><GraphPage /></ReactFlowProvider>
      <LocationProbe />
    </MemoryRouter>,
  )
  return user
}

const currentSearch = () => currentLocation?.search

const index = () => within(document.getElementById('concept-results')!)
const details = () => within(document.getElementById('details')!)
const counts = () => document.querySelector('.graph-counts')!.textContent
const countsFor = (settings: Partial<ViewSettings>) => countsText(concepts, implications, separations, settings)
const fullCounts = `${concepts.length} concepts${implications.length} results${separations.length} separations`
const search = () => screen.getByRole('searchbox', { name: 'Search concepts' })

async function selectConcept(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(index().getByRole('button', { name: new RegExp(name) }))
}

async function openDisplay(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByText('Display'))
}

describe('Graph concept index', () => {
  it('lists every concept and counts the full graph', () => {
    renderGraphPage()
    expect(index().getAllByRole('button')).toHaveLength(concepts.length)
    expect(counts()).toBe(fullCounts)
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
  })

  it('searches names and aliases with every word', async () => {
    const user = renderGraphPage()
    await user.type(search(), 'lwe')
    expect(index().getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Decisional learning with errorsLWE',
    ])

    await user.clear(search())
    await user.type(search(), 'pseudorandom gen')
    expect(index().getAllByRole('button')).toHaveLength(1)
    expect(index().getByRole('button')).toHaveTextContent('Pseudorandom generators')

    await user.clear(search())
    await user.type(search(), 'diffie-hellman')
    expect(index().getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Bilinear Diffie–HellmanBDH',
      'Decisional Diffie–HellmanDDH',
    ])

    await user.type(search(), 'xyz')
    expect(index().queryAllByRole('button')).toHaveLength(0)
    expect(index().getByRole('status')).toHaveTextContent('No matching concepts')

    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(search()).toHaveValue('')
    expect(search()).toHaveFocus()
    expect(index().getAllByRole('button')).toHaveLength(concepts.length)
  })

  it('selects the first result when Enter is pressed in the search field', async () => {
    const user = renderGraphPage()
    await user.type(search(), 'DDH{Enter}')

    expect(details().getByRole('heading', { level: 3, name: 'Decisional Diffie–Hellman' })).toBeInTheDocument()
    expect(index().getByRole('button', { name: /Decisional Diffie–Hellman/ })).toHaveAttribute('aria-pressed', 'true')
    const outgoing = details().getByRole('heading', { name: 'Outgoing' }).closest('section')!
    const cramerShoup = within(outgoing).getByRole('button', { name: /IND-CCA2 public-key encryption/ })
    expect(cramerShoup).toHaveTextContent('All premises required')
    expect(within(outgoing).getAllByRole('button')).toHaveLength(
      implications.filter(({ premises }) => premises.includes('ddh')).length,
    )
    expect(details().queryByRole('heading', { name: 'Incoming' })).not.toBeInTheDocument()
  })
})

describe('Graph details', () => {
  it('opens a joint implication and navigates back to a premise', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Decisional Diffie–Hellman')
    await user.click(details().getByRole('button', { name: /IND-CCA2 public-key encryption/ }))

    const title = details().getByRole('heading', { level: 3, name: 'IND-CCA2 public-key encryption' })
    expect(title).toHaveFocus()
    expect(details().getByText('Implication')).toBeInTheDocument()
    expect(details().getByRole('heading', { name: 'Required together' })).toBeInTheDocument()
    expect(details().getByText(/A Practical Public Key Cryptosystem/)).toBeInTheDocument()
    expect(details().getByText('Theorem 1')).toBeInTheDocument()
    const reference = details().getByRole('heading', { name: 'Proof reference' }).closest('section')!
    const paper = within(reference).getByRole('link', { name: /Open paper/ })
    expect(paper).toHaveAttribute('href', expect.stringMatching(/^https:\/\//))
    expect(paper).toHaveAttribute('target', '_blank')
    expect(paper).toHaveAttribute('rel', 'noopener noreferrer')

    const mechanization = details().getByRole('heading', { name: 'Machine-checked proof' }).closest('section')!
    expect(mechanization).toHaveTextContent('Verified in EasyCrypt')
    expect(mechanization).toHaveTextContent('Computer-Aided Security Proofs for the Working Cryptographer')
    expect(within(mechanization).getByRole('link', { name: /Open paper/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\//))
    expect(within(mechanization).getByRole('link', { name: /View formal proof/ })).toHaveAttribute('target', '_blank')

    await user.click(details().getByRole('button', { name: 'Universal one-way hash functions' }))
    expect(details().getByRole('heading', { level: 3, name: 'Universal one-way hash functions' })).toHaveFocus()
  })

  it('opens a separation with the reductions it rules out and its reference', async () => {
    const user = renderGraphPage('/graph?separation=owf-not-to-crhf-simon-1998')
    expect(details().getByRole('heading', { level: 3, name: 'Collision-resistant hash functions' })).toBeInTheDocument()
    expect(details().getByText('Separation')).toBeInTheDocument()
    expect(details().getByText('Relativizing separation.')).toBeInTheDocument()
    expect(details().getByRole('heading', { name: 'Premise' })).toBeInTheDocument()
    const reference = details().getByRole('heading', { name: 'Separation reference' }).closest('section')!
    expect(reference).toHaveTextContent('Finding Collisions on a One-Way Street')
    expect(within(reference).getByRole('link', { name: /Open paper/ })).toHaveAttribute('href', 'https://doi.org/10.1007/BFb0054137')
    expect(details().getByRole('link', { name: 'Suggest a correction' })).toHaveAttribute('href', '/suggest?edit=owf-not-to-crhf-simon-1998')

    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await user.click(details().getByRole('button', { name: 'Copy BibTeX' }))
    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^% One-way functions ↛ Collision-resistant hash functions: /))

    await user.click(details().getByRole('button', { name: 'One-way functions' }))
    expect(details().getByRole('heading', { level: 3, name: 'One-way functions' })).toHaveFocus()
  })

  it('lists the separations into and out of a concept', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Collision-resistant hash functions')
    const notImplied = details().getByRole('heading', { name: 'Not implied by' }).closest('section')!
    const owf = within(notImplied).getByRole('button', { name: /One-way functions/ })
    expect(owf).toHaveTextContent('Relativizing')
    expect(details().queryByRole('heading', { name: 'Does not imply' })).not.toBeInTheDocument()

    await user.click(owf)
    expect(details().getByRole('heading', { level: 3, name: 'Collision-resistant hash functions' })).toHaveFocus()
    expect(details().getByText('Separation')).toBeInTheDocument()
    await waitFor(() => expect(currentSearch()).toBe('?lastConcept=crhf&separation=owf-not-to-crhf-simon-1998'))
  })

  it('labels a single premise and clears the selection', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Pseudorandom permutations')
    await user.click(details().getByRole('button', { name: /Pseudorandom functions/ }))
    expect(details().getByRole('heading', { name: 'Premise' })).toBeInTheDocument()
    expect(details().queryByRole('heading', { name: 'Machine-checked proof' })).not.toBeInTheDocument()

    await user.click(details().getByRole('button', { name: 'Clear selection' }))
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
    expect(details().getByRole('heading', { name: 'Details' })).toHaveFocus()
  })
})

describe('Graph focus', () => {
  it('enables focus after a concept is selected and applies direction and depth', async () => {
    const user = renderGraphPage()
    const focus = screen.getByRole('button', { name: 'Focus' })
    expect(focus).toBeDisabled()

    await selectConcept(user, 'Pseudorandom generators')
    expect(focus).toBeEnabled()
    await user.click(focus)
    expect(focus).toHaveAttribute('aria-pressed', 'true')
    expect(details().getByRole('button', { name: 'Show full graph' })).toHaveAttribute('aria-pressed', 'true')

    const direction = screen.getByRole('combobox', { name: 'Direction' })
    const depth = screen.getByRole('combobox', { name: 'Depth' })
    await user.selectOptions(direction, 'incoming')
    await user.selectOptions(depth, '1')
    const incoming = countsFor({ focusId: 'prg', direction: 'incoming', depth: 1 })
    expect(counts()).toBe(incoming)

    await user.selectOptions(direction, 'outgoing')
    const outgoing = countsFor({ focusId: 'prg', direction: 'outgoing', depth: 1 })
    expect(counts()).toBe(outgoing)

    await user.click(screen.getByRole('button', { name: 'Full graph' }))
    expect(screen.queryByRole('combobox', { name: 'Direction' })).not.toBeInTheDocument()
    expect(counts()).toBe(fullCounts)
  })

  it('keeps an implication selected while the traversal still shows it', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'One-way functions')
    await user.click(screen.getByRole('button', { name: 'Focus' }))
    const outgoing = details().getByRole('heading', { name: 'Outgoing' }).closest('section')!
    await user.click(within(outgoing).getByRole('button', { name: /Pseudorandom generators/ }))
    expect(details().getByText('Implication')).toBeInTheDocument()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Depth' }), '1')
    expect(details().getByText('Implication')).toBeInTheDocument()

    // At one step, incoming focus on OWF shows only results that conclude OWF.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Direction' }), 'incoming')
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
  })

  it('widens the direction to show an implication opened from the details', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'One-way functions')
    await user.click(screen.getByRole('button', { name: 'Focus' }))
    const direction = screen.getByRole('combobox', { name: 'Direction' })
    await user.selectOptions(direction, 'outgoing')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Depth' }), '1')

    const incoming = details().getByRole('heading', { name: 'Incoming' }).closest('section')!
    await user.click(within(incoming).getByRole('button', { name: /Pseudorandom generators/ }))
    expect(details().getByRole('heading', { level: 3, name: 'One-way functions' })).toBeInTheDocument()
    expect(direction).toHaveValue('both')
    expect(counts()).toBe(countsFor({ focusId: 'owf', depth: 1 }))
  })

  it('widens the direction to show a separation opened from the details', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Collision-resistant hash functions')
    await user.click(screen.getByRole('button', { name: 'Focus' }))
    const direction = screen.getByRole('combobox', { name: 'Direction' })
    await user.selectOptions(direction, 'outgoing')

    const notImplied = details().getByRole('heading', { name: 'Not implied by' }).closest('section')!
    await user.click(within(notImplied).getByRole('button', { name: /One-way functions/ }))
    expect(details().getByText('Separation')).toBeInTheDocument()
    expect(direction).toHaveValue('both')
    expect(counts()).toBe(countsFor({ focusId: 'crhf' }))
  })

  it('closes an implication when entering a focus that does not contain it', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'One-way functions')
    await user.click(screen.getByRole('button', { name: 'Focus' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Direction' }), 'incoming')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Depth' }), '1')
    await user.click(screen.getByRole('button', { name: 'Full graph' }))

    const outgoing = details().getByRole('heading', { name: 'Outgoing' }).closest('section')!
    await user.click(within(outgoing).getByRole('button', { name: /Pseudorandom generators/ }))
    expect(details().getByText('Implication')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Focus' }))
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
  })
})

describe('Graph display settings', () => {
  it('filters concept kinds and leaves focus on a hidden concept', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Decisional Diffie–Hellman')
    await user.click(screen.getByRole('button', { name: 'Focus' }))

    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Assumptions' }))

    const assumptions = concepts.filter(({ kind }) => kind === 'assumption')
    expect(index().getAllByRole('button')).toHaveLength(concepts.length - assumptions.length)
    expect(index().queryByRole('button', { name: /Decisional Diffie–Hellman/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Full graph' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Focus' })).toBeDisabled()
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()

    const usesAssumption = ({ premises, conclusion }: { premises: string[]; conclusion: string }) =>
      [...premises, conclusion].some((id) => assumptions.some((assumption) => assumption.id === id))
    const shownResults = implications.filter((result) => !usesAssumption(result)).length
    const shownSeparations = separations.filter((result) => !usesAssumption(result)).length
    expect(counts()).toBe(
      `${concepts.length - assumptions.length} concepts${shownResults} results${shownSeparations} separations`,
    )
  })

  it('shows the hidden kinds that an implication opened from the details needs', async () => {
    const user = renderGraphPage()
    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Assumptions' }))
    await selectConcept(user, 'Universal one-way hash functions')
    await user.click(details().getByRole('button', { name: /IND-CCA2 public-key encryption/ }))

    expect(details().getByRole('heading', { name: 'Required together' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Assumptions' })).toBeChecked()
    expect(counts()).toBe(countsFor({}))
  })

  it('closes an implication that depends on a hidden kind', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Universal one-way hash functions')
    await user.click(details().getByRole('button', { name: /IND-CCA2 public-key encryption/ }))

    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Assumptions' }))
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
  })

  it('marks a random-oracle result and hides it with the Random oracle results setting', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'RSA assumption')
    const outgoing = details().getByRole('heading', { name: 'Outgoing' }).closest('section')!
    const signature = within(outgoing).getByRole('button', { name: /EUF-CMA digital signatures/ })
    expect(signature).toHaveTextContent('Random oracle model')
    await user.click(signature)
    expect(details().getByText('Random oracle model.')).toBeInTheDocument()

    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Random oracle results' }))
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
    expect(counts()).toBe(countsFor({ randomOracle: false }))
    expect(countsFor({ randomOracle: false })).not.toBe(countsFor({}))
  })

  it('hides quantum-vulnerable assumptions and leaves focus on one of them', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Decisional Diffie–Hellman')
    expect(details().getByText('Broken by quantum computers.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Focus' }))

    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Quantum-vulnerable assumptions' }))

    const broken = concepts.filter(({ quantum }) => quantum === 'broken-by-shor')
    expect(index().getAllByRole('button')).toHaveLength(concepts.length - broken.length)
    expect(index().queryByRole('button', { name: /Decisional Diffie–Hellman/ })).not.toBeInTheDocument()
    expect(index().getByRole('button', { name: /Decisional learning with errors/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Full graph' })).toHaveAttribute('aria-pressed', 'true')
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
    expect(counts()).toBe(countsFor({ quantumBroken: false }))
    expect(countsFor({ quantumBroken: false })).not.toBe(countsFor({}))
    expect(currentSearch()).toBe('?quantum=0')
  })

  it('marks a post-quantum assumption in its details', async () => {
    const user = renderGraphPage()
    await selectConcept(user, 'Decisional learning with errors')
    expect(details().getByText('Believed post-quantum.')).toBeInTheDocument()
    expect(details().queryByText('Broken by quantum computers.')).not.toBeInTheDocument()
  })

  it('shows quantum-vulnerable assumptions again for an implication opened from the details', async () => {
    const user = renderGraphPage('/graph?quantum=0')
    await selectConcept(user, 'Universal one-way hash functions')
    await user.click(details().getByRole('button', { name: /IND-CCA2 public-key encryption/ }))

    expect(details().getByRole('heading', { name: 'Required together' })).toBeInTheDocument()
    await openDisplay(user)
    expect(screen.getByRole('checkbox', { name: 'Quantum-vulnerable assumptions' })).toBeChecked()
    expect(counts()).toBe(countsFor({}))
  })

  it('shows the random oracle model, machine-checked proofs and separations in the legend', () => {
    renderGraphPage()
    const legend = screen.getByRole('group', { name: 'Graph legend' })
    expect(within(legend).getByText('ROM')).toBeInTheDocument()
    expect(within(legend).getByText('Machine-checked proof').querySelector('.seal')).not.toBeNull()
    expect(within(legend).getByText('Separation').querySelector('.strike-icon')).not.toBeNull()
  })

  it('hides separations with the Separations setting and closes a selected one', async () => {
    const user = renderGraphPage('/graph?separation=owf-not-to-crhf-simon-1998')
    expect(details().getByText('Separation')).toBeInTheDocument()

    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Separations' }))
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
    expect(counts()).toBe(`${concepts.length} concepts${implications.length} results`)
    expect(counts()).toBe(countsFor({ separations: false }))
    await waitFor(() => expect(currentSearch()).toBe('?sep=0'))
  })

  it('shows separations again for a separation opened from the details', async () => {
    const user = renderGraphPage('/graph?sep=0')
    await selectConcept(user, 'One-way functions')
    const separated = details().getByRole('heading', { name: 'Does not imply' }).closest('section')!
    await user.click(within(separated).getByRole('button', { name: /Collision-resistant hash functions/ }))

    expect(details().getByText('Separation')).toBeInTheDocument()
    await openDisplay(user)
    expect(screen.getByRole('checkbox', { name: 'Separations' })).toBeChecked()
    expect(counts()).toBe(fullCounts)
  })

  it('does not report an empty graph while the layout is computed', async () => {
    renderGraphPage()
    const canvas = document.getElementById('graph-canvas')!
    expect(canvas).toHaveAttribute('data-layout-pending', 'true')
    expect(screen.queryByText('No visible concepts')).not.toBeInTheDocument()
    await waitFor(() => expect(canvas).toHaveAttribute('data-layout-pending', 'false'))
    expect(screen.queryByText('No visible concepts')).not.toBeInTheDocument()
  })

  it('discards the previous figure if the next layout fails', async () => {
    const user = renderGraphPage('/graph?focus=owf')
    await user.click(screen.getByText('Export'))
    const svg = () => screen.getByRole('button', { name: 'Download SVG' })
    await waitFor(() => expect(svg()).toBeEnabled())

    const failure = new Error('layout failed')
    const compute = vi.spyOn(layout, 'layoutGraph').mockRejectedValueOnce(failure)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await openDisplay(user)
      await user.click(screen.getByRole('button', { name: 'Vertical' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the graph layout.')
      expect(log).toHaveBeenCalledWith('Graph layout failed', failure)
      expect(screen.queryByText('No visible concepts')).not.toBeInTheDocument()
      expect(document.querySelector('.react-flow__node')).toBeNull()
      await user.click(screen.getByText('Export'))
      expect(svg()).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Download TikZ' })).toBeDisabled()
      await openDisplay(user)
      await user.click(screen.getByRole('button', { name: 'Horizontal' }))
      await user.click(screen.getByText('Export'))
      await waitFor(() => expect(svg()).toBeEnabled())
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    } finally {
      compute.mockRestore()
      log.mockRestore()
    }
  })

  it('explains an empty index when every kind is hidden', async () => {
    const user = renderGraphPage()
    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Assumptions' }))
    await user.click(screen.getByRole('checkbox', { name: 'Primitives' }))

    expect(index().getByRole('status')).toHaveTextContent('Enable a concept type in Display.')
    expect(await screen.findByText('No visible concepts')).toBeInTheDocument()
    expect(counts()).toBe('0 concepts0 results0 separations')
  })

  it('switches the layout orientation', async () => {
    const user = renderGraphPage()
    await openDisplay(user)
    const vertical = screen.getByRole('button', { name: 'Vertical' })
    expect(screen.getByRole('button', { name: 'Horizontal' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(vertical)
    expect(vertical).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Graph menus', () => {
  const menu = (label: string) => screen.getByText(label).closest('details')!

  it('close on Escape and return focus to their summary', async () => {
    const user = renderGraphPage()
    for (const label of ['Display', 'Export']) {
      await user.click(screen.getByText(label))
      expect(menu(label).open).toBe(true)
      await user.keyboard('{Escape}')
      expect(menu(label).open).toBe(false)
      expect(menu(label).querySelector('summary')).toHaveFocus()
    }
  })

  it('close when the reader presses elsewhere, including in the other menu', async () => {
    const user = renderGraphPage()
    await user.click(screen.getByText('Display'))
    await user.click(screen.getByText('Export'))
    expect(menu('Display').open).toBe(false)
    expect(menu('Export').open).toBe(true)

    await user.click(screen.getByRole('heading', { name: 'Details' }))
    expect(menu('Export').open).toBe(false)
  })

  it('stay open while the reader uses them', async () => {
    const user = renderGraphPage()
    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Citation labels' }))
    expect(menu('Display').open).toBe(true)
  })
})

describe('Shareable views', () => {
  it('opens the view a link describes', async () => {
    renderGraphPage('/graph?focus=owf&dir=outgoing&depth=2&result=owf-to-prg-hastad-1999')
    expect(counts()).toBe(countsFor({ focusId: 'owf', direction: 'outgoing', depth: 2 }))
    expect(screen.getByRole('combobox', { name: 'Direction' })).toHaveValue('outgoing')
    expect(screen.getByRole('combobox', { name: 'Depth' })).toHaveValue('2')
    expect(details().getByRole('heading', { level: 3, name: 'Pseudorandom generators' })).toBeInTheDocument()
  })

  it('keeps the URL in step with the view', async () => {
    const user = renderGraphPage()
    expect(currentSearch()).toBe('')

    await selectConcept(user, 'One-way functions')
    await waitFor(() => expect(currentSearch()).toBe('?concept=owf'))
    await user.click(screen.getByRole('button', { name: 'Focus', pressed: false }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Direction' }), 'incoming')
    await waitFor(() => expect(currentSearch()).toBe('?focus=owf&concept=owf&dir=incoming'))

    await openDisplay(user)
    await user.click(screen.getByRole('checkbox', { name: 'Random oracle results' }))
    await waitFor(() => expect(currentSearch()).toBe('?focus=owf&concept=owf&dir=incoming&rom=0'))
  })

  it('ignores unknown concepts in a link', () => {
    renderGraphPage('/graph?focus=unknown&concept=missing')
    expect(counts()).toBe(fullCounts)
    expect(details().getByRole('heading', { name: 'Reading the graph' })).toBeInTheDocument()
  })

  it('links a result to the correction form and the empty details to the suggestion form', async () => {
    const user = renderGraphPage('/graph?result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
    expect(details().getByRole('link', { name: 'Suggest a correction' }))
      .toHaveAttribute('href', '/suggest?edit=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')

    await user.click(details().getByRole('button', { name: 'Clear selection' }))
    expect(details().getByRole('link', { name: 'Suggest one' })).toHaveAttribute('href', '/suggest')
  })

  it('copies the BibTeX of a result and of the view', async () => {
    const user = renderGraphPage('/graph?result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()

    await user.click(details().getByRole('button', { name: 'Copy BibTeX' }))
    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^% .*Theorem 1\n@inproceedings\{cramer1998practical,/))
    expect(details().getByRole('button', { name: 'BibTeX copied' })).toBeInTheDocument()

    await user.click(screen.getByText('Export'))
    await user.click(screen.getByRole('button', { name: /^Copy BibTeX \d+ references$/ }))
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining(`% ImpliCrypt view with ${implications.length + separations.length} results`),
    )
    expect(writeText.mock.lastCall![0]).toContain('result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')

    await user.click(screen.getByRole('button', { name: 'Copy link to this view' }))
    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/#\/graph\?result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998$/))
  })
})
