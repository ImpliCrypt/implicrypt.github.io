// The Suggest a result form: its draft, the checks that mirror `data/schema/` and `scripts/validate-data.ts`, the
// JSON record it writes and the GitHub links that receive it. This module does not use React or load the catalog.
import { doiFromUrl } from './doi'
import { isSeparation } from './model'
import type { Implication, Mechanization, Paper, ProofTool, ReductionClass, Result, Separation } from './model'
import { doiPattern, idPattern, isPaperUrl, pagesPattern, paperTypes, proofTools, reductionClasses } from './recordRules'
import { repositoryUrl } from './repository'

export type PaperType = NonNullable<Paper['type']>

/** The kind of record a draft describes: an implication, or a separation that rules one out. */
export type Relation = 'implication' | 'separation'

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
  relation: Relation
  id: string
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
  return { title: '', authors: '', year: '', url: '', locator: '', type: '', venue: '', doi: '', pages: '' }
}

export function emptyDraft(): ResultDraft {
  return {
    relation: 'implication',
    id: '',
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
export function draftFromResult(result: Result): ResultDraft {
  const base = {
    id: result.id,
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
 * The conventional ID of a result, such as `owf-to-prg` or `ddh-and-uowhf-to-ind-cca2-pke`, or `owf-not-to-crhf`
 * for a separation.
 */
export function suggestedId(premises: string[], conclusion: string, relation: Relation = 'implication') {
  const chosen = premises.filter(Boolean)
  const link = relation === 'separation' ? 'not-to' : 'to'
  return chosen.length && conclusion ? `${chosen.join('-and-')}-${link}-${conclusion}` : ''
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
  const value = text.trim()
  return doiFromUrl(value.replace(/^http:/i, 'https:')) ?? value.replace(/^doi:\s*/i, '')
}

function wholeNumber(text: string) {
  const value = Number(text)
  return /^\d+$/.test(text.trim()) && Number.isSafeInteger(value) && value > 0 ? value : undefined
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
export function buildRecord(draft: ResultDraft): Result {
  const id = draft.id.trim()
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

function paperIssues(draft: PaperDraft, path: string, noun: string): DraftIssue[] {
  const issues: DraftIssue[] = []
  const add = (field: string, message: string) => issues.push({ field: `${path}.${field}`, message })

  if (!oneLine(draft.title)) add('title', `Enter the title of the ${noun}.`)
  if (!authorList(draft.authors).length) add('authors', `List the authors of the ${noun}.`)
  const year = wholeNumber(draft.year)
  if (!draft.year.trim()) add('year', `Enter the year of the ${noun}.`)
  else if (year === undefined) add('year', `Enter the year of the ${noun} as a whole number, such as 1999.`)
  const url = draft.url.trim()
  const linked = doiFromUrl(url)
  if (!url) add('url', `Enter a link to the ${noun}.`)
  else if (!isPaperUrl(url)) add('url', `Link to the ${noun} over HTTPS, without spaces or a username.`)
  else if (linked === null) add('url', `Fix the percent encoding in the DOI link to the ${noun}.`)
  if (!oneLine(draft.locator)) add('locator', `Give the theorem, section or page in the ${noun}.`)
  if (draft.type && !(paperTypes as readonly string[]).includes(draft.type)) add('type', 'Choose an entry type from the list.')
  const doi = bareDoi(draft.doi)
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

  const id = draft.id.trim()
  const taken = catalog.implications.has(id) || catalog.separations.has(id)
  if (!id) add('id', 'Enter an ID for the record.')
  else if (!idPattern.test(id)) add('id', 'Write the ID in lowercase letters and digits joined by single hyphens.')
  else if (id !== catalog.editing && taken) add('id', `A result with the ID ${id} already exists.`)
  else if (catalog.concepts.has(id)) add('id', `The concept ${id} already uses this ID.`)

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
