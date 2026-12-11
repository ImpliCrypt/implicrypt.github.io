// One BibTeX entry: written for a paper by the exports, and read back by the Suggest a result form. This module
// does not load the catalog.
import { doiFromUrl } from './doi'
import { asciiLetters, escapeLatex, escapeTitle, unescapeLatex } from './latex'
import { firstAuthorSurname } from './model'
import type { Paper } from './model'

type PaperType = NonNullable<Paper['type']>

// Words skipped when a citation key takes the first word of the title, as Google Scholar does.
const stopWords = new Set(['a', 'an', 'the', 'on', 'of', 'for', 'and', 'in', 'to', 'with', 'from', 'how', 'is'])

const venueField = {
  article: 'journal',
  inproceedings: 'booktitle',
  book: 'publisher',
  techreport: 'institution',
  misc: 'howpublished',
} as const satisfies Record<PaperType, string>

/** A key such as `cramer1998practical`: first author's surname, year and first significant title word. */
export function citationKey(paper: Paper) {
  const surname = asciiLetters(firstAuthorSurname(paper)) || 'anonymous'
  const word = paper.title.split(/[\s‐-―-]+/).map(asciiLetters).find((part) => part && !stopWords.has(part))
  return `${surname}${paper.year}${word ?? ''}`
}

/** The link to a paper without a fragment: records may point to a page, but an entry cites the whole paper. */
export function paperUrl(paper: Paper) {
  return paper.url.replace(/#.*$/, '')
}

export function paperDoi(paper: Paper) {
  return paper.doi ?? doiFromUrl(paper.url) ?? undefined
}

/**
 * A BibTeX entry for a paper. Papers without a `type` become `@misc` entries. With `url: false`, the entry leaves
 * out the link, as the Suggest a result form asks for it separately.
 */
export function bibtexEntry(paper: Paper, key = citationKey(paper), { url = true } = {}) {
  const type = paper.type ?? 'misc'
  const fields: [string, string | undefined][] = [
    ['author', paper.authors.map((author) => escapeLatex(author.trim())).join(' and ')],
    ['title', escapeTitle(paper.title)],
    [venueField[type], paper.venue && escapeLatex(paper.venue)],
    ['year', String(paper.year)],
    ['pages', paper.pages?.replace(/[-–]+/, '--')],
    ['doi', paperDoi(paper)],
    ['url', url ? paperUrl(paper) : undefined],
  ]
  const present = fields.filter((field): field is [string, string] => field[1] !== undefined)
  const width = Math.max(...present.map(([name]) => name.length))
  const lines = present.map(([name, value]) => `  ${name.padEnd(width)} = {${value}},`)
  return `@${type}{${key},\n${lines.join('\n')}\n}`
}

/** Why a text is not one BibTeX entry. */
export type BibtexError =
  | { kind: 'missing' }
  | { kind: 'several' }
  | { kind: 'syntax'; detail: string }
  | { kind: 'macro'; name: string }

/** The fields of a BibTeX entry, with their LaTeX left in. */
export interface RawBibtexEntry {
  type: string
  key: string
  /** Lowercase field names and their values. */
  fields: Map<string, string>
}

class BibtexSyntaxError extends Error {
  constructor(readonly error: BibtexError) {
    super(error.kind)
  }
}

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * Reads the single entry of a BibTeX text. Text outside entries, `@comment` and `@preamble` are skipped, and
 * `@string` macros are expanded.
 */
export function parseBibtex(text: string): { entry: RawBibtexEntry } | { error: BibtexError } {
  let index = 0
  const macros = new Map(months.map((month) => [month, month]))
  const entries: RawBibtexEntry[] = []
  const fail = (detail: string): never => { throw new BibtexSyntaxError({ kind: 'syntax', detail }) }

  const skipSpace = () => { while (/\s/.test(text[index] ?? '')) index++ }

  function name() {
    const match = /^[^\s"#%'(),={}]+/.exec(text.slice(index))
    if (!match) return undefined
    index += match[0].length
    return match[0]
  }

  /** A braced or quoted text, with `index` on its opening delimiter. Returns the text inside. */
  function delimited(close: '}' | '"') {
    const start = ++index
    let depth = 0
    while (index < text.length) {
      const character = text[index]
      if (character === '\\') index++
      else if (character === '{') depth++
      else if (character === '}' && depth > 0) depth--
      else if (character === close && depth === 0) return text.slice(start, index++)
      else if (character === '}') fail('a closing brace has no opening brace')
      index++
    }
    return fail(close === '"' ? 'a quote is not closed' : 'a brace is not closed')
  }

  function value() {
    let output = ''
    for (;;) {
      skipSpace()
      const character = text[index]
      if (character === '{') output += delimited('}')
      else if (character === '"') output += delimited('"')
      else {
        const word = name()
        if (word === undefined) fail('a field has no value after =')
        else if (/^\d+$/.test(word)) output += word
        else {
          const expansion = macros.get(word.toLowerCase())
          if (expansion === undefined) throw new BibtexSyntaxError({ kind: 'macro', name: word })
          output += expansion
        }
      }
      skipSpace()
      if (text[index] !== '#') return output
      index++
    }
  }

  function body(close: string, read: () => void) {
    skipSpace()
    while (text[index] !== close) {
      if (index >= text.length) fail('the entry is not closed')
      read()
      skipSpace()
      if (index >= text.length) fail('the entry is not closed')
      if (text[index] === ',') {
        index++
        skipSpace()
      } else if (text[index] !== close) fail('a comma is missing between two fields')
    }
    index++
  }

  function field(fields: Map<string, string>) {
    const key = name()
    if (key === undefined) fail('a field has no name')
    skipSpace()
    if (text[index] !== '=') fail(`the field ${key} has no = sign`)
    index++
    const content = value()
    const lower = key!.toLowerCase()
    if (!fields.has(lower)) fields.set(lower, content)
  }

  try {
    for (;;) {
      const at = text.indexOf('@', index)
      if (at === -1) break
      index = at + 1
      skipSpace()
      const type = name()?.toLowerCase()
      if (type === undefined) fail('an @ is not followed by an entry type')
      skipSpace()
      const open = text[index]
      if (open !== '{' && open !== '(') fail(`the @${type} entry does not open with a brace`)
      const close = open === '{' ? '}' : ')'
      if (type === 'comment' || type === 'preamble') {
        if (open === '{') delimited('}')
        else index = text.indexOf(')', index) + 1 || fail('the entry is not closed')
        continue
      }
      index++
      if (type === 'string') {
        body(close, () => {
          const key = name()
          if (key === undefined) fail('a @string has no name')
          skipSpace()
          if (text[index] !== '=') fail(`the @string ${key} has no = sign`)
          index++
          macros.set(key!.toLowerCase(), value())
        })
        continue
      }
      skipSpace()
      const key = /^[^\s,{}()]*/.exec(text.slice(index))![0]
      index += key.length
      skipSpace()
      const fields = new Map<string, string>()
      if (text[index] === ',') {
        index++
        body(close, () => field(fields))
      } else if (text[index] === close) index++
      else fail('the citation key is not followed by a comma')
      entries.push({ type: type!, key, fields })
    }
  } catch (error) {
    if (error instanceof BibtexSyntaxError) return { error: error.error }
    throw error
  }
  if (!entries.length) return { error: { kind: 'missing' } }
  if (entries.length > 1) return { error: { kind: 'several' } }
  return { entry: entries[0] }
}

/** Splits a BibTeX text at a separator outside braces. */
function splitTopLevel(text: string, separator: RegExp) {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (character === '\\') index++
    else if (character === '{') depth++
    else if (character === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0) {
      const match = separator.exec(text.slice(index))
      if (match?.index === 0) {
        parts.push(text.slice(start, index))
        index += match[0].length - 1
        start = index + 1
      }
    }
  }
  parts.push(text.slice(start))
  return parts
}

/**
 * The names of a BibTeX `author` field, each written first name first, as the catalog lists them: `Cramer, Ronald`
 * becomes `Ronald Cramer`, and `King, Jr, Martin` becomes `Martin King Jr`. `and others` is left out.
 */
export function bibtexNames(field: string) {
  return splitTopLevel(field, /^\s+and\s+/i)
    .map((name) => splitTopLevel(name, /^,/).map(unescapeLatex))
    .filter((parts) => !(parts.length === 1 && parts[0].toLowerCase() === 'others'))
    .map((parts) => {
      const [last, ...others] = parts
      if (!others.length) return last
      const first = others.at(-1)!
      const suffix = others.length > 1 ? others.slice(0, -1).join(' ') : ''
      return [first, last, suffix].filter(Boolean).join(' ')
    })
    .filter(Boolean)
}

const entryTypes: Record<string, PaperType> = {
  article: 'article',
  inproceedings: 'inproceedings',
  conference: 'inproceedings',
  incollection: 'inproceedings',
  book: 'book',
  techreport: 'techreport',
  report: 'techreport',
}

const venueFields: Record<PaperType, string[]> = {
  article: ['journal', 'journaltitle'],
  inproceedings: ['booktitle'],
  book: ['publisher'],
  techreport: ['institution'],
  misc: ['howpublished', 'publisher', 'school', 'institution', 'organization'],
}

/** The paper fields that a BibTeX entry gives, as text. Missing fields are empty. */
export interface BibtexPaper {
  title: string
  authors: string[]
  year: string
  type: PaperType
  venue: string
  doi: string
  pages: string
  /** The entry's `url`, or else a link made from its DOI or arXiv identifier. */
  link: string
}

/** Removes the LaTeX escapes some exports put in links and DOIs. */
function rawText(text: string) {
  return text.replace(/\\([_%&#$~])/g, '$1').replace(/[{}]/g, '').trim()
}

/** The paper a BibTeX entry describes. */
export function readBibtex(text: string): { paper: BibtexPaper } | { error: BibtexError } {
  const parsed = parseBibtex(text)
  if ('error' in parsed) return parsed
  const { fields } = parsed.entry
  const get = (name: string) => fields.get(name) ?? ''
  const type = entryTypes[parsed.entry.type] ?? 'misc'
  // Some exports put a link in `howpublished`, which is not a venue.
  const venue = venueFields[type].map((name) => unescapeLatex(get(name))).find((text) => text && !/^https?:/i.test(text)) ?? ''
  const year = unescapeLatex(get('year')) || /^\d{4}/.exec(rawText(get('date')))?.[0] || ''
  const doi = rawText(get('doi'))
  const eprint = rawText(get('eprint'))
  const archive = rawText(get('archiveprefix') || get('eprinttype')).toLowerCase()
  const url = rawText(get('url')).replace(/^http:\/\/((?:dx\.)?doi\.org\/)/i, 'https://$1')
  const doiLink = /^10\.\S+$/.test(doi) ? `https://doi.org/${doi}` : ''
  const arxivLink = archive === 'arxiv' && eprint ? `https://arxiv.org/abs/${eprint}` : ''
  return {
    paper: {
      title: unescapeLatex(get('title')),
      authors: bibtexNames(get('author')),
      year,
      type,
      venue,
      doi,
      pages: unescapeLatex(get('pages')).replace(/\s*[-–—]+\s*/g, '–'),
      link: url || doiLink || arxivLink,
    },
  }
}
