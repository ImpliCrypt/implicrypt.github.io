import { expect, test } from './fixtures'

test('navigates between the home page and the atlas', async ({ page }) => {
  await page.goto('./')
  await expect(page).toHaveTitle('CryptoAtlas')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CryptoAtlas')
  await expect(page.getByRole('link', { name: 'CryptoAtlas' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveCount(0)

  await page.getByRole('link', { name: 'Open the atlas' }).click()
  await expect(page).toHaveURL(/#\/atlas$/)
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page).toHaveTitle('Atlas · CryptoAtlas')
  await expect(page.getByRole('link', { name: 'CryptoAtlas' })).not.toHaveAttribute('aria-current')

  await page.getByRole('link', { name: 'CryptoAtlas' }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CryptoAtlas')

  await page.goBack()
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
})

test('opens the atlas from a direct link', async ({ page }) => {
  await page.goto('./#/atlas')
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page).toHaveTitle('Atlas · CryptoAtlas')
})

test('skips to the home content without changing the route', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('#about-content')).toBeFocused()
  await expect(page).toHaveURL(/\/(#\/)?$/)
})

for (const path of ['./#/about', './#/missing']) {
  test(`sends ${path.slice(4)} to the home page`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('CryptoAtlas')
    await expect(page).toHaveURL(/#\/$/)
  })
}

test('publishes the third-party licenses with the site', async ({ page, request }) => {
  await page.goto('./')
  const link = page.getByRole('link', { name: 'their own licenses' })
  await expect(link).toHaveAttribute('href', 'third-party-licenses.txt')

  const response = await request.get(new URL('third-party-licenses.txt', page.url()).href)
  expect(response.ok()).toBe(true)
  const text = await response.text()
  expect(text).toContain('License: EPL-2.0 OR GPL-3.0-or-later')
  expect(text).toContain('Source: https://github.com/kieler/elkjs')
})
