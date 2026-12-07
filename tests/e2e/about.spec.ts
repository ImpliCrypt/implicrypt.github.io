import { expect, test } from './fixtures'

test('navigates between the atlas and the About page', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'About', exact: true }).click()

  await expect(page).toHaveURL(/about\.html$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About CryptoAtlas')
  await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveAttribute('aria-current', 'page')

  await page.getByRole('link', { name: 'Open the atlas' }).click()
  await expect(page.getByRole('searchbox', { name: 'Search concepts' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'CryptoAtlas' })).toHaveAttribute('aria-current', 'page')
})
