import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { countsFor, detailTitle, expect, graphCounts, node, test } from './fixtures'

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

  await node(page, 'prg').click()
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')
  await expect(page).toHaveURL(/#\/graph\?focus=prg&concept=prg&dir=outgoing&depth=2$/)

  await page.reload()
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'prg', direction: 'outgoing', depth: 2 }))
})

test('restores hidden quantum-vulnerable assumptions after a reload', async ({ page }) => {
  await page.goto('./#/graph?quantum=0')
  await expect(graphCounts(page)).toHaveText(countsFor({ quantumBroken: false }))
  await page.reload()
  await expect(graphCounts(page)).toHaveText(countsFor({ quantumBroken: false }))
  await expect(node(page, 'ddh')).toHaveCount(0)
})

test('opens a pasted link on the graph page', async ({ page }) => {
  await page.goto('./#/graph')
  await expect(node(page, 'owf')).toBeAttached()
  await page.evaluate(() => { window.location.hash = '#/graph?result=ddh-and-uowhf-to-ind-cca2' })
  await expect(detailTitle(page)).toHaveText('IND-CCA2 public-key encryption')
})

test('downloads the view as SVG, TikZ and BibTeX', async ({ page }) => {
  await page.goto(focusedView)
  await expect(node(page, 'owf')).toBeAttached()

  const svg = await download(page, 'Download SVG')
  expect(svg.name).toBe('implicrypt-owf.svg')
  expect(svg.text).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
  expect(svg.text).toContain('data-id="owf-to-prg"')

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
