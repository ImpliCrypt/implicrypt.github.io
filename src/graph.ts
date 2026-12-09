import { isQuantumBroken, isRandomOracle } from './model'
import type { Concept, ConceptKind, Implication } from './model'

export type Direction = 'incoming' | 'outgoing' | 'both'
export type Depth = 1 | 2 | 3 | typeof Infinity
export type Orientation = 'LR' | 'TB'

export interface GraphView {
  concepts: Concept[]
  implications: Implication[]
  context: Set<string>
}

export interface ViewSettings {
  kinds: ReadonlySet<ConceptKind>
  focusId?: string
  direction: Direction
  depth: Depth
  /** Whether to include results proved in the random oracle model. Defaults to true. */
  randomOracle?: boolean
  /** Whether to include assumptions broken by Shor's algorithm and the results that use them. Defaults to true. */
  quantumBroken?: boolean
}

/** Whether the kind and quantum display settings show a concept, before any focus applies. */
export function conceptVisible(concept: Concept, { kinds, quantumBroken = true }: Pick<ViewSettings, 'kinds' | 'quantumBroken'>) {
  return kinds.has(concept.kind) && (quantumBroken || !isQuantumBroken(concept))
}

export function visibleGraph(
  concepts: Concept[],
  implications: Implication[],
  { kinds, focusId, direction, depth, randomOracle = true, quantumBroken = true }: ViewSettings,
): GraphView {
  const eligible = concepts.filter((concept) => conceptVisible(concept, { kinds, quantumBroken }))
  const eligibleIds = new Set(eligible.map(({ id }) => id))
  const results = implications.filter(
    (result) => (randomOracle || !isRandomOracle(result))
      && eligibleIds.has(result.conclusion) && result.premises.every((id) => eligibleIds.has(id)),
  )

  if (!focusId || !eligibleIds.has(focusId)) {
    return { concepts: eligible, implications: results, context: new Set() }
  }

  const includedResults = new Set<string>()
  const visited = new Set([focusId])
  const context = new Set<string>()

  function follow(startId: string, heading: Exclude<Direction, 'both'>) {
    const adjacent = new Map<string, Implication[]>()
    for (const result of results) {
      const starts = heading === 'incoming' ? [result.conclusion] : result.premises
      for (const id of starts) {
        const entries = adjacent.get(id)
        if (entries) entries.push(result)
        else adjacent.set(id, [result])
      }
    }

    const seen = new Set([startId])
    const queue = [{ id: startId, distance: 0 }]
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const { id, distance } = queue[cursor]
      if (distance >= depth) continue

      for (const result of adjacent.get(id) ?? []) {
        includedResults.add(result.id)
        const next = heading === 'incoming' ? result.premises : [result.conclusion]
        if (heading === 'outgoing' && result.premises.length > 1) {
          for (const premise of result.premises) context.add(premise)
        }
        for (const nextId of next) {
          if (seen.has(nextId)) continue
          seen.add(nextId)
          visited.add(nextId)
          queue.push({ id: nextId, distance: distance + 1 })
        }
      }
    }
  }

  if (direction !== 'incoming') follow(focusId, 'outgoing')
  if (direction !== 'outgoing') follow(focusId, 'incoming')
  for (const id of visited) context.delete(id)

  return {
    concepts: eligible.filter(({ id }) => visited.has(id) || context.has(id)),
    implications: results.filter(({ id }) => includedResults.has(id)),
    context,
  }
}
