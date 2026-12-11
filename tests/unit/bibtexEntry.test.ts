import { describe, expect, it } from 'vitest'
import { bibtexEntry, bibtexNames, parseBibtex, readBibtex } from '../../src/bibtexEntry'
import { implications, separations } from '../../src/catalog'
import type { Paper } from '../../src/catalog'
import { escapeLatex, escapeTitle, unescapeLatex } from '../../src/latex'

const papers: Paper[] = [...implications, ...separations].flatMap((result) =>
  'mechanization' in result && result.mechanization ? [result.paper, result.mechanization.paper] : [result.paper])

function read(text: string) {
  const reading = readBibtex(text)
  if (!('paper' in reading)) throw new Error(`Unexpected error: ${JSON.stringify(reading.error)}`)
  return reading.paper
}

describe('unescapeLatex', () => {
  it('decodes accents in every form, letter macros and escaped specials', () => {
    expect(unescapeLatex("B{\\'e}guelin, Gr\\'{e}goire, G\\\"odel, {\\c C}, {\\i}, {\\L}ukasz, H{\\aa}stad, {\\ss}"))
      .toBe('Béguelin, Grégoire, Gödel, Ç, ı, Łukasz, Håstad, ß')
    expect(unescapeLatex("{\\'\\i}, \\v{s}, {\\u a}, \\H{o}, \\~n, \\^{e}")).toBe('í, š, ă, ő, ñ, ê')
    expect(unescapeLatex('50\\% \\& \\$5 \\#1 a\\_b \\{x\\} \\textasciitilde{} \\textasciicircum{}')).toBe('50% & $5 #1 a_b {x} ~ ^')
  })

  it('decodes dashes and quotes, and drops braces, math shifts and formatting macros', () => {
    expect(unescapeLatex("Diffie--Hellman --- CRYPTO '98, ``quoted'' and `single'")).toBe('Diffie–Hellman — CRYPTO ’98, “quoted” and ‘single’')
    expect(unescapeLatex('{RSA-OAEP} is \\emph{Secure} for $k$-wise\n  {I}ndependence')).toBe('RSA-OAEP is Secure for k-wise Independence')
    expect(unescapeLatex('Zero~Knowledge')).toBe('Zero Knowledge')
  })

  it('reverses escapeLatex and escapeTitle on every title, author and venue in the catalog', () => {
    for (const paper of papers) {
      expect(unescapeLatex(escapeTitle(paper.title))).toBe(paper.title)
      for (const author of paper.authors) expect(unescapeLatex(escapeLatex(author))).toBe(author)
      if (paper.venue) expect(unescapeLatex(escapeLatex(paper.venue))).toBe(paper.venue)
    }
  })
})

describe('bibtexNames', () => {
  it('writes every name first name first', () => {
    expect(bibtexNames('Cramer, Ronald and Victor Shoup')).toEqual(['Ronald Cramer', 'Victor Shoup'])
    expect(bibtexNames('van Heijst, Eug{\\`e}ne AND Zanella B{\\\'e}guelin, Santiago')).toEqual(['Eugène van Heijst', 'Santiago Zanella Béguelin'])
    expect(bibtexNames('King, Jr, Martin and {Barnes and Noble}')).toEqual(['Martin King Jr', 'Barnes and Noble'])
    expect(bibtexNames('Goldreich, Oded and others')).toEqual(['Oded Goldreich'])
    expect(bibtexNames('Alexander Sandro and Andersen')).toEqual(['Alexander Sandro', 'Andersen'])
  })
})

describe('parseBibtex', () => {
  it('skips comments and expands @string macros and concatenations', () => {
    const parsed = parseBibtex(`
      % A comment with no entry.
      @comment{ignored, title = {Other}}
      @string{ crypto = "Advances in Cryptology" }
      @InProceedings(Key:1998,
        Title = "A {"}Quoted{"} Title",
        booktitle = crypto # { --- CRYPTO '98},
        month = aug,
        year = 1998
      )`)
    expect(parsed).toEqual({
      entry: {
        type: 'inproceedings',
        key: 'Key:1998',
        fields: new Map([
          ['title', 'A {"}Quoted{"} Title'],
          ['booktitle', "Advances in Cryptology --- CRYPTO '98"],
          ['month', 'aug'],
          ['year', '1998'],
        ]),
      },
    })
  })

  it('reports a missing entry, several entries, syntax errors and unknown macros', () => {
    expect(parseBibtex('')).toEqual({ error: { kind: 'missing' } })
    expect(parseBibtex('@misc{a, title = {A}}\n@misc{b, title = {B}}')).toEqual({ error: { kind: 'several' } })
    expect(parseBibtex('@misc{a, title = {A}')).toEqual({ error: { kind: 'syntax', detail: 'the entry is not closed' } })
    expect(parseBibtex('@misc{a, title = {A}} }')).toEqual({ entry: expect.anything() })
    expect(parseBibtex('@misc{a, title {A}}')).toEqual({ error: { kind: 'syntax', detail: 'the field title has no = sign' } })
    expect(parseBibtex('@misc{a, title = {A} year = 1999}'))
      .toEqual({ error: { kind: 'syntax', detail: 'a comma is missing between two fields' } })
    expect(parseBibtex('@misc{a, title = "A}')).toEqual({ error: { kind: 'syntax', detail: 'a closing brace has no opening brace' } })
    expect(parseBibtex('@article{a, journal = jacm}')).toEqual({ error: { kind: 'macro', name: 'jacm' } })
  })
})

describe('readBibtex', () => {
  it('reads a Google Scholar entry, which has no link', () => {
    expect(read(`@inproceedings{cramer1998practical,
  title={A practical public key cryptosystem provably secure against adaptive chosen ciphertext attack},
  author={Cramer, Ronald and Shoup, Victor},
  booktitle={Annual international cryptology conference},
  pages={13--25},
  year={1998},
  organization={Springer}
}`)).toEqual({
      title: 'A practical public key cryptosystem provably secure against adaptive chosen ciphertext attack',
      authors: ['Ronald Cramer', 'Victor Shoup'],
      year: '1998',
      type: 'inproceedings',
      venue: 'Annual international cryptology conference',
      doi: '',
      pages: '13–25',
      link: '',
    })
  })

  it('reads a DBLP entry, whose url is the DOI link', () => {
    const paper = read(`@inproceedings{DBLP:conf/crypto/CramerS98,
  author       = {Ronald Cramer and
                  Victor Shoup},
  editor       = {Hugo Krawczyk},
  title        = {A Practical Public Key Cryptosystem Provably Secure Against Adaptive
                  Chosen Ciphertext Attack},
  booktitle    = {Advances in Cryptology - {CRYPTO} '98},
  series       = {Lecture Notes in Computer Science},
  volume       = {1462},
  pages        = {13--25},
  publisher    = {Springer},
  year         = {1998},
  url          = {https://doi.org/10.1007/BFb0055717},
  doi          = {10.1007/BFB0055717},
  biburl       = {https://dblp.org/rec/conf/crypto/CramerS98.bib}
}`)
    expect(paper.title).toBe('A Practical Public Key Cryptosystem Provably Secure Against Adaptive Chosen Ciphertext Attack')
    expect(paper.authors).toEqual(['Ronald Cramer', 'Victor Shoup'])
    expect(paper.venue).toBe('Advances in Cryptology - CRYPTO ’98')
    expect(paper.link).toBe('https://doi.org/10.1007/BFb0055717')
    expect(paper.doi).toBe('10.1007/BFB0055717')
  })

  it('reads an IACR ePrint entry and an arXiv entry', () => {
    const eprint = read(`@misc{cryptoeprint:2004/332,
      author = {Victor Shoup},
      title = {Sequences of games: a tool for taming complexity in security proofs},
      howpublished = {Cryptology {ePrint} Archive, Paper 2004/332},
      year = {2004},
      url = {https://eprint.iacr.org/2004/332}
    }`)
    expect(eprint).toMatchObject({ type: 'misc', venue: 'Cryptology ePrint Archive, Paper 2004/332', link: 'https://eprint.iacr.org/2004/332' })

    const arxiv = read(`@article{regev2009lattices,
      author = {Regev, Oded}, title = {On Lattices, Learning with Errors},
      date = {2009-09}, eprint = {2401.03703}, archivePrefix = {arXiv}, howpublished = {\\url{https://example.org}}
    }`)
    expect(arxiv).toMatchObject({ type: 'article', year: '2009', venue: '', link: 'https://arxiv.org/abs/2401.03703' })
  })

  it('maps entry types to the catalog types and their venue fields', () => {
    const venue = (type: string, field: string) => read(`@${type}{k, ${field} = {Venue}}`)
    expect(venue('conference', 'booktitle')).toMatchObject({ type: 'inproceedings', venue: 'Venue' })
    expect(venue('incollection', 'booktitle')).toMatchObject({ type: 'inproceedings', venue: 'Venue' })
    expect(venue('book', 'publisher')).toMatchObject({ type: 'book', venue: 'Venue' })
    expect(venue('techreport', 'institution')).toMatchObject({ type: 'techreport', venue: 'Venue' })
    expect(venue('phdthesis', 'school')).toMatchObject({ type: 'misc', venue: 'Venue' })
    expect(venue('article', 'booktitle')).toMatchObject({ type: 'article', venue: '' })
  })

  it('reads back the entry it writes for every catalog paper', () => {
    for (const paper of papers) {
      const reading = read(bibtexEntry(paper, undefined, { url: false }))
      expect(reading).toMatchObject({
        title: paper.title,
        authors: paper.authors,
        year: String(paper.year),
        type: paper.type ?? 'misc',
        venue: paper.venue ?? '',
        pages: paper.pages ?? '',
      })
    }
  })
})
