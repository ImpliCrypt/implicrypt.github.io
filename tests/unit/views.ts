import { concepts, implicationById } from '../../src/catalog'
import type { GraphView } from '../../src/graph'

/** A view of the given catalog results and the concepts they connect. */
export function viewOf(...resultIds: string[]): GraphView {
  const results = resultIds.map((id) => implicationById.get(id)!)
  const used = new Set(results.flatMap(({ premises, conclusion }) => [...premises, conclusion]))
  return { concepts: concepts.filter(({ id }) => used.has(id)), implications: results, context: new Set() }
}
