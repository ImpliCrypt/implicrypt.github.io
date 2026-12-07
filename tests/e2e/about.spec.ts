import { expect, test } from './fixtures'

test('navigates between the atlas and the About page', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'About', exact: true }).click()

  await expect(page).toHaveURL(/#\/about$/)
  await expect(page).toHaveTitle('About · CryptoAtlas')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About CryptoAtlas')
  await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveAttribute('aria-current', 'page')

  await page.getByRole('link', { name: 'Open the atlas' }).click()
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'CryptoAtlas' })).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveTitle('CryptoAtlas')

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About CryptoAtlas')
})

test('opens the About page from a direct link', async ({ page }) => {
  await page.goto('./#/about')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About CryptoAtlas')
  await expect(page).toHaveTitle('About · CryptoAtlas')
})

test('skips to the About content without changing the route', async ({ page }) => {
  await page.goto('./#/about')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('#about-content')).toBeFocused()
  await expect(page).toHaveURL(/#\/about$/)
})

test('sends unknown routes to the atlas', async ({ page }) => {
  await page.goto('./#/missing')
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page).toHaveURL(/#\/$/)
})
