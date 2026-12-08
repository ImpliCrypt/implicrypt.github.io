export type ConceptKind = 'primitive' | 'assumption'

export interface Concept {
  id: string
  name: string
  kind: ConceptKind
  description: string
  aliases?: string[]
}

export interface Paper {
  title: string
  authors: string[]
  year: number
  url: string
  locator: string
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

export function isRandomOracle({ model }: Implication) {
  return model === 'random-oracle'
}

export function isMachineChecked({ mechanization }: Implication) {
  return mechanization !== undefined
}
