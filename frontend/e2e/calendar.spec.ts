import { expect, test } from '@playwright/test'

// Regression: a call added to an application must show up in Calendar > Month on its date.
// (A user re-dated the status history step instead of the interview, so nothing appeared.)
test('undated interview: set its date, then see it in Calendar month view', async ({ page, request }) => {
  const job = await (await request.post('/api/jobs', { data: { company: 'Calendar Co', title: 'ML Engineer' } })).json()
  const [application] = await (await request.get(`/api/applications?job_id=${job.id}`)).json()
  await request.post('/api/interviews', { data: { application_id: application.id, stage: 'Recruiter screening call' } })

  // Last day of the current month: always visible in the current month view.
  const now = new Date()
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const day = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`

  // Undated: listed under "To schedule", not on the month grid.
  await page.goto('/calendar?view=month')
  await expect(page.getByText('Calendar Co')).toHaveCount(0)

  await page.goto(`/jobs/${job.id}?tab=application`)
  await page.getByRole('button', { name: 'Set date & time' }).click()
  await page.getByLabel('Date & time').fill(`${day}T11:00`)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Set date & time')).toHaveCount(0)

  await page.goto('/calendar?view=month')
  await expect(page.getByText('Recruiter screening call').first()).toBeVisible()

  await request.delete(`/api/jobs/${job.id}`)
})
