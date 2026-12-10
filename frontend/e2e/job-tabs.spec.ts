import { expect, test } from '@playwright/test'

test('job page has Details and Application tabs; history dates are editable', async ({ page, request }) => {
  const job = await (await request.post('/api/jobs', { data: { company: 'Tabs Co', title: 'Senior Data Scientist' } })).json()
  const [application] = await (await request.get(`/api/applications?job_id=${job.id}`)).json()

  await page.goto(`/jobs/${job.id}`)
  await expect(page.getByRole('heading', { name: 'Senior Data Scientist' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Application' })).toBeHidden()

  await page.getByRole('tab', { name: 'Application' }).click()
  await expect(page).toHaveURL(/tab=application/)
  await expect(page.getByRole('heading', { name: 'Application' })).toBeVisible()

  // Add "Applied" on a chosen day, then move it.
  await page.getByLabel('New step', { exact: true }).selectOption('Applied')
  await page.getByLabel('New step date').fill('2026-12-03')
  await page.getByRole('button', { name: 'Add step' }).click()
  await expect
    .poll(async () => (await (await request.get(`/api/applications/${application.id}`)).json()).applied_on)
    .toBe('2026-12-03')

  // Wait for the list to show both steps (Applied is the newest, so first) before editing it.
  await expect(page.getByLabel('Date of step')).toHaveCount(2)
  await expect(page.getByLabel('Pipeline step').first()).toHaveValue('Applied')
  await page.getByLabel('Date of step').first().fill('2026-12-05')
  await expect
    .poll(async () => (await (await request.get(`/api/applications/${application.id}`)).json()).applied_on)
    .toBe('2026-12-05')

  await request.delete(`/api/jobs/${job.id}`)
})
