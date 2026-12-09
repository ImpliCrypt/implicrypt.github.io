import { expect, test } from '@playwright/test'
import { countsFor, graphCounts, node } from './fixtures'

// Failed chunk requests intentionally produce browser console errors. The application must still
// handle the rejected promises without an uncaught page error.
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
})

test('recovers the current view after the layout engine fails to load', async ({ page }) => {
  const chunk = '**/elk.bundled-*.js'
  await page.route(chunk, (route) => route.abort())
  await page.goto('./#/graph?focus=owf')
  await expect(page.getByRole('alert')).toHaveText('Could not load the graph layout.')
  await expect(page.getByText('No visible concepts')).toHaveCount(0)
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf' }))
  const summary = page.locator('summary', { hasText: 'Export' })
  await summary.click()
  await expect(page.getByRole('button', { name: 'Download SVG' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Download TikZ' })).toBeDisabled()
  await summary.press('Escape')
  await page.unroute(chunk)
  await page.getByRole('button', { name: 'Reload view' }).press('Enter')
  await expect(node(page, 'owf')).toBeAttached()
  await expect(page).toHaveURL(/focus=owf$/)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await summary.click()
  await expect(page.getByRole('button', { name: 'Download SVG' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Download TikZ' })).toBeEnabled()
})

for (const [format, chunk] of [['SVG', 'exportSvg'], ['TikZ', 'exportTikz']]) {
  test(`reports a failed ${format} download in the open menu`, async ({ page }) => {
    await page.route(`**/${chunk}-*.js`, (route) => route.abort())
    await page.goto('./#/graph?focus=owf')
    await expect(node(page, 'owf')).toBeAttached()
    const summary = page.locator('summary', { hasText: 'Export' })
    await summary.press('Enter')
    const download = page.getByRole('button', { name: `Download ${format}` })
    await download.press('Enter')
    const alert = page.getByRole('alert')
    await expect(alert).toContainText(`Could not download the ${format} figure.`)
    await expect(alert).toBeVisible()
    await expect(download).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(summary).toBeFocused()
    await expect(alert).toHaveCount(0)
  })
}
