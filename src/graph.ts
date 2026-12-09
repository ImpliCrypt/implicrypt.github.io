import { isQuantumBroken, isRandomOracle } from './model'
import type { Concept, ConceptKind, Implication, Result, Separation } from './model'

export type Direction = 'incoming' | 'outgoing' | 'both'
export type Depth = 1 | 2 | 3 | typeof Infinity
export type Orientation = 'LR' | 'TB'

export interface GraphView {
  concepts: Concept[]
  implications: Implication[]
  separations: Separation[]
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
  /** Whether to include separations. Defaults to true. */
  separations?: boolean
}

/** Whether the kind and quantum display settings show a concept, before any focus applies. */
export function conceptVisible(concept: Concept, { kinds, quantumBroken = true }: Pick<ViewSettings, 'kinds' | 'quantumBroken'>) {
  return kinds.has(concept.kind) && (quantumBroken || !isQuantumBroken(concept))
}

/**
 * The concepts, implications and separations a view shows. Focus follows implications only: a separation says
 * that a path does not exist, so it never leads further. It appears when the view already shows its concepts, or
 * when it starts or ends at the focused concept in the chosen direction, which then adds its other concepts.
 */
export function visibleGraph(
  concepts: Concept[],
  implications: Implication[],
  { kinds, focusId, direction, depth, randomOracle = true, quantumBroken = true, separations: showSeparations = true }: ViewSettings,
  separations: Separation[] = [],
): GraphView {
  const eligible = concepts.filter((concept) => conceptVisible(concept, { kinds, quantumBroken }))
  const eligibleIds = new Set(eligible.map(({ id }) => id))
  const connectsEligible = (result: Result) =>
    eligibleIds.has(result.conclusion) && result.premises.every((id) => eligibleIds.has(id))
  const results = implications.filter((result) => (randomOracle || !isRandomOracle(result)) && connectsEligible(result))
  const separationResults = showSeparations ? separations.filter(connectsEligible) : []

  if (!focusId || !eligibleIds.has(focusId)) {
    return { concepts: eligible, implications: results, separations: separationResults, context: new Set() }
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

  // Decide on every separation against the concepts the implications reach, so the order of the records
  // does not matter and the concepts a separation adds do not bring in further separations.
  const reached = new Set([...visited, ...context])
  const includedSeparations: Separation[] = []
  for (const separation of separationResults) {
    const outgoing = direction !== 'incoming' && separation.premises.includes(focusId)
    const incoming = direction !== 'outgoing' && separation.conclusion === focusId
    const shown = [...separation.premises, separation.conclusion].every((id) => reached.has(id))
    if (!outgoing && !incoming && !shown) continue

    includedSeparations.push(separation)
    if (incoming) for (const premise of separation.premises) visited.add(premise)
    if (outgoing) {
      visited.add(separation.conclusion)
      for (const premise of separation.premises) context.add(premise)
    }
  }
  for (const id of visited) context.delete(id)

  return {
    concepts: eligible.filter(({ id }) => visited.has(id) || context.has(id)),
    implications: results.filter(({ id }) => includedResults.has(id)),
    separations: includedSeparations,
    context,
  }
}
