// The Suggest a result form: its draft, the checks that mirror `data/schema/` and `scripts/validate-data.ts`, the
// JSON record it writes and the GitHub links that receive it. This module does not use React or load the catalog.
import { doiFromUrl } from './doi'
import type { Implication, Mechanization, Paper, ProofTool } from './model'
import { doiPattern, idPattern, isPaperUrl, pagesPattern, paperTypes, proofTools } from './recordRules'
import { repositoryUrl } from './repository'

export type PaperType = NonNullable<Paper['type']>

/** A paper as the form edits it: every field is text, with one author per line. */
export interface PaperDraft {
  title: string
  authors: string
  year: string
  url: string
  locator: string
  type: PaperType | ''
  venue: string
  doi: string
  pages: string
}

export interface MechanizationDraft {
  tool: ProofTool | ''
  paper: PaperDraft
  artifact: string
  scope: string
}

export interface ResultDraft {
  id: string
  /** The chosen concept IDs, with an empty string for a row without a choice. */
  premises: string[]
  conclusion: string
  statement: string
  randomOracle: boolean
  paper: PaperDraft
  /** Whether the record includes the mechanization. The form keeps its fields while it is switched off. */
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
  /** The ID of the record being corrected, which may keep its own ID. */
  editing?: string
}

const implicationsPath = 'data/implications'

/**
 * GitHub answers 414 above a limit it does not document. Longer records open the empty file instead, and the
 * reader pastes the JSON.
 */
export const maxPrefillUrlLength = 7000

export function emptyPaper(): PaperDraft {
  return { title: '', authors: '', year: '', url: '', locator: '', type: '', venue: '', doi: '', pages: '' }
}

export function emptyDraft(): ResultDraft {
  return {
    id: '',
    premises: [''],
    conclusion: '',
    statement: '',
    randomOracle: false,
    paper: emptyPaper(),
    machineChecked: false,
    mechanization: { tool: '', paper: emptyPaper(), artifact: '', scope: '' },
  }
}

function paperDraft(paper: Paper): PaperDraft {
  return {
    title: paper.title,
    authors: paper.authors.join('\n'),
    year: String(paper.year),
    url: paper.url,
    locator: paper.locator,
    type: paper.type ?? '',
    venue: paper.venue ?? '',
    doi: paper.doi ?? '',
    pages: paper.pages ?? '',
  }
}

/** The draft of an existing record, for a correction. */
export function draftFromImplication(implication: Implication): ResultDraft {
  const { mechanization } = implication
  return {
    id: implication.id,
    premises: [...implication.premises],
    conclusion: implication.conclusion,
    statement: implication.statement,
    randomOracle: implication.model === 'random-oracle',
    paper: paperDraft(implication.paper),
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

/** The conventional ID of a result, such as `owf-to-prg` or `ddh-and-uowhf-to-ind-cca2-pke`. */
export function suggestedId(premises: string[], conclusion: string) {
  const chosen = premises.filter(Boolean)
  return chosen.length && conclusion ? `${chosen.join('-and-')}-to-${conclusion}` : ''
}

/** Joins the lines of a text field into one line, as the records keep their text. */
function oneLine(text: string) {
  return text.trim().replace(/\s+/g, ' ')
}

function authorList(text: string) {
  return text.split('\n').map(oneLine).filter(Boolean)
}

/** A DOI without a resolver prefix, so a pasted `https://doi.org/…` link works too. */
function bareDoi(text: string) {
  return text.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '')
}

function wholeNumber(text: string) {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined
}

function buildPaper(draft: PaperDraft): Paper {
  const paper: Paper = {
    title: oneLine(draft.title),
    authors: authorList(draft.authors),
    // A year that is not a number yet shows as null in the preview, and the checks report it.
    year: wholeNumber(draft.year) ?? (null as unknown as number),
    url: draft.url.trim(),
    locator: oneLine(draft.locator),
  }
  if (draft.type) paper.type = draft.type
  if (oneLine(draft.venue)) paper.venue = oneLine(draft.venue)
  if (bareDoi(draft.doi)) paper.doi = bareDoi(draft.doi)
  if (draft.pages.trim()) paper.pages = draft.pages.trim()
  return paper
}

/** The record the draft describes, with its keys in the order the catalog files use. */
export function buildImplication(draft: ResultDraft): Implication {
  const implication: Implication = {
    id: draft.id.trim(),
    premises: draft.premises.map((id) => id.trim()),
    conclusion: draft.conclusion.trim(),
    statement: oneLine(draft.statement),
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
export function recordJson(implication: Implication) {
  return `${JSON.stringify(implication, null, 2)}\n`
}

function paperIssues(draft: PaperDraft, path: string, noun: string): DraftIssue[] {
  const issues: DraftIssue[] = []
  const add = (field: string, message: string) => issues.push({ field: `${path}.${field}`, message })

  if (!oneLine(draft.title)) add('title', `Enter the title of the ${noun}.`)
  if (!authorList(draft.authors).length) add('authors', `List the authors of the ${noun}.`)
  const year = wholeNumber(draft.year)
  if (!draft.year.trim()) add('year', `Enter the year of the ${noun}.`)
  else if (year === undefined || year < 1) add('year', `Enter the year of the ${noun} as a whole number, such as 1999.`)
  const url = draft.url.trim()
  if (!url) add('url', `Enter a link to the ${noun}.`)
  else if (!isPaperUrl(url)) add('url', `Link to the ${noun} over HTTPS, without spaces or a username.`)
  if (!oneLine(draft.locator)) add('locator', `Give the theorem, section or page in the ${noun}.`)
  if (draft.type && !(paperTypes as readonly string[]).includes(draft.type)) add('type', 'Choose an entry type from the list.')
  const doi = bareDoi(draft.doi)
  const linked = url ? doiFromUrl(url) : undefined
  if (doi && !doiPattern.test(doi)) add('doi', 'Enter the DOI on its own, such as 10.1007/BFb0055717.')
  else if (doi && linked && linked.toLowerCase() !== doi.toLowerCase()) {
    add('doi', `The DOI differs from the one in the link, ${linked}.`)
  }
  if (draft.pages.trim() && !pagesPattern.test(draft.pages.trim())) add('pages', 'Enter a page or a range, such as 13–25.')
  return issues
}

/** What the reader still has to fix, in the order of the form. An empty list means the record is valid. */
export function draftIssues(draft: ResultDraft, catalog: CatalogIds): DraftIssue[] {
  const issues: DraftIssue[] = []
  const add = (field: string, message: string) => issues.push({ field, message })
  const conclusion = draft.conclusion.trim()
  const single = draft.premises.length === 1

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

  const id = draft.id.trim()
  if (!id) add('id', 'Enter an ID for the record.')
  else if (!idPattern.test(id)) add('id', 'Write the ID in lowercase letters and digits joined by single hyphens.')
  else if (id !== catalog.editing && catalog.implications.has(id)) add('id', `A result with the ID ${id} already exists.`)
  else if (catalog.concepts.has(id)) add('id', `The concept ${id} already uses this ID.`)

  issues.push(...paperIssues(draft.paper, 'paper', 'paper'))

  if (draft.machineChecked) {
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
export function newResultUrl(implication: Implication): { url: string; prefilled: boolean } {
  const base = `${repositoryUrl}/new/main/${implicationsPath}`
  const filename = `${implication.id}.json`
  const url = `${base}?${query({ filename, value: recordJson(implication) })}`
  if (url.length <= maxPrefillUrlLength) return { url, prefilled: true }
  return { url: `${base}?${query({ filename })}`, prefilled: false }
}

/** GitHub's editor for an existing catalog file. GitHub cannot fill in an edit, so the reader pastes the JSON. */
export function editResultUrl(id: string) {
  return `${repositoryUrl}/edit/main/${implicationsPath}/${encodeURIComponent(id)}.json`
}

/** The path of a record in the repository. */
export function recordPath(id: string) {
  return `${implicationsPath}/${id || '…'}.json`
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
export function changedFields(original: Implication, changed: Implication): string[] {
  const fields: string[] = []
  if (!same(original.premises, changed.premises)) fields.push('premises')
  if (original.conclusion !== changed.conclusion) fields.push('conclusion')
  if (original.statement !== changed.statement) fields.push('statement')
  if (original.model !== changed.model) fields.push('random oracle model')
  for (const key of Object.keys(paperFieldNames) as (keyof Paper)[]) {
    if (!same(original.paper[key], changed.paper[key])) fields.push(`paper ${paperFieldNames[key]}`)
  }
  if (!same(original.mechanization, changed.mechanization)) fields.push('machine-checked proof')
  return fields
}
