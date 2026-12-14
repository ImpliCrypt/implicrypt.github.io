import type { Concept, Implication, Result, Separation } from './model'

export * from './model'

const conceptFiles = import.meta.glob<Concept>('../data/concepts/*.json', {
  eager: true,
  import: 'default',
})
const implicationFiles = import.meta.glob<Implication>('../data/implications/*.json', {
  eager: true,
  import: 'default',
})
const separationFiles = import.meta.glob<Separation>('../data/separations/*.json', {
  eager: true,
  import: 'default',
})

export const concepts = Object.values(conceptFiles).sort((a, b) => a.name.localeCompare(b.name))
export const implications = Object.values(implicationFiles).sort((a, b) => a.id.localeCompare(b.id))
export const separations = Object.values(separationFiles).sort((a, b) => a.id.localeCompare(b.id))
export const conceptById = new Map(concepts.map((concept) => [concept.id, concept]))
export const implicationById = new Map(implications.map((implication) => [implication.id, implication]))
export const separationById = new Map(separations.map((separation) => [separation.id, separation]))

/** An implication or separation by its ID. The validator keeps the IDs of both unique. */
export function resultById(id: string): Result | undefined {
  return implicationById.get(id) ?? separationById.get(id)
}

/** The name of a concept in the catalog, or its ID if the catalog does not have it. */
export function conceptName(id: string) {
  return conceptById.get(id)?.name ?? id
}
