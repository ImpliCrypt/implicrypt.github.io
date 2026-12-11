import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { countsFor, detailTitle, expect, graphCounts, node, search, test } from './fixtures'

const focusedView = './#/graph?focus=owf&dir=outgoing&depth=2'

async function openExport(page: Page) {
  await page.locator('summary', { hasText: 'Export' }).click()
  return page.locator('.menu-popover')
}

async function download(page: Page, name: string | RegExp) {
  const menu = await openExport(page)
  const [file] = await Promise.all([page.waitForEvent('download'), menu.getByRole('button', { name }).click()])
  return { name: file.suggestedFilename(), text: await readFile((await file.path())!, 'utf8') }
}

test('restores a shared view after a reload', async ({ page }) => {
  await page.goto(focusedView)
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf', direction: 'outgoing', depth: 2 }))

  // The narrow layout shows only part of the graph, so select the node from the keyboard wherever it lies.
  await node(page, 'prg').press('Enter')
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')
  await expect(page).toHaveURL(/#\/graph\?focus=prg&concept=prg&dir=outgoing&depth=2$/)

  await page.reload()
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'prg', direction: 'outgoing', depth: 2 }))
})

test('keeps Focus available after clearing a concept and reopening the full graph', async ({ page, context }) => {
  await page.goto('./#/graph?concept=owf')
  await page.getByRole('button', { name: 'Clear selection' }).click()
  await expect(page).toHaveURL(/#\/graph\?lastConcept=owf$/)
  const shared = await context.newPage()
  await shared.goto(page.url())
  await page.reload()
  for (const restored of [page, shared]) {
    await expect(restored.getByRole('button', { name: 'Full graph' })).toHaveAttribute('aria-pressed', 'true')
    await expect(detailTitle(restored)).toHaveCount(0)
    await restored.getByRole('button', { name: 'Focus', exact: true }).click()
    await expect(restored).toHaveURL(/#\/graph\?focus=owf$/)
    await expect(graphCounts(restored)).toHaveText(countsFor({ focusId: 'owf' }))
  }
})

test('restores hidden quantum-vulnerable assumptions after a reload', async ({ page }) => {
  await page.goto('./#/graph?quantum=0')
  await expect(graphCounts(page)).toHaveText(countsFor({ quantumBroken: false }))
  await page.reload()
  await expect(graphCounts(page)).toHaveText(countsFor({ quantumBroken: false }))
  await expect(node(page, 'ddh')).toHaveCount(0)
})

test('restores a selected separation and hidden separations after a reload', async ({ page }) => {
  await page.goto('./#/graph?separation=owf-not-to-crhf-simon-1998')
  await expect(detailTitle(page)).toHaveText('Collision-resistant hash functions')
  await page.reload()
  await expect(detailTitle(page)).toHaveText('Collision-resistant hash functions')

  await page.goto('./#/graph?sep=0')
  await expect(graphCounts(page)).toHaveText(countsFor({ separations: false }))
  await page.reload()
  await expect(graphCounts(page)).toHaveText(countsFor({ separations: false }))
})

test('opens a pasted link on the graph page', async ({ page }) => {
  await page.goto('./#/graph')
  await expect(node(page, 'owf')).toBeAttached()
  await page.evaluate(() => { window.location.hash = '#/graph?result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998' })
  await expect(detailTitle(page)).toHaveText('IND-CCA2 public-key encryption')
})

test('restores graph details when going back and forward between shared views', async ({ page }) => {
  await page.goto('./#/graph')
  await search(page, 'PRG')
  await expect(page).toHaveURL(/concept=prg$/)
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')
  await page.evaluate(() => { window.location.hash = '#/graph?concept=owf' })
  await expect(detailTitle(page)).toHaveText('One-way functions')
  await page.goBack()
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')
  await expect(page).toHaveURL(/concept=prg$/)
  await page.goForward()
  await expect(detailTitle(page)).toHaveText('One-way functions')
  await expect(page).toHaveURL(/concept=owf$/)
})

for (const [focus, filter, counts] of [
  ['ddh', 'quantum=0', countsFor({ quantumBroken: false })],
  ['owf', 'show=assumption', countsFor({ kinds: new Set(['assumption']) })],
]) {
  test(`drops a focus hidden by ${filter} from a shared view`, async ({ page }) => {
    await page.goto(`./#/graph?focus=${focus}&${filter}`)
    const checkView = async () => {
      await expect(page).toHaveURL((url) => url.hash === `#/graph?${filter}`)
      await expect(page.getByRole('button', { name: 'Full graph' })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('button', { name: 'Focus', exact: true })).toBeDisabled()
      await expect(graphCounts(page)).toHaveText(counts)
    }
    await checkView()
    await page.reload()
    await checkView()
  })
}

test('downloads the view as SVG, TikZ and BibTeX', async ({ page }) => {
  await page.goto(focusedView)
  await expect(node(page, 'owf')).toBeAttached()

  const svg = await download(page, 'Download SVG')
  expect(svg.name).toBe('implicrypt-owf.svg')
  expect(svg.text).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
  expect(svg.text).toContain('data-id="owf-to-prg-hastad-1999"')

  const tex = await download(page, 'Download TikZ')
  expect(tex.name).toBe('implicrypt-owf.tex')
  expect(tex.text).toContain('\\begin{tikzpicture}')
  expect(tex.text).toContain('focus=owf&dir=outgoing&depth=2')

  const bib = await download(page, 'Download .bib')
  expect(bib.name).toBe('implicrypt-owf.bib')
  expect(bib.text).toMatch(/^% ImpliCrypt view with \d+ results/)
})

test('closes the Export menu with Escape and returns focus to it', async ({ page }) => {
  await page.goto('./#/graph')
  const menu = await openExport(page)
  await menu.getByRole('button', { name: 'Copy link to this view' }).focus()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(page.locator('summary', { hasText: 'Export' })).toBeFocused()
})
