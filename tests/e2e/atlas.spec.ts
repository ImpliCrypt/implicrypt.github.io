import {
  concepts, countsFor, detailTitle, details, edge, expect, graphCounts, implications, node, openDisplay, search, test,
} from './fixtures'

const joint = 'ddh-and-uowhf-to-ind-cca2'

test.beforeEach(async ({ page }) => {
  await page.goto('./#/atlas')
  await expect(node(page, 'owf')).toBeVisible()
})

test('renders the whole catalog', async ({ page }) => {
  await expect(page).toHaveTitle('Atlas · CryptoAtlas')
  await expect(graphCounts(page)).toHaveText(countsFor())
  await expect(page.locator('.react-flow__node-concept')).toHaveCount(concepts.length)
  await expect(page.locator('.react-flow__node-and')).toHaveCount(
    implications.filter(({ premises }) => premises.length > 1).length,
  )
  await expect(page.locator('.react-flow__edge')).toHaveCount(
    implications.reduce((total, { premises }) => total + (premises.length > 1 ? premises.length + 1 : 1), 0),
  )
})

test('focuses a concept and follows the direction and depth settings', async ({ page }) => {
  await search(page, 'OWF')
  await expect(detailTitle(page)).toHaveText('One-way functions')
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf' }))

  const direction = page.getByRole('combobox', { name: 'Direction' })
  const depth = page.getByRole('combobox', { name: 'Depth' })
  await depth.selectOption('1')
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf', depth: 1 }))
  // OWF ⇄ PRG is a cycle: both directions stay visible.
  await expect(edge(page, 'owf-to-prg')).toHaveCount(1)
  await expect(edge(page, 'prg-to-owf')).toHaveCount(1)

  await direction.selectOption('incoming')
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf', depth: 1, direction: 'incoming' }))
  await expect(edge(page, 'owf-to-prg')).toHaveCount(0)

  await page.getByRole('button', { name: 'Full graph', exact: true }).click()
  await expect(graphCounts(page)).toHaveText(countsFor())
})

test('shows other joint premises as also required in outgoing focus', async ({ page }) => {
  await search(page, 'UOWHF')
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await page.getByRole('combobox', { name: 'Direction' }).selectOption('outgoing')

  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'uowhf', direction: 'outgoing' }))
  await expect(node(page, 'ddh')).toContainText('Also required')
  await expect(node(page, 'uowhf')).not.toContainText('Also required')
  await expect(node(page, `and:${joint}`)).toBeVisible()
})

test('opens the same proof from the AND node and each of its edges with the keyboard', async ({ page }) => {
  const clear = details(page).getByRole('button', { name: 'Clear selection' })
  for (const target of [node(page, `and:${joint}`), edge(page, joint), edge(page, `and:${joint}:ddh`)]) {
    if (await clear.isVisible()) await clear.click()
    await expect(details(page).getByRole('heading', { name: 'Reading the graph' })).toBeVisible()
    await target.focus()
    await page.keyboard.press('Enter')

    await expect(detailTitle(page)).toHaveText('IND-CCA2 public-key encryption')
    await expect(detailTitle(page)).toBeFocused()
    await expect(details(page).getByRole('heading', { name: 'Required together' })).toBeVisible()
    await expect(details(page)).toContainText('Cramer, Victor Shoup · 1998')
    await expect(page.locator(`.react-flow__node.selected[data-id="and:${joint}"]`)).toHaveCount(1)
    await expect(page.locator('.react-flow__edge.selected')).toHaveCount(3)
  }
})

test('hides concepts and joint implications filtered out in Display', async ({ page }) => {
  const display = await openDisplay(page)
  await display.getByRole('checkbox', { name: 'Assumptions' }).uncheck()
  await expect(graphCounts(page)).toHaveText(countsFor({ kinds: new Set(['primitive']) }))
  await expect(node(page, 'ddh')).toHaveCount(0)
  await expect(node(page, `and:${joint}`)).toHaveCount(0)

  await display.getByRole('checkbox', { name: 'Primitives' }).uncheck()
  await expect(page.getByText('No visible concepts')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fit graph' })).toBeDisabled()

  await page.keyboard.press('Escape')
  await expect(display).toBeHidden()
  await expect(page.locator('summary', { hasText: 'Display' })).toBeFocused()
})

test('closes the Display menu when clicking elsewhere', async ({ page }) => {
  const display = await openDisplay(page)
  await expect(display).toBeVisible()
  await page.getByRole('heading', { name: 'Details' }).click()
  await expect(display).toBeHidden()
})

test('reaches and pans the graph with the keyboard', async ({ page }) => {
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to graph' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  const canvas = page.locator('#graph-canvas')
  await expect(canvas).toBeFocused()

  const viewport = page.locator('.react-flow__viewport')
  const before = await viewport.getAttribute('style')
  await page.keyboard.press('ArrowLeft')
  await expect(viewport).not.toHaveAttribute('style', before!)

  const zoom = page.locator('.zoom-level')
  const initial = await zoom.textContent()
  await page.keyboard.press('+')
  await expect(zoom).not.toHaveText(initial!)
  const zoomed = await zoom.textContent()
  await page.keyboard.press('-')
  await expect(zoom).not.toHaveText(zoomed!)
})

test('zooms with the graph controls', async ({ page }) => {
  // Without animations the zoom label settles immediately after each click.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // Narrow screens open at a reading zoom rather than the fitted one, so fit first.
  const zoom = page.locator('.zoom-level')
  const fit = page.getByRole('button', { name: 'Fit graph' })
  await fit.click()
  const fitted = await zoom.textContent()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(zoom).not.toHaveText(fitted!)
  await fit.click()
  await expect(zoom).toHaveText(fitted!)
})

test('remembers the color theme across reloads', async ({ page }) => {
  await page.getByRole('button', { name: 'Dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true')
})

test.describe('with a pointer', () => {
  test.skip(({ isMobile }) => isMobile, 'The mobile layout centers part of the graph; nodes may be off-screen.')

  test('selects concepts and joint implications by clicking the graph', async ({ page }) => {
    await node(page, 'owf').click()
    await expect(detailTitle(page)).toHaveText('One-way functions')
    await expect(page.locator('.react-flow__node.selected')).toHaveCount(1)
    await expect(page.getByRole('button', { name: /One-way functions/ }).first()).toHaveAttribute('aria-pressed', 'true')

    await node(page, `and:${joint}`).click()
    await expect(detailTitle(page)).toHaveText('IND-CCA2 public-key encryption')
    await expect(details(page).getByRole('link', { name: /Open paper/ })).toHaveAttribute('target', '_blank')
  })

  test('uses the horizontal layout and selects from the index', async ({ page }) => {
    const display = await openDisplay(page)
    await expect(display.getByRole('button', { name: 'Horizontal' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')

    await page.locator('#concept-results').getByRole('button', { name: /Pseudorandom functions/ }).click()
    await expect(detailTitle(page)).toHaveText('Pseudorandom functions')
    await expect(page.locator('.react-flow__node.selected[data-id="prf"]')).toHaveCount(1)
  })
})
