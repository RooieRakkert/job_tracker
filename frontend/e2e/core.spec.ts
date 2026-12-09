import { expect, test } from '@playwright/test'

// One spec file per feature. Every feature adds its user flows here before it is finalized.

test('navigation shows every section', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Tracker', 'Calendar', 'Resume & letters', 'Study']) {
    await page.getByRole('link', { name }).click()
    await expect(page.locator('h1')).toBeVisible()
  }
})

test('job lifecycle: create, change status, open job page, delete', async ({ page, request }) => {
  const job = await (
    await request.post('/api/jobs', { data: { company: 'E2E Corp', title: 'Staff ML Engineer' } })
  ).json()

  await page.goto('/')
  const row = page.getByRole('row', { name: /E2E Corp/ })
  await expect(row).toBeVisible()

  await row.getByRole('combobox').first().selectOption('Applied')
  await expect
    .poll(async () => (await (await request.get(`/api/applications?job_id=${job.id}`)).json())[0].status)
    .toBe('Applied')

  await row.getByRole('link', { name: 'Staff ML Engineer' }).click()
  await expect(page).toHaveURL(`/jobs/${job.id}`)

  expect((await request.delete(`/api/jobs/${job.id}`)).status()).toBe(204)
})

test('study notes are listed and readable', async ({ page }) => {
  await page.goto('/study')
  await expect(page.getByText('Study notes').first()).toBeVisible()
})
