import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bibtexEntry } from '../../src/bibtexEntry'
import { implicationById, separationById } from '../../src/catalog'
import { SuggestPage } from '../../src/SuggestPage'
import { editResultUrl, recordJson } from '../../src/suggestion'

function renderSuggestPage(url = '/suggest') {
  const user = userEvent.setup()
  render(<MemoryRouter initialEntries={[url]}><SuggestPage /></MemoryRouter>)
  return user
}

type User = ReturnType<typeof userEvent.setup>

const field = (name: string | RegExp) => screen.getByLabelText(name)
const submitButton = () => screen.getByRole('button', { name: /^(Open on GitHub|Copy JSON for GitHub)/ })
const status = () => document.querySelector('.suggest-outcome')!

const entry = `@article{lovelace1999collision,
  author  = {Lovelace, Ada and Turing, Alan},
  title   = {Collision-Free Hashing from One-Way Functions},
  journal = {Journal of Examples},
  year    = {1999},
  pages   = {13--25},
}`

/** Pastes text into a field, as `user.type` reads braces as key names. */
async function paste(user: User, control: HTMLElement, text: string) {
  await user.click(control)
  await user.paste(text)
}

async function fillPaper(user: User) {
  const paper = within(screen.getByRole('region', { name: 'Proof reference' }))
  await paste(user, paper.getByLabelText('BibTeX entry'), entry)
  await user.type(paper.getByLabelText('Link'), 'https://example.org/paper.pdf')
  await user.type(paper.getByLabelText('Proof location'), 'Theorem 1')
}

beforeEach(() => {
  // jsdom does not scroll, and the error summary links scroll to their fields.
  Element.prototype.scrollIntoView = vi.fn()
})

describe('SuggestPage', () => {
  it('writes a new result and opens it on GitHub with the file filled in', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const user = renderSuggestPage()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suggest a result')
    expect(document.title).toBe('Suggest a result · ImpliCrypt')

    await user.selectOptions(field('Premise'), 'owf')
    await user.selectOptions(field('Conclusion'), 'crhf')
    expect(field('Record ID')).toHaveValue('')
    expect(field('Record ID')).toHaveAttribute('readonly')
    await user.type(field('Statement'), 'One-way functions imply collision-resistant hashing.')
    await fillPaper(user)
    expect(field('Record ID')).toHaveValue('owf-to-crhf-lovelace-1999')
    expect(screen.getByText('data/implications/owf-to-crhf-lovelace-1999.json')).toBeInTheDocument()

    await user.click(submitButton())
    expect(screen.queryByRole('heading', { name: /^Fix/ })).not.toBeInTheDocument()
    expect(open).toHaveBeenCalledOnce()
    const [url, target, features] = open.mock.lastCall!
    expect(target).toBe('_blank')
    expect(features).toContain('noopener')
    const params = new URL(String(url)).searchParams
    expect(params.get('filename')).toBe('owf-to-crhf-lovelace-1999.json')
    expect(JSON.parse(params.get('value')!)).toEqual({
      id: 'owf-to-crhf-lovelace-1999',
      premises: ['owf'],
      conclusion: 'crhf',
      statement: 'One-way functions imply collision-resistant hashing.',
      paper: {
        title: 'Collision-Free Hashing from One-Way Functions',
        authors: ['Ada Lovelace', 'Alan Turing'],
        year: 1999,
        url: 'https://example.org/paper.pdf',
        locator: 'Theorem 1',
        type: 'article',
        venue: 'Journal of Examples',
        pages: '13–25',
      },
    })
    expect(status()).toHaveTextContent('GitHub opened data/implications/owf-to-crhf-lovelace-1999.json in a new tab')
    expect(within(status() as HTMLElement).getByRole('link', { name: /open the file on GitHub/ })).toHaveAttribute('href', String(url))
  })

  it('lists the fields to fix, focuses the list and links each entry to its field', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const user = renderSuggestPage()
    await user.click(submitButton())

    const summary = screen.getByRole('heading', { name: 'Fix these 6 fields before submitting' }).parentElement!
    expect(summary).toHaveFocus()
    expect(open).not.toHaveBeenCalled()
    expect(field('Conclusion')).toHaveAttribute('aria-invalid', 'true')
    expect(field('Conclusion')).toHaveAccessibleDescription(/^Error: Choose the conclusion\./)

    await user.click(within(summary).getByRole('link', { name: 'Choose the conclusion.' }))
    expect(field('Conclusion')).toHaveFocus()

    await user.selectOptions(field('Conclusion'), 'prg')
    expect(field('Conclusion')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByRole('heading', { name: 'Fix these 5 fields before submitting' })).toBeInTheDocument()
  })

  it('reports a malformed value when the reader leaves the field', async () => {
    const user = renderSuggestPage()
    const paper = within(screen.getByRole('region', { name: 'Proof reference' }))
    await user.click(paper.getByLabelText('BibTeX entry'))
    await user.tab()
    expect(paper.getByLabelText('BibTeX entry')).not.toHaveAttribute('aria-invalid')

    await user.type(paper.getByLabelText('Link'), 'http://example.org/paper.pdf')
    await user.tab()
    expect(paper.getByLabelText('Link')).toHaveAccessibleDescription(/^Error: Link to the paper over HTTPS/)
  })

  it('adds and removes joint premises and names the record after them', async () => {
    const user = renderSuggestPage()
    await fillPaper(user)
    await user.selectOptions(field('Premise'), 'ddh')
    await user.selectOptions(field('Conclusion'), 'ind-cca2-pke')

    await user.click(screen.getByRole('button', { name: 'Add another premise' }))
    expect(field('Premise 2')).toHaveFocus()
    expect(screen.getByRole('group', { name: 'Premises' })).toBeInTheDocument()
    await user.selectOptions(field('Premise 2'), 'uowhf')
    expect(field('Record ID')).toHaveValue('ddh-and-uowhf-to-ind-cca2-pke-lovelace-1999')

    await user.click(screen.getByRole('button', { name: 'Remove premise 1' }))
    expect(field('Premise')).toHaveValue('uowhf')
    expect(field('Premise')).toHaveFocus()
    expect(field('Record ID')).toHaveValue('uowhf-to-ind-cca2-pke-lovelace-1999')
  })

  it('adds a letter to the ID of a result the catalog already has', async () => {
    const user = renderSuggestPage()
    await user.selectOptions(field('Premise'), 'owf')
    await user.selectOptions(field('Conclusion'), 'prg')
    const paper = within(screen.getByRole('region', { name: 'Proof reference' }))
    await paste(user, paper.getByLabelText('BibTeX entry'), entry.replace('Lovelace, Ada', 'H{\\aa}stad, Johan'))
    expect(field('Record ID')).toHaveValue('owf-to-prg-hastad-1999-b')
    expect(screen.getByText('data/implications/owf-to-prg-hastad-1999-b.json')).toBeInTheDocument()
  })

  it('reports the first problem of a BibTeX entry', async () => {
    const user = renderSuggestPage()
    const paper = within(screen.getByRole('region', { name: 'Proof reference' }))
    const bibtex = paper.getByLabelText('BibTeX entry')
    await paste(user, bibtex, entry.replace('13--25', '13 to 25'))
    await user.tab()
    expect(bibtex).toHaveAccessibleDescription(/^Error: Write the pages field of the BibTeX entry as a page or a range/)

    await user.clear(bibtex)
    await paste(user, bibtex, '@article{key, title = {Unclosed}')
    expect(bibtex).toHaveAccessibleDescription(/^Error: Fix the BibTeX entry: the entry is not closed\./)

    await user.clear(bibtex)
    await paste(user, bibtex, entry)
    expect(bibtex).not.toHaveAttribute('aria-invalid')
    expect(screen.getByLabelText('JSON record')).toHaveTextContent('"Ada Lovelace", "Alan Turing"')
  })

  it('adds a machine-checked proof only when it is switched on', async () => {
    const user = renderSuggestPage()
    const section = within(screen.getByRole('region', { name: /^Machine-checked proof/ }))
    expect(section.queryByLabelText('Proof assistant')).not.toBeInTheDocument()

    await user.click(section.getByRole('checkbox', { name: /proves this result in a proof assistant/ }))
    await user.selectOptions(section.getByLabelText('Proof assistant'), 'EasyCrypt')
    expect(screen.getByLabelText('JSON record')).toHaveTextContent('"tool": "EasyCrypt"')

    await user.click(section.getByRole('checkbox', { name: /proves this result in a proof assistant/ }))
    expect(screen.getByLabelText('JSON record')).not.toHaveTextContent('mechanization')
  })

  it('loads a result for a correction and copies the changed JSON for GitHub’s editor', async () => {
    const original = implicationById.get('owf-to-prg-hastad-1999')!
    const user = renderSuggestPage('/suggest?edit=owf-to-prg-hastad-1999')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suggest a correction')
    expect(document.title).toBe('Suggest a correction · ImpliCrypt')
    expect(field('Premise')).toHaveValue('owf')
    expect(field('Record ID')).toHaveValue('owf-to-prg-hastad-1999')
    expect(field('Record ID')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('JSON record')).toHaveTextContent(recordJson(original).replace(/\s+/g, ' ').trim())
    expect(screen.getByText('No changes yet.')).toBeInTheDocument()
    const paper = within(screen.getByRole('region', { name: 'Proof reference' }))
    expect(paper.getByLabelText('BibTeX entry')).toHaveValue(bibtexEntry(original.paper, undefined, { url: false }))
    expect(paper.getByLabelText('Link')).toHaveValue(original.paper.url)

    await user.click(submitButton())
    expect(status()).toHaveTextContent('Edit a field before submitting a correction.')

    await user.clear(field('Statement'))
    await user.type(field('Statement'), 'A corrected statement.')
    expect(screen.getByText('Changed: statement.')).toBeInTheDocument()
    await user.click(submitButton())

    const copied = JSON.parse(await navigator.clipboard.readText())
    expect(copied).toEqual({ ...original, statement: 'A corrected statement.' })
    expect(status()).toHaveTextContent('The JSON is on your clipboard.')
    expect(within(status() as HTMLElement).getByRole('link', { name: /^Open data\/implications\/owf-to-prg-hastad-1999\.json on GitHub/ }))
      .toHaveAttribute('href', editResultUrl('owf-to-prg-hastad-1999'))
    expect(status()).not.toHaveTextContent('Rename')
  })

  it('renames the file of a correction that changes the ID', async () => {
    const original = implicationById.get('owf-to-prg-hastad-1999')!
    const user = renderSuggestPage('/suggest?edit=owf-to-prg-hastad-1999')
    await user.selectOptions(field('Conclusion'), 'crhf')
    expect(field('Record ID')).toHaveValue('owf-to-crhf-hastad-1999')
    expect(field('Record ID')).toHaveAccessibleDescription(/^The ID changes from owf-to-prg-hastad-1999/)
    expect(screen.getByText('Changed: ID, conclusion.')).toBeInTheDocument()
    await user.click(submitButton())

    expect(JSON.parse(await navigator.clipboard.readText())).toEqual({ ...original, id: 'owf-to-crhf-hastad-1999', conclusion: 'crhf' })
    expect(within(status() as HTMLElement).getByRole('link', { name: /^Open data\/implications\/owf-to-prg-hastad-1999\.json on GitHub/ }))
      .toHaveAttribute('href', editResultUrl('owf-to-prg-hastad-1999'))
    expect(status()).toHaveTextContent('Rename the file to data/implications/owf-to-crhf-hastad-1999.json in the editor.')
  })

  it.each(['resolve', 'reject'] as const)('ignores a stale clipboard %s after an edit', async (settlement) => {
    const user = renderSuggestPage('/suggest?edit=owf-to-prg-hastad-1999')
    let finishCopy!: () => void
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementationOnce(() => new Promise<void>((resolve, reject) => {
      finishCopy = settlement === 'resolve' ? resolve : () => reject(new Error('Clipboard blocked'))
    }))
    await user.type(field('Statement'), ' First edit.')
    await user.click(submitButton())
    await user.type(field('Statement'), ' Second edit.')
    await act(async () => finishCopy())
    expect(status()).toBeEmptyDOMElement()
  })

  it('keeps the confirmation from the latest submission when a previous copy fails later', async () => {
    const user = renderSuggestPage('/suggest?edit=owf-to-prg-hastad-1999')
    let failFirst!: () => void
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementationOnce(() => new Promise<void>((_, reject) => {
      failFirst = () => reject(new Error('Clipboard blocked'))
    })).mockResolvedValueOnce(undefined)
    await user.type(field('Statement'), ' Correction.')
    await user.click(submitButton())
    await user.click(submitButton())
    expect(status()).toHaveTextContent('The JSON is on your clipboard.')
    await act(async () => failFirst())
    expect(status()).toHaveTextContent('The JSON is on your clipboard.')
  })

  it('writes a separation with its ruled-out reductions in its own directory', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const user = renderSuggestPage()
    expect(screen.getByRole('radio', { name: 'Implication' })).toBeChecked()
    expect(screen.queryByLabelText('Ruled-out reductions')).not.toBeInTheDocument()

    await user.selectOptions(field('Premise'), 'owf')
    await user.selectOptions(field('Conclusion'), 'prg')
    await fillPaper(user)
    expect(field('Record ID')).toHaveValue('owf-to-prg-lovelace-1999')
    await user.click(screen.getByRole('radio', { name: 'Separation' }))
    expect(field('Record ID')).toHaveValue('owf-not-to-prg-lovelace-1999')
    expect(field('Conclusion')).toHaveAccessibleDescription('What the premises do not imply.')
    expect(screen.queryByRole('checkbox', { name: /random oracle model/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /^Machine-checked proof/ })).not.toBeInTheDocument()

    await user.type(field('Statement'), 'No black-box construction.')
    await user.click(submitButton())
    expect(screen.getByRole('link', { name: 'Choose the class of reductions the paper rules out.' })).toBeInTheDocument()
    expect(open).not.toHaveBeenCalled()

    await user.selectOptions(field('Ruled-out reductions'), 'semi-black-box')
    expect(field('Ruled-out reductions')).toHaveAccessibleDescription(/its security proof may use the adversary’s code/)
    expect(screen.getByText('data/separations/owf-not-to-prg-lovelace-1999.json')).toBeInTheDocument()
    await user.click(submitButton())
    const url = new URL(String(open.mock.lastCall![0]))
    expect(url.pathname).toMatch(/\/new\/main\/data\/separations$/)
    expect(Object.keys(JSON.parse(url.searchParams.get('value')!)))
      .toEqual(['id', 'premises', 'conclusion', 'statement', 'reduction', 'paper'])
  })

  it('loads a separation for a correction', async () => {
    const original = separationById.get('owf-not-to-crhf-simon-1998')!
    const user = renderSuggestPage('/suggest?edit=owf-not-to-crhf-simon-1998')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suggest a correction')
    expect(screen.getByText(/^Correct the separation from One-way functions to Collision-resistant hash functions/))
      .toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Separation' })).not.toBeInTheDocument()
    expect(field('Ruled-out reductions')).toHaveValue('relativizing')
    expect(screen.getByLabelText('JSON record')).toHaveTextContent(recordJson(original).replace(/\s+/g, ' ').trim())

    await user.selectOptions(field('Ruled-out reductions'), 'semi-black-box')
    expect(screen.getByText('Changed: ruled-out reductions.')).toBeInTheDocument()
    await user.click(submitButton())
    expect(JSON.parse(await navigator.clipboard.readText())).toEqual({ ...original, reduction: 'semi-black-box' })
    expect(within(status() as HTMLElement).getByRole('link', { name: /^Open data\/separations\/owf-not-to-crhf-simon-1998\.json on GitHub/ }))
      .toHaveAttribute('href', editResultUrl('owf-not-to-crhf-simon-1998', 'separation'))
  })

  it('falls back to a new result for an unknown ID', () => {
    renderSuggestPage('/suggest?edit=missing')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suggest a result')
    expect(screen.getByText(/No result has the ID/)).toHaveTextContent('No result has the ID missing.')
    expect(field('Record ID')).toHaveValue('')
  })
})
