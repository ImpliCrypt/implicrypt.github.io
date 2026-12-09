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
