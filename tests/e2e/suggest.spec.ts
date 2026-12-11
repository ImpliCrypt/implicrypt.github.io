import { repositoryUrl } from '../../src/repository'
import type { Page } from '@playwright/test'
import { detailTitle, details, expect, test } from './fixtures'

async function fillNewResult(page: Page) {
  await page.getByLabel('Premise', { exact: true }).selectOption('owf')
  await page.getByLabel('Conclusion').selectOption('crhf')
  await page.getByLabel('Statement').fill('One-way functions imply collision-resistant hashing.')
  const paper = page.getByRole('region', { name: 'Proof reference' })
  await paper.getByLabel('BibTeX entry').fill(
    '@misc{lovelace1999collision,\n  author = {Lovelace, Ada and Turing, Alan},\n'
    + '  title = {Collision-Free Hashing from One-Way Functions},\n  year = {1999}\n}',
  )
  await paper.getByLabel('Link').fill('https://example.org/paper.pdf')
  await paper.getByLabel('Proof location').fill('Theorem 1')
}

test('opens the form from the Contribute section', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('region', { name: 'Contribute' }).getByRole('link', { name: 'Suggest a result' }).click()
  await expect(page).toHaveURL(/#\/suggest$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Suggest a result')
  await expect(page).toHaveTitle('Suggest a result · ImpliCrypt')
})

test('opens GitHub with the new record filled in', async ({ page, context }) => {
  // Answer for GitHub, so the test never leaves the machine.
  await context.route('https://github.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>GitHub</title>' }))
  await page.goto('./#/suggest')
  await fillNewResult(page)
  await expect(page.getByLabel('Record ID')).toHaveValue('owf-to-crhf-lovelace-1999')
  await expect(page.getByLabel('Record ID')).not.toBeEditable()

  const opened = context.waitForEvent('page')
  await page.getByRole('button', { name: /^Open on GitHub/ }).click()
  const github = await opened
  await github.waitForLoadState()
  const url = new URL(github.url())
  expect(`${url.origin}${url.pathname}`).toBe(`${repositoryUrl}/new/main/data/implications`)
  expect(url.searchParams.get('filename')).toBe('owf-to-crhf-lovelace-1999.json')
  expect(JSON.parse(url.searchParams.get('value')!)).toMatchObject({
    id: 'owf-to-crhf-lovelace-1999',
    premises: ['owf'],
    conclusion: 'crhf',
    paper: { authors: ['Ada Lovelace', 'Alan Turing'], year: 1999 },
  })
  await expect(page.getByRole('status').filter({ hasText: 'GitHub opened' })).toBeVisible()
})

test('opens GitHub with a new separation in its own directory', async ({ page, context }) => {
  await context.route('https://github.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>GitHub</title>' }))
  await page.goto('./#/suggest')
  await page.getByRole('radio', { name: 'Separation' }).check()
  await fillNewResult(page)
  await expect(page.getByLabel('Record ID')).toHaveValue('owf-not-to-crhf-lovelace-1999')
  await page.getByLabel('Ruled-out reductions').selectOption('relativizing')

  const opened = context.waitForEvent('page')
  await page.getByRole('button', { name: /^Open on GitHub/ }).click()
  const github = await opened
  await github.waitForLoadState()
  const url = new URL(github.url())
  expect(`${url.origin}${url.pathname}`).toBe(`${repositoryUrl}/new/main/data/separations`)
  expect(JSON.parse(url.searchParams.get('value')!)).toMatchObject({ id: 'owf-not-to-crhf-lovelace-1999', reduction: 'relativizing' })
})

test('suggests a correction to a joint result from the graph', async ({ page }) => {
  await page.goto('./#/graph?result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
  const title = await detailTitle(page).textContent()
  await details(page).getByRole('link', { name: 'Suggest a correction' }).click()

  await expect(page).toHaveURL(/#\/suggest\?edit=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Suggest a correction')
  await expect(page.getByLabel('Premise 1', { exact: true })).toHaveValue('ddh')
  await expect(page.getByLabel('Premise 2', { exact: true })).toHaveValue('uowhf')
  await expect(page.getByLabel('Conclusion')).toHaveValue('ind-cca2-pke')
  await expect(page.getByLabel('Record ID')).toHaveValue('ddh-and-uowhf-to-ind-cca2-pke-cramer-1998')
  await expect(page.getByLabel('Record ID')).not.toBeEditable()
  await expect(page.getByRole('region', { name: /^Machine-checked proof/ }).getByLabel('Proof assistant', { exact: true })).toHaveValue('EasyCrypt')

  await page.goBack()
  await expect(detailTitle(page)).toHaveText(title!)
})

test('keeps the draft editable through an incomplete DOI escape and an out-of-range year', async ({ page }) => {
  await page.goto('./#/suggest?edit=owf-to-prg-hastad-1999')
  const paper = page.getByRole('region', { name: 'Proof reference' })
  const link = paper.getByLabel('Link', { exact: true })
  const bibtex = paper.getByLabel('BibTeX entry')
  const entry = (await bibtex.inputValue()).replace(/doi( *)= \{[^}]*\}/, 'doi$1= {10.1137/abc/def}')
  await bibtex.fill(entry)
  await link.focus()
  await link.press('Tab')
  await link.fill('')
  await link.pressSequentially('https://doi.org/10.1137/abc%')
  await expect(link).toHaveAttribute('aria-invalid', 'true')
  await link.pressSequentially('2Fdef#page=5')
  await expect(link).not.toHaveAttribute('aria-invalid')
  await expect(bibtex).not.toHaveAttribute('aria-invalid')
  await expect(page.getByLabel('JSON record')).toContainText('https://doi.org/10.1137/abc%2Fdef#page=5')

  await bibtex.fill(entry.replace(/year( *)= \{\d+\}/, `year$1= {${'9'.repeat(310)}}`))
  await page.getByRole('button', { name: 'Copy JSON for GitHub' }).click()
  await expect(bibtex).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('.error-summary')).toBeFocused()
  await expect(page.locator('.suggest-outcome')).toBeEmpty()
})

test('works from the keyboard', async ({ page }) => {
  await page.goto('./#/suggest')
  await page.getByRole('button', { name: 'Add another premise' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Premise 2', { exact: true })).toBeFocused()

  await page.getByRole('button', { name: /^Open on GitHub/ }).focus()
  await page.keyboard.press('Enter')
  const summary = page.locator('.error-summary')
  await expect(summary).toBeFocused()
  await expect(summary.getByRole('heading')).toHaveText(/^Fix these \d+ fields before submitting$/)

  await page.keyboard.press('Tab')
  await expect(summary.getByRole('link', { name: 'Choose a concept for premise 1.' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Premise 1', { exact: true })).toBeFocused()
  await expect(page).toHaveURL(/#\/suggest$/)
})

test('fits a narrow viewport without horizontal scrolling', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Narrow viewport behavior')
  await page.goto('./#/suggest?edit=rsa-to-euf-cma-signature-bellare-1996')
  await expect(page.getByLabel('Record ID')).toHaveValue('rsa-to-euf-cma-signature-bellare-1996')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
