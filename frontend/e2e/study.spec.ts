import { expect, test } from '@playwright/test'

// Runs against the real notes in study/, so it checks notes that ship with the repo.

test('notes are listed grouped by area folder', async ({ page }) => {
  await page.goto('/study')
  const nav = page.getByRole('navigation').filter({ has: page.getByPlaceholder('Search notes…') })
  for (const area of ['ml', 'data structures algorithms', 'ml system design', 'behavioral']) {
    await expect(nav.getByRole('heading', { name: area, exact: true })).toBeVisible()
  }
  await expect(nav.getByRole('button', { name: 'Evaluation Metrics' })).toBeVisible()
  await expect(nav.getByRole('button', { name: /README/i })).toHaveCount(0)
})

test('search matches titles and full text', async ({ page }) => {
  await page.goto('/study')
  const search = page.getByPlaceholder('Search notes…')
  const results = page.getByRole('navigation').filter({ has: search }).getByRole('button')

  await search.fill('CUPED') // only in the body of the A/B testing note
  await expect(results).toHaveCount(1)
  await expect(results.first()).toContainText('A/B Testing & Experimentation')
  await expect(results.first()).toContainText('CUPED')

  await search.fill('no such topic xyz')
  await expect(page.getByText('No matches.')).toBeVisible()

  await search.fill('')
  await expect(results.filter({ hasText: 'Clustering' })).toBeVisible()
})

test('a note renders tables, math, code and a table of contents', async ({ page }) => {
  await page.goto('/study')
  await page.getByRole('button', { name: 'Evaluation Metrics' }).click()
  await expect(page).toHaveURL(/note=ml%2Fevaluation-metrics\.md/)

  const article = page.locator('article')
  await expect(article.getByRole('heading', { level: 1, name: 'Evaluation Metrics' })).toBeVisible()
  await expect(article.locator('table').first()).toBeVisible()
  await expect(article.locator('.katex-display').first()).toBeVisible()
  await expect(article.locator('.katex-error')).toHaveCount(0)
  await expect(article).not.toContainText('title: Evaluation Metrics') // front matter is hidden

  await page.getByRole('link', { name: 'Calibration' }).click() // table of contents
  await expect(article.getByRole('heading', { name: 'Calibration' })).toBeInViewport()

  await page.getByRole('button', { name: 'Dynamic Programming' }).click()
  await expect(article.locator('pre code.hljs').first()).toBeVisible()
  await expect(article.locator('pre .hljs-keyword').first()).toBeVisible()
})

test('relative links between notes open in the app', async ({ page }) => {
  await page.goto('/study?note=data-structures-algorithms/heaps.md')
  await page.locator('article').getByRole('link', { name: 'trees and graphs' }).click()
  await expect(page).toHaveURL(/note=data-structures-algorithms%2Ftrees-and-graphs\.md/)
  await expect(page.getByRole('heading', { name: 'Shortest paths' })).toBeInViewport()
})
