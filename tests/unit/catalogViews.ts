import { concepts, implicationById, separationById } from '../../src/catalog'
import type { GraphView } from '../../src/graph'

/** A view of the given catalog implications and separations, and the concepts they connect. */
export function viewOf(...resultIds: string[]): GraphView {
  const implications = resultIds.flatMap((id) => implicationById.get(id) ?? [])
  const separations = resultIds.flatMap((id) => separationById.get(id) ?? [])
  const used = new Set([...implications, ...separations].flatMap(({ premises, conclusion }) => [...premises, conclusion]))
  return { concepts: concepts.filter(({ id }) => used.has(id)), implications, separations, context: new Set() }
}
