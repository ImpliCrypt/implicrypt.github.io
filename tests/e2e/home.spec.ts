import { repositoryUrl } from '../../src/repository'
import { expect, test } from './fixtures'

test('navigates between the home page and the graph', async ({ page }) => {
  await page.goto('./')
  await expect(page).toHaveTitle('ImpliCrypt')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ImpliCrypt')
  await expect(page.getByRole('link', { name: 'ImpliCrypt' })).toHaveAttribute('aria-current', 'page')

  await page.getByRole('link', { name: 'Open the graph' }).click()
  await expect(page).toHaveURL(/#\/graph$/)
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page).toHaveTitle('Graph · ImpliCrypt')
  await expect(page.getByRole('link', { name: 'ImpliCrypt' })).not.toHaveAttribute('aria-current')

  await page.getByRole('link', { name: 'ImpliCrypt' }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ImpliCrypt')

  await page.goBack()
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
})

test('opens the graph from a direct link', async ({ page }) => {
  await page.goto('./#/graph')
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page).toHaveTitle('Graph · ImpliCrypt')
})

test('skips to the home content without changing the route', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('#about-content')).toBeFocused()
  await expect(page).toHaveURL(/\/(#\/)?$/)
})

test('sends an unknown route to the home page', async ({ page }) => {
  await page.goto('./#/missing')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ImpliCrypt')
  await expect(page).toHaveURL(/#\/$/)
})

test('opens the About page from the header', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'About', exact: true }).click()
  await expect(page).toHaveURL(/#\/about$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About')
  await expect(page).toHaveTitle('About · ImpliCrypt')
  await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('region', { name: 'Understanding the repository' })).toBeVisible()

  await page.getByRole('link', { name: 'Suggest a result' }).click()
  await expect(page).toHaveURL(/#\/suggest$/)
  await expect(page.getByRole('link', { name: 'About', exact: true })).not.toHaveAttribute('aria-current')
})

test('skips to the About content without changing the route', async ({ page }) => {
  await page.goto('./#/about')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('#about-page-content')).toBeFocused()
  await expect(page).toHaveURL(/#\/about$/)
})

test.describe('at 320 pixels wide', () => {
  test.use({ viewport: { width: 320, height: 800 } })

  test('fits the About page and its header without horizontal scrolling', async ({ page }) => {
    await page.goto('./#/about')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('About')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    // The header keeps the wordmark, About, GitHub and the theme toggle on one row.
    const header = await page.locator('.header-inner').boundingBox()
    expect(header!.height).toBeLessThan(64)
  })
})

test('publishes the third-party licenses with the site', async ({ page, request }) => {
  await page.goto('./')
  const response = await request.get(new URL('third-party-licenses.txt', page.url()).href)
  expect(response.ok()).toBe(true)
  const text = await response.text()
  expect(text).toContain('License: EPL-2.0 OR GPL-3.0-or-later')
  expect(text).toContain('Source: https://github.com/kieler/elkjs')
})

test('summarizes the contributors and links to the full list', async ({ page }) => {
  await page.goto('./')
  const section = page.getByRole('region', { name: 'Contribute' })
  // The contributor count depends on the GitHub API at build time, so the build may leave it out.
  await expect(section.locator('figcaption')).toHaveText(
    /^(\d[\d,]* contributors?|Contributors) and \d[\d,]* papers? cited together imply ImpliCrypt$/)
  await expect(section.getByRole('link', { name: /^All contributors on GitHub/ }))
    .toHaveAttribute('href', `${repositoryUrl}/graphs/contributors`)
})
