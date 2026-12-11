import { conceptAcronym } from './model'
import type { Concept } from './model'

/** Folds case, diacritics and dash variants, so `diffie-hellman` finds "Diffie–Hellman". */
export function normalizeSearch(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[‐-―−]/g, '-')
}

/** Whether every word of `search` appears in the concept's name or aliases. An empty search matches every concept. */
export function conceptMatches(concept: Concept, search: string) {
  const searchable = normalizeSearch([concept.name, ...(concept.aliases ?? [])].join(' '))
  return normalizeSearch(search).trim().split(/\s+/).every((word) => searchable.includes(word))
}

/** The label of a concept in a picker, such as "One-way functions (OWF)". */
export function conceptOption(concept: Concept) {
  const acronym = conceptAcronym(concept)
  return acronym && acronym !== concept.name ? `${concept.name} (${acronym})` : concept.name
}

/** Whether `text` names the concept exactly: its ID, name, picker label or one of its aliases. */
export function namesConcept(concept: Concept, text: string) {
  const wanted = normalizeSearch(text).trim()
  return Boolean(wanted) && [concept.id, concept.name, conceptOption(concept), ...(concept.aliases ?? [])]
    .some((name) => normalizeSearch(name) === wanted)
}
