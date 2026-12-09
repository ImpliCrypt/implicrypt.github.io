import { readdirSync, readFileSync } from 'node:fs'
import { expect, test as base } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import type { Concept, ConceptKind, Implication } from '../../src/catalog'
import { visibleGraph } from '../../src/graph'
import type { ViewSettings } from '../../src/graph'

function records<T>(directory: string): T[] {
  const url = new URL(`../../data/${directory}/`, import.meta.url)
  return readdirSync(url)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(new URL(file, url), 'utf8')) as T)
}

export const concepts = records<Concept>('concepts')
export const implications = records<Implication>('implications')
export const allKinds: ReadonlySet<ConceptKind> = new Set(['primitive', 'assumption'])

// The counts shown in the graph status for the given view settings.
export function countsFor(settings: Partial<ViewSettings> = {}) {
  const graph = visibleGraph(concepts, implications, { kinds: allKinds, direction: 'both', depth: Infinity, ...settings })
  const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
  return `${plural(graph.concepts.length, 'concept')}${plural(graph.implications.length, 'result')}`
}

export const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`)
export const edge = (page: Page, id: string) => page.locator(`.react-flow__edge[data-id="${id}"]`)
export const graphCounts = (page: Page) => page.locator('.graph-counts')
export const details = (page: Page) => page.locator('#details')
export const detailTitle = (page: Page) => details(page).locator('h3.detail-title')

export async function search(page: Page, query: string) {
  const field = page.getByRole('searchbox', { name: 'Search concepts' })
  await field.fill(query)
  await field.press('Enter')
}

export async function openDisplay(page: Page): Promise<Locator> {
  await page.locator('summary', { hasText: 'Display' }).click()
  return page.locator('.display-popover')
}

// Fails a test when the page throws or logs an error.
export const test = base.extend<{ pageErrors: void }>({
  pageErrors: [async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await use()
    expect(errors).toEqual([])
  }, { auto: true }],
})

export { expect }
