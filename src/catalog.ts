export type ConceptKind = 'primitive' | 'assumption'

export interface Concept {
  id: string
  name: string
  kind: ConceptKind
  /**
   * Security against quantum adversaries. Required for assumptions and absent for primitives:
   * `broken-by-shor` when Shor's algorithm solves the problem in polynomial time.
   */
  quantum?: QuantumStatus
  description: string
  aliases?: string[]
}

export type QuantumStatus = 'broken-by-shor' | 'believed-secure'

export interface Paper {
  title: string
  authors: string[]
  year: number
  url: string
  locator: string
  /** Bibliographic entry type for BibTeX export. Defaults to `misc`. */
  type?: 'article' | 'inproceedings' | 'book' | 'techreport' | 'misc'
  /** Journal, proceedings or publisher, depending on the type. */
  venue?: string
  /** DOI without the resolver prefix, such as `10.1007/3-540-48910-X_16`. */
  doi?: string
  /** Page range, such as `13–25`. */
  pages?: string
}

export type ProofTool = 'CertiCrypt' | 'EasyCrypt' | 'CryptHOL' | 'SSProve' | 'FCF' | 'Coq' | 'Isabelle/HOL' | 'Lean'

/** A machine-checked proof of the same claim, described in a peer-reviewed paper. */
export interface Mechanization {
  tool: ProofTool
  paper: Paper
  /** HTTPS link to the formal development. */
  artifact?: string
  /** Restrictions of the formal theorem relative to the statement. */
  scope?: string
}

export interface Implication {
  id: string
  premises: string[]
  conclusion: string
  statement: string
  /** Idealized model the proof relies on. Absent for standard-model results. */
  model?: 'random-oracle'
  paper: Paper
  mechanization?: Mechanization
}

const conceptFiles = import.meta.glob<Concept>('../data/concepts/*.json', {
  eager: true,
  import: 'default',
})
const implicationFiles = import.meta.glob<Implication>('../data/implications/*.json', {
  eager: true,
  import: 'default',
})

export const concepts = Object.values(conceptFiles).sort((a, b) => a.name.localeCompare(b.name))
export const implications = Object.values(implicationFiles).sort((a, b) => a.id.localeCompare(b.id))
export const conceptById = new Map(concepts.map((concept) => [concept.id, concept]))
export const implicationById = new Map(implications.map((implication) => [implication.id, implication]))

export function citationLabel({ paper }: { paper: Paper }) {
  const surname = paper.authors[0].trim().split(/\s+/).at(-1)
  return `${surname}${paper.authors.length > 1 ? ' et al.' : ''} ${paper.year}`
}

/** The acronym a concept goes by, such as `OWF`, if one of its aliases is one. */
export function conceptAcronym(concept: Concept) {
  return concept.aliases?.find((alias) => /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(alias))
}

export function isRandomOracle({ model }: Implication) {
  return model === 'random-oracle'
}

/** Whether a quantum computer running Shor's algorithm breaks the assumption. */
export function isQuantumBroken({ quantum }: Concept) {
  return quantum === 'broken-by-shor'
}

export function isMachineChecked({ mechanization }: Implication) {
  return mechanization !== undefined
}
