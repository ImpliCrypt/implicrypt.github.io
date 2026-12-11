import {
  concepts, countsFor, detailTitle, details, edge, expect, graphCounts, implications, node, openDisplay, search,
  separations, test,
} from './fixtures'

const joint = 'ddh-and-uowhf-to-ind-cca2-pke-cramer-1998'

test.beforeEach(async ({ page }) => {
  await page.goto('./#/graph')
  await expect(node(page, 'owf')).toBeVisible()
})

test('renders the whole catalog', async ({ page }) => {
  await expect(page).toHaveTitle('Graph · ImpliCrypt')
  await expect(graphCounts(page)).toHaveText(countsFor())
  await expect(page.locator('.react-flow__node-concept')).toHaveCount(concepts.length)
  const results = [...implications, ...separations]
  await expect(page.locator('.react-flow__node-and')).toHaveCount(results.filter(({ premises }) => premises.length > 1).length)
  await expect(page.locator('.react-flow__edge')).toHaveCount(
    results.reduce((total, { premises }) => total + (premises.length > 1 ? premises.length + 1 : 1), 0),
  )
  await expect(page.locator('.react-flow__edge.is-separation')).toHaveCount(separations.length)
})

test('draws separations as struck arrows that open their details and hide in Display', async ({ page }) => {
  const separation = 'ind-cpa-pke-not-to-trapdoor-permutation-gertner-2001'
  await expect(edge(page, separation)).toHaveClass(/is-separation/)
  await expect(edge(page, separation).locator('.edge-strike')).toHaveCount(1)
  await expect(edge(page, separation).locator('.react-flow__edge-text')).toHaveCount(0)
  // The implication in the other direction stays a plain arrow.
  await expect(edge(page, 'trapdoor-permutation-to-ind-cpa-pke-goldreich-2005')).not.toHaveClass(/is-separation/)

  await edge(page, separation).focus()
  await page.keyboard.press('Enter')
  await expect(detailTitle(page)).toHaveText('Trapdoor permutations')
  await expect(detailTitle(page)).toBeFocused()
  await expect(details(page)).toContainText('Fully black-box separation.')
  await expect(details(page).getByRole('heading', { name: 'Separation reference' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`#/graph\\?separation=${separation}$`))

  const display = await openDisplay(page)
  await display.getByRole('checkbox', { name: 'Citation labels' }).check()
  await expect(edge(page, separation).locator('.react-flow__edge-text')).toHaveText(/ · Fully black-box$/)

  await display.getByRole('checkbox', { name: 'Separations' }).uncheck()
  await expect(graphCounts(page)).toHaveText(countsFor({ separations: false }))
  await expect(page.locator('.react-flow__edge.is-separation')).toHaveCount(0)
  await expect(details(page).getByRole('heading', { name: 'Reading the graph' })).toBeVisible()
})

test('shows the separations from a focused concept without following them', async ({ page }) => {
  await search(page, 'OWF')
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await page.getByRole('combobox', { name: 'Direction' }).selectOption('outgoing')
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf', direction: 'outgoing' }))
  await expect(edge(page, 'owf-not-to-crhf-simon-1998')).toHaveCount(1)
  await expect(node(page, 'crhf')).toBeVisible()
  // CRHF → hiding commitments is not followed, since only a separation reaches CRHF.
  await expect(edge(page, 'crhf-to-hiding-commitment-halevi-1996')).toHaveCount(0)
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
  await expect(edge(page, 'owf-to-prg-hastad-1999')).toHaveCount(1)
  await expect(edge(page, 'prg-to-owf-goldreich-2005')).toHaveCount(1)

  await direction.selectOption('incoming')
  await expect(graphCounts(page)).toHaveText(countsFor({ focusId: 'owf', depth: 1, direction: 'incoming' }))
  await expect(edge(page, 'owf-to-prg-hastad-1999')).toHaveCount(0)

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
    await expect(details(page)).toContainText('Verified in EasyCrypt')
    await expect(page.locator(`.react-flow__node.selected[data-id="and:${joint}"]`)).toHaveCount(1)
    await expect(page.locator('.react-flow__edge.selected')).toHaveCount(3)
  }
})

test('marks random-oracle results and hides them in Display', async ({ page }) => {
  const rom = 'rsa-to-euf-cma-signature-bellare-1996'
  const fo = 'ind-cpa-pke-and-ind-cpa-ske-to-ind-cca2-pke-fujisaki-1999'
  await expect(edge(page, rom)).toHaveClass(/is-random-oracle/)
  // RSA-FDH also has a machine-checked proof, so its ROM badge carries the seal.
  await expect(edge(page, rom).locator('.react-flow__edge-text')).toHaveText('ROM')
  await expect(edge(page, rom).locator('.react-flow__edge-textwrapper .edge-seal')).toHaveCount(1)
  await expect(edge(page, 'owf-to-prg-hastad-1999')).not.toHaveClass(/is-random-oracle/)
  // The badge sits on the result arrow only, not on the AND node.
  await expect(edge(page, fo).locator('.react-flow__edge-text')).toHaveText('ROM')
  await expect(node(page, `and:${fo}`)).toHaveText('AND')

  await node(page, `and:${fo}`).focus()
  await page.keyboard.press('Enter')
  await expect(details(page)).toContainText('Random oracle model.')

  const display = await openDisplay(page)
  await display.getByRole('checkbox', { name: 'Random oracle results' }).uncheck()
  await expect(graphCounts(page)).toHaveText(countsFor({ randomOracle: false }))
  await expect(edge(page, rom)).toHaveCount(0)
  await expect(node(page, `and:${fo}`)).toHaveCount(0)
  await expect(details(page).getByRole('heading', { name: 'Reading the graph' })).toBeVisible()
})

test('hides quantum-vulnerable assumptions and the results that use them in Display', async ({ page }) => {
  const display = await openDisplay(page)
  const checkbox = display.getByRole('checkbox', { name: 'Quantum-vulnerable assumptions' })
  await checkbox.focus()
  await page.keyboard.press('Space')
  await expect(checkbox).not.toBeChecked()

  await expect(graphCounts(page)).toHaveText(countsFor({ quantumBroken: false }))
  await expect(page).toHaveURL(/#\/graph\?quantum=0$/)
  await expect(node(page, 'ddh')).toHaveCount(0)
  await expect(node(page, `and:${joint}`)).toHaveCount(0)
  await expect(node(page, 'decisional-lwe')).toBeVisible()
  await expect(node(page, 'uowhf')).toBeVisible()
  await expect(edge(page, 'owf-to-prg-hastad-1999')).toHaveCount(1)
})

test('seals machine-checked results on the result arrow only', async ({ page }) => {
  await expect(edge(page, joint).locator('.edge-seal.is-standalone')).toBeVisible()
  await expect(edge(page, joint).locator('.react-flow__edge-text')).toHaveCount(0)
  await expect(edge(page, `and:${joint}:ddh`).locator('.edge-seal')).toHaveCount(0)
  await expect(node(page, `and:${joint}`)).toHaveText('AND')
  await expect(edge(page, 'owf-to-prg-hastad-1999').locator('.edge-seal')).toHaveCount(0)

  // Selecting the seal selects its result.
  await edge(page, joint).locator('.edge-seal').click()
  await expect(detailTitle(page)).toHaveText('IND-CCA2 public-key encryption')

  const display = await openDisplay(page)
  await display.getByRole('checkbox', { name: 'Citation labels' }).check()
  await expect(edge(page, joint).locator('.react-flow__edge-text')).toHaveText('Cramer et al. 1998')
  await expect(edge(page, joint).locator('.react-flow__edge-textwrapper .edge-seal')).toBeVisible()
  await expect(edge(page, 'owf-to-prg-hastad-1999').locator('.edge-seal')).toHaveCount(0)
})

test('hides concepts and joint implications filtered out in Display', async ({ page }) => {
  const display = await openDisplay(page)
  await display.getByRole('checkbox', { name: 'Assumptions', exact: true }).uncheck()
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

test('keeps the reader zoom when the canvas is resized', async ({ page }) => {
  // Phones resize the canvas as the browser toolbar shows and hides during scrolling.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const zoom = page.locator('.zoom-level')
  const fit = page.getByRole('button', { name: 'Fit graph' })
  await fit.click()
  const fitted = await zoom.textContent()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(zoom).not.toHaveText(fitted!)
  const zoomed = await zoom.textContent()

  const canvas = page.locator('#graph-canvas')
  const height = await canvas.evaluate((element) => element.clientHeight)
  const viewport = page.viewportSize()!
  await page.setViewportSize({ width: viewport.width, height: viewport.height - 140 })
  await expect.poll(() => canvas.evaluate((element) => element.clientHeight)).not.toBe(height)
  // Give a refit, which runs without animation here, time to happen before checking that it did not.
  await page.waitForTimeout(300)
  await expect(zoom).toHaveText(zoomed!)
})

test('follows viewport width until the reader chooses an orientation', async ({ page }) => {
  const display = await openDisplay(page)
  const horizontal = display.getByRole('button', { name: 'Horizontal' })
  const vertical = display.getByRole('button', { name: 'Vertical' })
  await page.setViewportSize({ width: 900, height: 800 })
  await expect(horizontal).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(vertical).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 900, height: 800 })
  await expect(horizontal).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/#\/graph$/)

  await vertical.click()
  await expect(page).toHaveURL(/layout=tb$/)
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(vertical).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 900, height: 800 })
  await expect(vertical).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await openDisplay(page)
  await expect(vertical).toHaveAttribute('aria-pressed', 'true')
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

    // Selecting a concept zooms in on it; fit the graph so the AND node is back in view.
    await page.getByRole('button', { name: 'Fit graph' }).click()
    await node(page, `and:${joint}`).click()
    await expect(detailTitle(page)).toHaveText('IND-CCA2 public-key encryption')
    await expect(details(page).getByRole('link', { name: /Open paper/ })).toHaveCount(2)
    await expect(details(page).getByRole('link', { name: /Open paper/ }).first()).toHaveAttribute('target', '_blank')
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

test('keeps every concept label inside its node at reading zoom', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const canvas = page.locator('#graph-canvas')
  await canvas.focus()
  // Overview mode shows short acronyms; zoom in until the full names appear.
  while (await canvas.getAttribute('data-overview') === 'true') await page.keyboard.press('+')
  // Measure with the web fonts: the fallback font is wider and wraps differently.
  await page.evaluate(async () => { await document.fonts.ready })

  // Poll so the check reads the settled layout rather than a frame mid-zoom.
  await expect.poll(() => page.locator('.concept-node').evaluateAll((nodes) => nodes.flatMap((node) => {
    const box = node.getBoundingClientRect()
    return [...node.querySelectorAll('.node-meta, .node-name')].some((part) => {
      const rect = part.getBoundingClientRect()
      return rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5 || rect.right > box.right + 0.5
    }) ? [node.querySelector('.node-name')!.textContent] : []
  }))).toEqual([])
})
