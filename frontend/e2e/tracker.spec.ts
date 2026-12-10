import { expect, test } from '@playwright/test'

// Tracker feature: application panel (status, interviews, tasks), matrix, calendar and timeline.

const inDays = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

test('plan an application: status, interview and task show up in matrix and calendar', async ({ page, request }) => {
  const job = await (await request.post('/api/jobs', { data: { company: 'Tracker Co', title: 'Senior Applied Scientist' } })).json()

  // Job page: change status, add an interview and a task.
  await page.goto(`/jobs/${job.id}?tab=application`)
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Application' }) })
  await panel.getByLabel('Status', { exact: true }).selectOption('Interviewing')
  await expect(panel.getByLabel('Pipeline step').first()).toHaveValue('Interviewing')

  await panel.getByRole('button', { name: '+ Add interview' }).click()
  await panel.getByLabel('Stage').fill('ML system design')
  await panel.getByLabel('Date & time').fill(`${inDays(3)}T14:00`)
  await panel.getByLabel('Prep notes').fill('Review ranking systems')
  await panel.getByRole('button', { name: 'Add interview' }).click()
  await expect(panel.getByText('ML system design')).toBeVisible()
  await expect(panel.getByText('in 3d')).toBeVisible()

  await panel.getByPlaceholder(/New task/).fill('Mock interview')
  await panel.getByTitle('Due date').fill(inDays(0))
  await panel.getByRole('button', { name: 'Add task' }).click()
  const task = panel.getByRole('listitem').filter({ hasText: 'Mock interview' })
  await expect(task).toBeVisible()
  await task.getByRole('checkbox').click()
  await expect(task.getByRole('checkbox')).toBeChecked()
  await task.getByRole('checkbox').click()
  await expect(task.getByRole('checkbox')).not.toBeChecked()

  // Matrix: next interview and task, and the closed filter hides active applications.
  await page.goto('/')
  const row = page.getByRole('row', { name: /Tracker Co/ })
  await expect(row.getByText('ML system design')).toBeVisible()
  await expect(row.getByText('Mock interview')).toBeVisible()
  await page.getByRole('button', { name: 'closed', exact: true }).click()
  await expect(row).toBeHidden()

  // Calendar: agenda, month grid and timeline all link back to the job.
  await page.goto('/calendar')
  await expect(page.getByRole('link', { name: /ML system design interview.*Tracker Co/ })).toBeVisible()
  await page.getByRole('button', { name: 'month', exact: true }).click()
  await expect(page.getByRole('button', { name: /Tracker Co . Mock interview/ })).toBeVisible()
  await page.getByRole('button', { name: 'timeline', exact: true }).click()
  await page.getByRole('link', { name: /Tracker Co/ }).click()
  await expect(page).toHaveURL(`/jobs/${job.id}`)

  expect((await request.delete(`/api/jobs/${job.id}`)).status()).toBe(204)
})

test('application timeline: status steps and tasks together, with explainers', async ({ page, request }) => {
  const job = await (await request.post('/api/jobs', { data: { company: 'Timeline Co', title: 'Staff Data Scientist' } })).json()
  const [application] = await (await request.get(`/api/applications?job_id=${job.id}`)).json()
  await request.post(`/api/applications/${application.id}/history`, {
    data: { status: 'Applied', changed_at: '2026-12-03T12:00:00+01:00' },
  })
  await request.post('/api/tasks', { data: { application_id: application.id, title: 'Send portfolio', due_on: '2026-12-20' } })

  // The Application tab opens on the timeline: status steps and tasks, no extra clicks.
  await page.goto(`/jobs/${job.id}?tab=application`)
  const timeline = page.locator('section', { has: page.getByRole('heading', { name: 'Timeline' }) })
  await expect(timeline.getByLabel('Pipeline step').first()).toHaveValue('Applied')
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Send portfolio' })).toBeVisible()
  // Newest first: the task due on 20 Dec comes before the step on 3 Dec.
  const rows = timeline.getByRole('listitem')
  await expect(rows.first()).toContainText('Send portfolio')

  // Hover explainers on "status" and "task" say what the calendar shows.
  await page.getByRole('button', { name: 'What is a task?' }).hover()
  await expect(page.getByRole('tooltip')).toContainText('show up in the calendar')
  await page.getByRole('button', { name: 'What is a status step?' }).hover()
  await expect(page.getByRole('tooltip')).toContainText('not shown in the calendar')

  await request.delete(`/api/jobs/${job.id}`)
})
