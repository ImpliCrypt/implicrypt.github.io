// Rules that implication and separation records follow, shared by `scripts/validate-data.ts` and the Suggest a
// result form. They mirror `data/schema/`, and `tests/unit/recordRules.test.ts` checks that they agree. This module
// has no runtime imports, so the validator can run it directly in Node.
import type { Paper, ProofTool, ReductionClass } from './model'

/** Concept, implication and separation IDs: lowercase words joined by hyphens. */
export const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** A DOI without the resolver prefix, such as `10.1007/BFb0055717`. */
export const doiPattern = /^10\.\d{4,9}\/\S+$/

/** A page or a page range, such as `13–25`. */
export const pagesPattern = /^\d+(?:[-–]\d+)?$/

export const paperTypes = ['article', 'inproceedings', 'book', 'techreport', 'misc'] as const satisfies readonly NonNullable<Paper['type']>[]

export const proofTools = [
  'CertiCrypt', 'EasyCrypt', 'CryptHOL', 'SSProve', 'FCF', 'Coq', 'Isabelle/HOL', 'Lean',
] as const satisfies readonly ProofTool[]

/** The classes of reductions a separation can rule out, from the weakest claim to the strongest. */
export const reductionClasses = [
  'fully-black-box', 'semi-black-box', 'relativizing',
] as const satisfies readonly ReductionClass[]

/** Whether a paper or proof link is a valid HTTPS URL without credentials. */
export function isPaperUrl(value: string): boolean {
  if (!/^https:\/\/\S+$/.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname !== '' && !url.username && !url.password
  } catch {
    return false
  }
}

/** Folds a name to lowercase ASCII letters, for citation keys, record IDs and file names. */
export function asciiLetters(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l').toLowerCase().replace(/[^a-z]/g, '')
}

/** The last word of the first author's name, as used in citation labels, citation keys and record IDs. */
export function firstAuthorSurname(paper: Pick<Paper, 'authors'>) {
  return (paper.authors[0] ?? '').trim().split(/\s+/).at(-1)!
}

/**
 * The ID of an implication or separation, which also names its file: the premises in alphabetical order, the
 * conclusion, the first author's surname and the year of the paper, such as `ddh-and-uowhf-to-ind-cca2-pke-cramer-1998`
 * or `owf-not-to-crhf-simon-1998`. It is empty while a part is missing.
 */
export function resultId(
  premises: readonly string[], conclusion: string, paper: Pick<Paper, 'authors' | 'year'>, separation = false,
) {
  const chosen = premises.filter(Boolean).sort()
  const surname = paper.authors.length ? asciiLetters(firstAuthorSurname(paper)) || 'anonymous' : ''
  const year = Number.isSafeInteger(paper.year) && paper.year > 0 ? paper.year : undefined
  if (!chosen.length || !conclusion || !surname || year === undefined) return ''
  return `${chosen.join('-and-')}-${separation ? 'not-to' : 'to'}-${conclusion}-${surname}-${year}`
}

/** The letters that tell apart results whose concepts, first author and year all agree: `-b`, `-c`… */
export const resultIdSuffixes = [...'bcdefghijklmnopqrstuvwxyz'].map((letter) => `-${letter}`)

/** The first of `base`, `base-b`, `base-c`… that no other record uses. */
export function uniqueResultId(base: string, taken: (id: string) => boolean) {
  if (!base) return ''
  return [base, ...resultIdSuffixes.map((suffix) => base + suffix)].find((id) => !taken(id)) ?? base
}
