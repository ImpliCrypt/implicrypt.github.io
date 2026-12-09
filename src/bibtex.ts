import { conceptById } from './catalog'
import type { Implication, Paper } from './catalog'
import { doiFromUrl } from './doi'
import { asciiLetters, escapeLatex, escapeTitle } from './latex'

// Words skipped when a citation key takes the first word of the title, as Google Scholar does.
const stopWords = new Set(['a', 'an', 'the', 'on', 'of', 'for', 'and', 'in', 'to', 'with', 'from', 'how', 'is'])

const venueField = {
  article: 'journal',
  inproceedings: 'booktitle',
  book: 'publisher',
  techreport: 'institution',
  misc: 'howpublished',
} as const

/** A key such as `cramer1998practical`: first author's surname, year and first significant title word. */
export function citationKey(paper: Paper) {
  const surname = asciiLetters(paper.authors[0].trim().split(/\s+/).at(-1)!) || 'anonymous'
  const word = paper.title.split(/[\s‐-―-]+/).map(asciiLetters).find((part) => part && !stopWords.has(part))
  return `${surname}${paper.year}${word ?? ''}`
}

/** The link to a paper without a fragment: records may point to a page, but an entry cites the whole paper. */
function paperUrl(paper: Paper) {
  return paper.url.replace(/#.*$/, '')
}

export function paperDoi(paper: Paper) {
  return paper.doi ?? doiFromUrl(paper.url)
}

/** A BibTeX entry for a paper. Papers without a `type` become `@misc` entries. */
export function bibtexEntry(paper: Paper, key = citationKey(paper)) {
  const type = paper.type ?? 'misc'
  const fields: [string, string | undefined][] = [
    ['author', paper.authors.map((author) => escapeLatex(author.trim())).join(' and ')],
    ['title', escapeTitle(paper.title)],
    [venueField[type], paper.venue && escapeLatex(paper.venue)],
    ['year', String(paper.year)],
    ['pages', paper.pages?.replace(/[-–]+/, '--')],
    ['doi', paperDoi(paper)],
    ['url', paperUrl(paper)],
  ]
  const present = fields.filter((field): field is [string, string] => field[1] !== undefined)
  const width = Math.max(...present.map(([name]) => name.length))
  const lines = present.map(([name, value]) => `  ${name.padEnd(width)} = {${value}},`)
  return `@${type}{${key},\n${lines.join('\n')}\n}`
}

/** Short description of a result for comments, such as `DDH + UOWHF → IND-CCA2 PKE`. */
export function resultSummary(implication: Implication) {
  const name = (id: string) => conceptById.get(id)?.name ?? id
  return `${implication.premises.map(name).join(' + ')} → ${name(implication.conclusion)}`
}

function comment(text: string) {
  return text.split('\n').map((line) => `% ${line}`.trimEnd()).join('\n')
}

/** Identifies a paper across records, so a paper cited by several results appears once. */
function paperIdentity(paper: Paper) {
  return paperDoi(paper)?.toLowerCase() ?? paperUrl(paper)
}

interface Citation {
  paper: Paper
  uses: string[]
}

/**
 * Gives every distinct paper a unique key, adding `a`, `b`… to keys that would collide. The entries come
 * sorted by key, or in citation order when `sorted` is false.
 */
function keyed(citations: Citation[], sorted: boolean) {
  const based = citations.map((citation) => ({ ...citation, base: citationKey(citation.paper) }))
  const byKey = [...based].sort((a, b) => a.base.localeCompare(b.base) || a.paper.title.localeCompare(b.paper.title))
  const counts = new Map<string, number>()
  for (const { base } of byKey) counts.set(base, (counts.get(base) ?? 0) + 1)
  const seen = new Map<string, number>()
  const result = byKey.map((citation) => {
    const index = seen.get(citation.base) ?? 0
    seen.set(citation.base, index + 1)
    const key = counts.get(citation.base)! > 1 ? `${citation.base}${String.fromCharCode(97 + index)}` : citation.base
    return { ...citation, key }
  })
  return sorted ? result : based.map((citation) => result.find((entry) => entry.paper === citation.paper)!)
}

function collect(implications: Implication[], sorted = true) {
  const citations = new Map<string, Citation>()
  const cite = (paper: Paper, use: string) => {
    const identity = paperIdentity(paper)
    const citation = citations.get(identity)
    if (citation) citation.uses.push(use)
    else citations.set(identity, { paper, uses: [use] })
  }
  for (const implication of implications) {
    const summary = resultSummary(implication)
    cite(implication.paper, `${summary}: ${implication.paper.locator}`)
    const { mechanization } = implication
    if (mechanization) cite(mechanization.paper, `${summary}, machine-checked in ${mechanization.tool}: ${mechanization.paper.locator}`)
  }
  return keyed([...citations.values()], sorted)
}

function entries(implications: Implication[], sorted = true) {
  return collect(implications, sorted).map(({ paper, uses, key }) => `${comment(uses.join('\n'))}\n${bibtexEntry(paper, key)}`)
}

/** The proof reference of a result, followed by the paper of its machine-checked proof if it has one. */
export function resultBibtex(implication: Implication) {
  return `${entries([implication], false).join('\n\n')}\n`
}

/** Every paper cited by the results in a view, once each, with the results that cite it. */
export function viewBibtex(implications: Implication[], shareUrl: string) {
  const header = comment([
    `ImpliCrypt view with ${implications.length} result${implications.length === 1 ? '' : 's'}`,
    shareUrl,
  ].join('\n'))
  return `${[header, ...entries(implications)].join('\n\n')}\n`
}

/** The number of distinct papers `viewBibtex` lists. */
export function referenceCount(implications: Implication[]) {
  return collect(implications).length
}
