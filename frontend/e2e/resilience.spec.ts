import { expect, test } from '@playwright/test'

// Regression: the page used to give up for good when the backend wasn't ready yet (502 from
// the dev proxy right after start-up).
test('tracker retries until the backend answers', async ({ page }) => {
  let calls = 0
  await page.route('**/api/overview', (route) => {
    calls += 1
    if (calls <= 2) return route.fulfill({ status: 502, body: 'Bad Gateway' })
    return route.continue()
  })
  await page.goto('/')
  await expect(page.getByText("Can't reach the backend yet")).toBeVisible()
  await expect(page.getByText("Can't reach the backend yet")).toBeHidden({ timeout: 15_000 })
  expect(calls).toBeGreaterThanOrEqual(3)
})
