// View helpers shared by the unit, component and end-to-end tests. They take the catalog as arguments and
// avoid `src/catalog.ts`, so they also run in Node under Playwright.
import { visibleGraph } from '../src/graph'
import type { ViewSettings } from '../src/graph'
import { allKinds } from '../src/model'
import type { Concept, Implication, Separation } from '../src/model'

/** The settings of the full graph: every kind, in both directions, at any depth. */
export const allSettings: ViewSettings = { kinds: allKinds, direction: 'both', depth: Infinity }

/**
 * The counts the graph status shows for a view, such as `26 concepts32 results4 separations`. The separations
 * count shows only while separations are switched on.
 */
export function countsText(
  concepts: Concept[],
  implications: Implication[],
  separations: Separation[],
  settings: Partial<ViewSettings> = {},
) {
  const view = { ...allSettings, ...settings }
  const graph = visibleGraph(concepts, implications, view, separations)
  const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
  return `${plural(graph.concepts.length, 'concept')}${plural(graph.implications.length, 'result')}`
    + (view.separations === false ? '' : plural(graph.separations.length, 'separation'))
}
