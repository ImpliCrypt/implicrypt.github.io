import { describe, expect, it } from 'vitest'
import { bibtexEntry, citationKey, referenceCount, resultBibtex, viewBibtex } from '../../src/bibtex'
import { implicationById, implications, separationById, separations } from '../../src/catalog'
import type { Implication, Paper } from '../../src/catalog'
import { escapeLatex, escapeTitle } from '../../src/latex'

const paper: Paper = {
  title: 'A Practical Public Key Cryptosystem',
  authors: ['Ronald Cramer', 'Victor Shoup'],
  year: 1998,
  url: 'https://example.org/cs.pdf',
  locator: 'Theorem 1',
}

describe('LaTeX escaping', () => {
  it('escapes special characters, accents and dashes', () => {
    expect(escapeLatex('50% & $5 #1 a_b {x} ~ ^')).toBe('50\\% \\& \\$5 \\#1 a\\_b \\{x\\} \\textasciitilde{} \\textasciicircum{}')
    expect(escapeLatex('Béguelin, Grégoire, Gödel, Ç, ı, Łukasz')).toBe("B{\\'e}guelin, Gr{\\'e}goire, G{\\\"o}del, {\\c C}, {\\i}, {\\L}ukasz")
    expect(escapeLatex('Diffie–Hellman — í')).toBe("Diffie--Hellman --- {\\'\\i}")
  })

  it('braces acronyms and names with inner capitals in titles', () => {
    expect(escapeTitle('RSA-OAEP Is Secure under the RSA Assumption')).toBe('{RSA-OAEP} Is Secure under the {RSA} Assumption')
    expect(escapeTitle('The McEliece and Diffie–Hellman problems')).toBe('The {McEliece} and {Diffie--Hellman} problems')
  })
})

describe('BibTeX', () => {
  it('builds keys from the first author, year and first significant title word', () => {
    expect(citationKey(paper)).toBe('cramer1998practical')
    expect(citationKey({ ...paper, title: 'On the Security of Joint Signature', authors: ['Zanella Béguelin'] }))
      .toBe('beguelin1998security')
  })

  it('falls back to @misc and takes the DOI from a doi.org link', () => {
    const entry = bibtexEntry({ ...paper, url: 'https://doi.org/10.1007/3-540-48910-X_16' })
    expect(entry).toMatch(/^@misc\{cramer1998practical,\n/)
    expect(entry).toContain('  author = {Ronald Cramer and Victor Shoup},')
    expect(entry).toContain('  doi    = {10.1007/3-540-48910-X_16},')
    expect(entry).toMatch(/\n\}$/)
  })

  it('places the venue in the field of the entry type', () => {
    const entry = bibtexEntry({ ...paper, type: 'inproceedings', venue: 'CRYPTO ’98', pages: '13–25', doi: '10.1007/BFb0055717' })
    expect(entry).toMatch(/^@inproceedings\{/)
    expect(entry).toContain("  booktitle = {CRYPTO '98},")
    expect(entry).toContain('  pages     = {13--25},')
    expect(entry).toContain('  doi       = {10.1007/BFb0055717},')
    expect(bibtexEntry({ ...paper, type: 'article', venue: 'J. Cryptology' })).toContain('journal = {J. Cryptology}')
  })

  it('cites the proof and the machine-checked proof of a result with their locators', () => {
    const result = implicationById.get('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')!
    const bib = resultBibtex(result)
    expect(bib.match(/^@\w+\{(\w+),/gm)).toEqual(['@inproceedings{cramer1998practical,', '@inproceedings{barthe2011computer,'])
    expect(bib).toContain(`: ${result.paper.locator}`)
    expect(bib).toContain(`machine-checked in EasyCrypt: ${result.mechanization!.paper.locator}`)
    expect(bib).toContain('Gr{\\\'e}goire')
  })

  it('lists each paper of a view once and gives colliding keys suffixes', () => {
    const base: Implication = { id: 'a-to-b', premises: ['owf'], conclusion: 'prg', statement: 's', paper }
    const same = { ...base, id: 'c-to-d', premises: ['prg'], conclusion: 'owf', paper: { ...paper, url: `${paper.url}#page=3` } }
    const other = { ...base, id: 'e-to-f', paper: { ...paper, title: 'Practical Other Paper', url: 'https://example.org/2' } }
    const bib = viewBibtex([base, same, other], 'https://implicrypt.example/#/graph')
    expect(bib.match(/^@/gm)).toHaveLength(2)
    expect(bib).toContain('@misc{cramer1998practicala,')
    expect(bib).toContain('@misc{cramer1998practicalb,')
    expect(bib).toMatch(/^% ImpliCrypt view with 3 results\n% https:\/\/implicrypt\.example\/#\/graph\n/)
    expect(referenceCount([base, same, other])).toBe(2)
    expect(bib).not.toContain('#page=')
  })

  it('deduplicates DOI links with query strings, page fragments and encoded slashes', () => {
    const urls = ['https://doi.org/10.1007/abc%2Fdef#page=5', 'https://dx.doi.org/10.1007/abc/def?source=index']
    const results = urls.map((url) => ({ ...implicationById.get('owf-to-prg-hastad-1999')!, paper: { ...paper, url } }))
    const bib = viewBibtex(results, 'https://example.org')
    expect(bib.match(/^@/gm)).toHaveLength(1)
    expect(bib).toMatch(/doi\s*= \{10\.1007\/abc\/def\}/)
  })

  it('cites a separation with a struck arrow in its comment', () => {
    const separation = separationById.get('owf-not-to-crhf-simon-1998')!
    const bib = resultBibtex(separation)
    expect(bib).toMatch(/^% One-way functions ↛ Collision-resistant hash functions: /)
    expect(bib.match(/^@/gm)).toHaveLength(1)
  })

  it('lists a paper shared by several separations once', () => {
    const shared = separations.filter(({ paper: { url } }) => url === 'https://doi.org/10.1109/FOCS.2008.67')
    expect(shared).toHaveLength(2)
    const bib = viewBibtex(shared, 'https://implicrypt.example/#/graph')
    expect(bib.match(/^@/gm)).toHaveLength(1)
    expect(bib.match(/ ↛ Identity-based encryption: /g)).toHaveLength(2)
  })

  it('gives every paper in the catalog a unique key', () => {
    const results = [...implications, ...separations]
    const keys = viewBibtex(results, 'https://example.org').match(/^@\w+\{([^,]+),/gm)!
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toHaveLength(referenceCount(results))
  })
})
