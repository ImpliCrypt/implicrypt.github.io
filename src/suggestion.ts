// The Suggest a result form: its draft, the checks that mirror `data/schema/` and `scripts/validate-data.ts`, the
// JSON record it writes and the GitHub links that receive it. This module does not use React or load the catalog.
import { bibtexEntry, readBibtex } from './bibtexEntry'
import type { BibtexError, BibtexPaper } from './bibtexEntry'
import { doiFromUrl } from './doi'
import { isSeparation } from './model'
import type { Implication, Mechanization, Paper, ProofTool, ReductionClass, Result, Separation } from './model'
import {
  doiPattern, isPaperUrl, pagesPattern, proofTools, reductionClasses, resultId, resultIdSuffixes, uniqueResultId,
} from './recordRules'
import { repositoryUrl } from './repository'

/** The kind of record a draft describes: an implication, or a separation that rules one out. */
export type Relation = 'implication' | 'separation'

/**
 * A paper as the form edits it: a BibTeX entry for its bibliographic fields, then the link, which overrides the
 * entry's own, and the proof location.
 */
export interface PaperDraft {
  bibtex: string
  url: string
  locator: string
}

export interface MechanizationDraft {
  tool: ProofTool | ''
  paper: PaperDraft
  artifact: string
  scope: string
}

/** A result as the form edits it. Its ID follows from the other fields, so `draftId` gives it. */
export interface ResultDraft {
  relation: Relation
  /** The chosen concept IDs, with an empty string for a row without a choice. */
  premises: string[]
  conclusion: string
  statement: string
  /** The reductions a separation rules out. Implications ignore it. */
  reduction: ReductionClass | ''
  /** Whether an implication is proved in the random oracle model. Separations ignore it. */
  randomOracle: boolean
  paper: PaperDraft
  /**
   * Whether an implication includes the mechanization. The form keeps its fields while it is switched off, and
   * separations ignore them.
   */
  machineChecked: boolean
  mechanization: MechanizationDraft
}

/** A field the reader needs to fix, by its path in the draft, such as `paper.title` or `premises.1`. */
export interface DraftIssue {
  field: string
  message: string
}

/** The IDs already in the catalog. Maps and sets both qualify. */
export interface CatalogIds {
  concepts: { has(id: string): boolean }
  implications: { has(id: string): boolean }
  separations: { has(id: string): boolean }
  /** The ID of the record being corrected, which may keep its own ID. */
  editing?: string
}

const recordDirectories: Record<Relation, string> = {
  implication: 'data/implications',
  separation: 'data/separations',
}

export function relationOf(result: Result): Relation {
  return isSeparation(result) ? 'separation' : 'implication'
}

/**
 * GitHub answers 414 above a limit it does not document. Longer records open the empty file instead, and the
 * reader pastes the JSON.
 */
export const maxPrefillUrlLength = 7000

export function emptyPaper(): PaperDraft {
  return { bibtex: '', url: '', locator: '' }
}

export function emptyDraft(): ResultDraft {
  return {
    relation: 'implication',
    premises: [''],
    conclusion: '',
    statement: '',
    reduction: '',
    randomOracle: false,
    paper: emptyPaper(),
    machineChecked: false,
    mechanization: { tool: '', paper: emptyPaper(), artifact: '', scope: '' },
  }
}

function paperDraft(paper: Paper): PaperDraft {
  return { bibtex: bibtexEntry(paper, undefined, { url: false }), url: paper.url, locator: paper.locator }
}

/** The draft of an existing record, for a correction. */
export function draftFromResult(result: Result): ResultDraft {
  const base = {
    premises: [...result.premises],
    conclusion: result.conclusion,
    statement: result.statement,
    paper: paperDraft(result.paper),
  }
  if (isSeparation(result)) {
    const { mechanization } = emptyDraft()
    return { ...base, relation: 'separation', reduction: result.reduction, randomOracle: false, machineChecked: false, mechanization }
  }

  const { mechanization } = result
  return {
    ...base,
    relation: 'implication',
    reduction: '',
    randomOracle: result.model === 'random-oracle',
    machineChecked: mechanization !== undefined,
    mechanization: mechanization
      ? {
          tool: mechanization.tool,
          paper: paperDraft(mechanization.paper),
          artifact: mechanization.artifact ?? '',
          scope: mechanization.scope ?? '',
        }
      : emptyDraft().mechanization,
  }
}

/**
 * The ID of the record a draft describes, as `resultId` in `recordRules.ts` builds it: a new result takes the first
 * free ID of `base`, `base-b`, `base-c`…, and a correction keeps its own ID while its concepts, first author and year
 * stay the same. It is empty while the draft lacks one of those parts.
 */
export function draftId(draft: ResultDraft, catalog: CatalogIds) {
  const entry = readEntry(draft.paper).paper
  const paper = { authors: entry?.authors ?? [], year: wholeNumber(entry?.year ?? '') ?? 0 }
  const base = resultId(draft.premises.map((premise) => premise.trim()), draft.conclusion.trim(), paper,
    draft.relation === 'separation')
  const { editing } = catalog
  if (base && editing && (editing === base || resultIdSuffixes.some((suffix) => editing === base + suffix))) return editing
  return uniqueResultId(base, (id) => catalog.implications.has(id) || catalog.separations.has(id))
}

/** Joins the lines of a text field into one line, as the records keep their text. */
function oneLine(text: string) {
  return text.trim().replace(/\s+/g, ' ')
}

/** A DOI without a resolver prefix, so a pasted `https://doi.org/…` link works too. */
function bareDoi(text: string) {
  const value = text.trim()
  return doiFromUrl(value.replace(/^http:/i, 'https:')) ?? value.replace(/^doi:\s*/i, '')
}

function wholeNumber(text: string) {
  const value = Number(text)
  return /^\d+$/.test(text.trim()) && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

/** What the BibTeX entry of a paper draft gives, or why it cannot be read. */
function readEntry(draft: PaperDraft): { paper?: BibtexPaper; error?: BibtexError } {
  return readBibtex(draft.bibtex)
}

/** The link of a paper: the one the reader entered, or else the one the BibTeX entry gives. */
function paperLink(draft: PaperDraft, entry: BibtexPaper | undefined) {
  return draft.url.trim() || entry?.link || ''
}

function buildPaper(draft: PaperDraft): Paper {
  const entry = readEntry(draft).paper
  const url = paperLink(draft, entry)
  const paper: Paper = {
    title: entry?.title ?? '',
    authors: entry?.authors ?? [],
    // A year that is not a number yet shows as null in the preview, and the checks report it.
    year: wholeNumber(entry?.year ?? '') ?? (null as unknown as number),
    url,
    locator: oneLine(draft.locator),
  }
  if (!entry) return paper
  paper.type = entry.type
  if (entry.venue) paper.venue = entry.venue
  // The catalog leaves out a DOI that the link already gives.
  const doi = bareDoi(entry.doi)
  if (doi && doi.toLowerCase() !== doiFromUrl(url)?.toLowerCase()) paper.doi = doi
  if (entry.pages) paper.pages = entry.pages
  return paper
}

/** The record the draft describes, with the ID `draftId` gives and its keys in the order the catalog files use. */
export function buildRecord(draft: ResultDraft, id: string): Result {
  const premises = draft.premises.map((premise) => premise.trim())
  const conclusion = draft.conclusion.trim()
  const statement = oneLine(draft.statement)
  if (draft.relation === 'separation') {
    // A reduction not chosen yet shows as an empty string in the preview, and the checks report it.
    const separation: Separation = {
      id, premises, conclusion, statement, reduction: draft.reduction as ReductionClass, paper: buildPaper(draft.paper),
    }
    return separation
  }

  const implication: Implication = {
    id,
    premises,
    conclusion,
    statement,
    ...(draft.randomOracle ? { model: 'random-oracle' as const } : {}),
    paper: buildPaper(draft.paper),
  }
  if (draft.machineChecked) {
    const { tool, paper, artifact, scope } = draft.mechanization
    const mechanization: Mechanization = { tool: tool as ProofTool, paper: buildPaper(paper) }
    if (artifact.trim()) mechanization.artifact = artifact.trim()
    if (oneLine(scope)) mechanization.scope = oneLine(scope)
    implication.mechanization = mechanization
  }
  return implication
}

/** The record as a catalog file stores it. */
export function recordJson(record: Result) {
  return `${JSON.stringify(record, null, 2)}\n`
}

function bibtexErrorMessage(error: BibtexError) {
  switch (error.kind) {
    case 'missing': return 'Paste a BibTeX entry that starts with @, such as @article{…}.'
    case 'several': return 'Paste only one BibTeX entry.'
    case 'syntax': return `Fix the BibTeX entry: ${error.detail}.`
    case 'macro': return `Replace the macro ${error.name} in the BibTeX entry with its text.`
  }
}

/** The first problem of the BibTeX entry of a paper, so its field reports one at a time. */
function bibtexIssue(
  draft: PaperDraft, entry: BibtexPaper | undefined, error: BibtexError | undefined, linked: string | null | undefined,
  noun: string,
) {
  if (!draft.bibtex.trim()) return `Paste the BibTeX entry of the ${noun}.`
  if (error) return bibtexErrorMessage(error)
  if (!entry) return undefined
  if (!entry.title) return 'Add a title field to the BibTeX entry.'
  if (!entry.authors.length) return 'Add an author field to the BibTeX entry, with the names joined by “and”.'
  if (!entry.year) return 'Add a year field to the BibTeX entry.'
  if (wholeNumber(entry.year) === undefined) return 'Write the year in the BibTeX entry as a whole number, such as 1999.'
  const doi = bareDoi(entry.doi)
  if (doi && !doiPattern.test(doi)) return 'Write the doi field of the BibTeX entry on its own, such as 10.1007/BFb0055717.'
  if (doi && linked && linked.toLowerCase() !== doi.toLowerCase()) {
    return `The doi field of the BibTeX entry differs from the DOI in the link, ${linked}.`
  }
  if (entry.pages && !pagesPattern.test(entry.pages)) {
    return 'Write the pages field of the BibTeX entry as a page or a range, such as 13--25.'
  }
  return undefined
}

function paperIssues(draft: PaperDraft, path: string, noun: string): DraftIssue[] {
  const issues: DraftIssue[] = []
  const add = (field: string, message: string) => issues.push({ field: `${path}.${field}`, message })

  const { paper: entry, error } = readEntry(draft)
  const url = paperLink(draft, entry)
  const linked = doiFromUrl(url)
  const bibtex = bibtexIssue(draft, entry, error, linked, noun)
  if (bibtex) add('bibtex', bibtex)
  if (!url) add('url', `Enter a link to the ${noun}, or add a url or doi field to its BibTeX entry.`)
  else if (!isPaperUrl(url)) add('url', `Link to the ${noun} over HTTPS, without spaces or a username.`)
  else if (linked === null) add('url', `Fix the percent encoding in the DOI link to the ${noun}.`)
  if (!oneLine(draft.locator)) add('locator', `Give the theorem, section or page in the ${noun}.`)
  return issues
}

/** What the reader still has to fix, in the order of the form. An empty list means the record is valid. */
export function draftIssues(draft: ResultDraft, catalog: CatalogIds): DraftIssue[] {
  const issues: DraftIssue[] = []
  const add = (field: string, message: string) => issues.push({ field, message })
  const conclusion = draft.conclusion.trim()
  const single = draft.premises.length === 1
  const separation = draft.relation === 'separation'

  draft.premises.forEach((premise, index) => {
    const name = single ? 'the premise' : `premise ${index + 1}`
    const field = `premises.${index}`
    if (!premise) add(field, `Choose a concept for ${name}.`)
    else if (!catalog.concepts.has(premise)) add(field, `The concept of ${name} is not in the catalog.`)
    else if (draft.premises.indexOf(premise) < index) add(field, `Premise ${index + 1} repeats an earlier premise.`)
    else if (premise === conclusion) add(field, `${single ? 'The premise' : `Premise ${index + 1}`} cannot also be the conclusion.`)
  })
  if (!conclusion) add('conclusion', 'Choose the conclusion.')
  else if (!catalog.concepts.has(conclusion)) add('conclusion', 'The conclusion is not in the catalog.')
  if (!oneLine(draft.statement)) add('statement', 'State the result.')
  if (separation) {
    if (!draft.reduction) add('reduction', 'Choose the class of reductions the paper rules out.')
    else if (!(reductionClasses as readonly string[]).includes(draft.reduction)) {
      add('reduction', 'Choose a class of reductions from the list.')
    }
  }

  issues.push(...paperIssues(draft.paper, 'paper', 'paper'))

  if (!separation && draft.machineChecked) {
    const { tool, paper, artifact } = draft.mechanization
    if (!tool) add('mechanization.tool', 'Choose the proof assistant.')
    else if (!(proofTools as readonly string[]).includes(tool)) add('mechanization.tool', 'Choose a proof assistant from the list.')
    issues.push(...paperIssues(paper, 'mechanization.paper', 'formal proof paper'))
    if (artifact.trim() && !isPaperUrl(artifact.trim())) {
      add('mechanization.artifact', 'Link to the formal proof over HTTPS, without spaces or a username.')
    }
  }
  return issues
}

function query(params: Record<string, string>) {
  return Object.entries(params).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')
}

/**
 * GitHub's page for a new catalog file, with its name and contents filled in. Without `prefilled`, the record
 * is too long for a link, so only the name is filled in.
 */
export function newResultUrl(record: Result): { url: string; prefilled: boolean } {
  const base = `${repositoryUrl}/new/main/${recordDirectories[relationOf(record)]}`
  const filename = `${record.id}.json`
  const url = `${base}?${query({ filename, value: recordJson(record) })}`
  if (url.length <= maxPrefillUrlLength) return { url, prefilled: true }
  return { url: `${base}?${query({ filename })}`, prefilled: false }
}

/** GitHub's editor for an existing catalog file. GitHub cannot fill in an edit, so the reader pastes the JSON. */
export function editResultUrl(id: string, relation: Relation = 'implication') {
  return `${repositoryUrl}/edit/main/${recordDirectories[relation]}/${encodeURIComponent(id)}.json`
}

/** The path of a record in the repository. */
export function recordPath(id: string, relation: Relation = 'implication') {
  return `${recordDirectories[relation]}/${id || '…'}.json`
}

const paperFieldNames: Record<keyof Paper, string> = {
  title: 'title',
  authors: 'authors',
  year: 'year',
  url: 'link',
  locator: 'proof location',
  type: 'entry type',
  venue: 'venue',
  doi: 'DOI',
  pages: 'pages',
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** The fields a correction changes, named for the reader, such as `statement` or `paper proof location`. */
export function changedFields(original: Result, changed: Result): string[] {
  const fields: string[] = []
  // A correction keeps the kind of its record, but reading the fields of either kind keeps the types simple.
  const field = (result: Result, key: 'model' | 'reduction' | 'mechanization') =>
    (result as Partial<Implication & Separation>)[key]
  if (original.id !== changed.id) fields.push('ID')
  if (!same(original.premises, changed.premises)) fields.push('premises')
  if (original.conclusion !== changed.conclusion) fields.push('conclusion')
  if (original.statement !== changed.statement) fields.push('statement')
  if (field(original, 'model') !== field(changed, 'model')) fields.push('random oracle model')
  if (field(original, 'reduction') !== field(changed, 'reduction')) fields.push('ruled-out reductions')
  for (const key of Object.keys(paperFieldNames) as (keyof Paper)[]) {
    if (!same(original.paper[key], changed.paper[key])) fields.push(`paper ${paperFieldNames[key]}`)
  }
  if (!same(field(original, 'mechanization'), field(changed, 'mechanization'))) fields.push('machine-checked proof')
  return fields
}
