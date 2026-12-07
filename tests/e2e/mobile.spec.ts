import { detailTitle, expect, node, openDisplay, test } from './fixtures'

test.skip(({ isMobile }) => !isMobile, 'Narrow viewport behavior')

test.beforeEach(async ({ page }) => {
  await page.goto('./#/atlas')
  await expect(node(page, 'owf')).toBeAttached()
})

test('fits the narrow viewport without horizontal scrolling', async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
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
