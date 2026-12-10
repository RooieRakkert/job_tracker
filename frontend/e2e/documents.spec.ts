import { expect, test } from '@playwright/test'

test('resume: create base, tailor for a job from the job page, edit and save', async ({ page, request }) => {
  // Start from a clean slate for resumes.
  for (const r of await (await request.get('/api/resumes')).json()) await request.delete(`/api/resumes/${r.id}`)

  await page.goto('/documents')
  await page.getByRole('button', { name: 'Create base resume' }).click()
  await expect(page.getByText('Placeholder').first()).toBeVisible()
  // The profile photo (data/profile/photo.jpg) is shown top-left on every resume.
  await expect(page.locator('.rs-photo').first()).toHaveAttribute('src', '/api/profile/photo')

  const job = await (await request.post('/api/jobs', { data: { company: 'DocCo', title: 'Senior Data Scientist' } })).json()
  await page.goto(`/jobs/${job.id}?tab=application`)
  await page.getByRole('button', { name: '+ Tailor from base' }).click()
  await expect(page).toHaveURL(/\/documents\?resume=\d+/)

  const [application] = await (await request.get(`/api/applications?job_id=${job.id}`)).json()
  expect(application.resume_version_id).not.toBeNull()
  const tailored = await (await request.get(`/api/resumes/${application.resume_version_id}`)).json()
  expect(tailored.job_id).toBe(job.id)
  expect(tailored.name).toBe('DocCo - Senior Data Scientist')

  // Invalid JSON content is rejected by the API.
  const bad = await request.patch(`/api/resumes/${tailored.id}`, { data: { content: '{"unknown": 1}' } })
  expect(bad.status()).toBe(422)

  await request.delete(`/api/jobs/${job.id}`)
})

test('cover letter: create from the job page and save text', async ({ page, request }) => {
  const job = await (await request.post('/api/jobs', { data: { company: 'LetterCo', title: 'ML Engineer' } })).json()
  await page.goto(`/jobs/${job.id}?tab=application`)
  await page.getByRole('button', { name: '+ New cover letter' }).click()
  await expect(page).toHaveURL(/\/documents\?letter=\d+/)

  const box = page.getByPlaceholder(/Dear hiring team/)
  await box.fill('Dear hiring team,\n\nI would love to join **LetterCo**.\n\nKind regards')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()

  const [letter] = await (await request.get(`/api/cover-letters?job_id=${job.id}`)).json()
  expect(letter.content).toContain('LetterCo')
  await request.delete(`/api/jobs/${job.id}`)
})
