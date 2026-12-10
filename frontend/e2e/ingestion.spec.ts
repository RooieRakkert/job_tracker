import { expect, test } from '@playwright/test'

// Ingestion: add a job from a link / pasted text / saved HTML page, view and edit its details.

const POSTING = {
  '@context': 'https://schema.org',
  '@type': 'JobPosting',
  title: 'Senior Machine Learning Engineer',
  hiringOrganization: { name: 'Fixture BV' },
  jobLocation: { address: { addressLocality: 'Amsterdam', addressCountry: 'Netherlands' } },
  description: '<p>Build ranking models.</p><ul><li>Python</li><li>Spark</li></ul>',
  baseSalary: { currency: 'EUR', value: { minValue: 90000, maxValue: 120000, unitText: 'YEAR' } },
}
const SAVED_PAGE = `<html><head><title>Job</title>
<link rel="canonical" href="https://jobs.fixture.example/123">
<script type="application/ld+json">${JSON.stringify(POSTING)}</script></head>
<body><h1>Senior Machine Learning Engineer</h1><p>Original page body.</p></body></html>`

test('unreachable link falls back to pasted text, then shows the backup', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '+ Add job' }).click()
  await page.getByPlaceholder('https://… listing URL').fill('http://127.0.0.1:9/job/1')
  await page.getByRole('button', { name: 'Save job' }).click()

  // The fetch fails: the form explains and switches to pasting, keeping the URL.
  await expect(page.getByText(/Could not fetch the page/)).toBeVisible()
  await page.getByPlaceholder(/Paste the full listing text/).fill('Staff Data Scientist\nWork on pricing.')
  await page.getByRole('button', { name: 'Save job' }).click()

  await expect(page).toHaveURL(/\/jobs\/\d+$/)
  await expect(page.getByRole('heading', { name: 'Untitled listing' })).toBeVisible()
  await expect(page.getByText('Not parsed yet')).toBeVisible()
  await expect(page.getByText('Pasted text')).toBeVisible()
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await expect(page.getByText('Work on pricing.')).toBeVisible()
})

test('saved HTML page is prefilled from JSON-LD and viewable in a sandbox', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '+ Add job' }).click()
  await page.getByRole('button', { name: 'HTML file' }).click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'listing.html', mimeType: 'text/html', buffer: Buffer.from(SAVED_PAGE) })
  await page.getByRole('button', { name: 'Save job' }).click()

  await expect(page).toHaveURL(/\/jobs\/\d+$/)
  await expect(page.getByRole('heading', { name: 'Senior Machine Learning Engineer' })).toBeVisible()
  await expect(page.getByText('Fixture BV')).toBeVisible()
  await expect(page.getByText('EUR 90k–120k')).toBeVisible()
  await expect(page.getByRole('link', { name: /Original listing/ })).toHaveAttribute('href', 'https://jobs.fixture.example/123')
  await expect(page.getByRole('listitem').filter({ hasText: 'Spark' })).toBeVisible()

  await page.getByRole('button', { name: 'Original page' }).click()
  const frame = page.locator('iframe[title="Original listing"]')
  await expect(frame).toHaveAttribute('sandbox', '')
  await expect(page.frameLocator('iframe[title="Original listing"]').getByText('Original page body.')).toBeVisible()
})

test('edit job fields and override pay manually', async ({ page, request }) => {
  const job = await (await request.post('/api/jobs/ingest', { data: { text: 'Some listing' } })).json()
  await page.goto(`/jobs/${job.id}`)
  await page.getByRole('button', { name: 'Edit' }).click()

  await page.getByLabel('Company').fill('Edited Co')
  await page.getByLabel('Title').fill('Staff Applied Scientist')
  await page.getByLabel('Role type').selectOption('Applied Science')
  await page.getByLabel('Seniority').selectOption('Staff')
  await page.getByLabel('Tech stack (comma separated)').fill('Python, JAX')
  await page.getByLabel('Min', { exact: true }).fill('100000')
  await page.getByLabel('Description (Markdown)').fill('## Role\n- Build **models**')
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page.getByRole('heading', { name: 'Staff Applied Scientist' })).toBeVisible()
  await expect(page.getByText('EUR 100k+')).toBeVisible()
  await expect(page.getByText('· manual')).toBeVisible()
  await expect(page.getByText('JAX')).toBeVisible()
  await expect(page.getByText('Not parsed yet')).toHaveCount(0)

  const saved = await (await request.get(`/api/jobs/${job.id}`)).json()
  expect(saved).toMatchObject({ company: 'Edited Co', role_type: 'Applied Science', pay_min: 100000, pay_source: 'manual' })
})

test('a job without public listing: add by hand with source and contact', async ({ page, request }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '+ Add job' }).click()
  await page.getByRole('button', { name: 'No public listing' }).click()
  await expect(page.getByPlaceholder(/Listing URL/)).toHaveCount(0)
  await page.getByPlaceholder('Company').fill('Hidden Co')
  await page.getByPlaceholder('Job title').fill('Applied Scientist')
  await page.getByPlaceholder(/How it reached you/).fill('Recruiter email')
  await page.getByPlaceholder(/Contact:/).fill('Jane Hirer jane@hidden.example')
  await page.getByPlaceholder(/What you know about the role/).fill('Team wants **causal ML**.')
  await page.getByRole('button', { name: 'Save job' }).click()

  await expect(page).toHaveURL(/\/jobs\/\d+$/)
  await expect(page.getByText('Recruiter email')).toBeVisible()
  await expect(page.getByRole('link', { name: 'jane@hidden.example' })).toHaveAttribute('href', 'mailto:jane@hidden.example')
  await expect(page.getByText('causal ML')).toBeVisible()
  const [job] = (await (await request.get('/api/jobs')).json()).filter((j: { company: string }) => j.company === 'Hidden Co')
  expect(job.url).toBeNull()
  await request.delete(`/api/jobs/${job.id}`)
})
