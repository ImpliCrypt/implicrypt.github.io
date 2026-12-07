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
