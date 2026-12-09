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
  await panel.getByLabel('Status').selectOption('Interviewing')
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
