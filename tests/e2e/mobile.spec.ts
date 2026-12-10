import { detailTitle, expect, node, openDisplay, test } from './fixtures'

test.skip(({ isMobile }) => !isMobile, 'Narrow viewport behavior')

test.beforeEach(async ({ page }) => {
  await page.goto('./#/graph')
  await expect(node(page, 'owf')).toBeAttached()
})

test('fits the narrow viewport without horizontal scrolling', async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test.describe('at 320 pixels wide', () => {
  test.use({ viewport: { width: 320, height: 800 }, reducedMotion: 'reduce' })

  test('opens at reading zoom and fits the full graph on request', async ({ page }) => {
    const zoom = page.locator('.zoom-level')
    const bounds = await page.locator('.react-flow__nodes').evaluate((nodes) => {
      const rects = [...nodes.children].map((node) => node.getBoundingClientRect())
      const scale = new DOMMatrix(getComputedStyle(nodes.closest('.react-flow__viewport')!).transform).a
      const height = (Math.max(...rects.map((r) => r.bottom)) - Math.min(...rects.map((r) => r.top))) / scale
      return { graphHeight: height, canvasHeight: nodes.closest('#graph-canvas')!.clientHeight }
    })
    const readingZoom = Math.round(100 * Math.min(0.52, bounds.canvasHeight / (bounds.graphHeight * 1.08)))
    await expect(zoom).toHaveText(`${readingZoom}%`)
    await page.getByRole('button', { name: 'Fit graph' }).click()
    await expect.poll(async () => parseInt(await zoom.innerText(), 10)).toBeLessThan(readingZoom)
  })
})

test('uses the vertical layout by default', async ({ page }) => {
  const display = await openDisplay(page)
  await expect(display.getByRole('button', { name: 'Vertical' })).toHaveAttribute('aria-pressed', 'true')
})

test('collapses the concept index and jumps to details after a selection', async ({ page }) => {
  const browse = page.getByRole('button', { name: /^Concept index/ })
  const list = page.locator('#concept-results')
  await expect(browse).toHaveAttribute('aria-expanded', 'false')
  await expect(list).toBeHidden()

  await browse.click()
  await expect(browse).toHaveAttribute('aria-expanded', 'true')
  await list.getByRole('button', { name: /Pseudorandom generators/ }).click()

  await expect(browse).toHaveAttribute('aria-expanded', 'false')
  await expect(list).toBeHidden()
  await expect(detailTitle(page)).toHaveText('Pseudorandom generators')

  await page.getByRole('link', { name: 'View details' }).click()
  await expect(page.getByRole('heading', { name: 'Details' })).toBeInViewport()
})
