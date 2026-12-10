// Owned by the ingestion feature: job fields (editable, incl. pay override) and listing backups.
import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, ROLE_TYPES, type Job } from '../../shared/api.ts'
import { SOURCE_LABEL, type Snapshot, type SnapshotInfo } from './ingest.ts'
import { inputClass } from '../../shared/ui.ts'

// Markdown (KaTeX, highlighting) is a heavy chunk: load it when a description is shown.
const Markdown = lazy(() => import('../../shared/Markdown.tsx'))

const card = 'rounded-xl border border-slate-200 bg-white p-6 shadow-sm'
const SENIORITIES = ['Senior', 'Staff', 'Other'] as const

const thousands = (n: number) => `${Math.round(n / 1000)}k`
const range = (lo: number | null, hi: number | null, fmt: (n: number) => string = String) =>
  lo != null && hi != null && lo !== hi ? `${fmt(lo)}–${fmt(hi)}` : lo != null ? `${fmt(lo)}${hi == null ? '+' : ''}` : hi != null ? `up to ${fmt(hi)}` : null
const formatDate = (iso: string) =>
  new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function JobDetails({ jobId }: { jobId: number }) {
  const [job, setJob] = useState<Job | null>(null)
  const [missing, setMissing] = useState(false)
  const [editing, setEditing] = useState(false)

  const load = useCallback(() => {
    api
      .get<Job>(`/jobs/${jobId}`)
      .then(setJob)
      .catch(() => setMissing(true))
  }, [jobId])

  useEffect(load, [load])

  if (missing) return <section className={`${card} text-sm text-slate-500`}>Job {jobId} not found.</section>
  if (!job) return <section className={`${card} text-sm text-slate-400`}>Loading…</section>

  return (
    <>
      {editing ? (
        <EditJob
          job={job}
          onDone={(saved) => {
            if (saved) setJob(saved)
            setEditing(false)
          }}
        />
      ) : (
        <JobView job={job} onEdit={() => setEditing(true)} />
      )}
      <Backups jobId={jobId} />
    </>
  )
}

// --- View --------------------------------------------------------------------------------

function Chip({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'indigo' | 'emerald' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  }
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

// Contact text with email addresses and links made clickable.
function ContactText({ text }: { text: string }) {
  return text.split(/(\S+@\S+\.\S+|https?:\/\/\S+)/g).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : (
      <a key={i} href={part.includes('@') ? `mailto:${part}` : part} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
        {part}
      </a>
    ),
  )
}

function JobView({ job, onEdit }: { job: Job; onEdit: () => void }) {
  const yoe = range(job.yoe_min, job.yoe_max)
  const pay = range(job.pay_min, job.pay_max, thousands)
  return (
    <>
      <section className={card}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium uppercase tracking-wide text-indigo-600">{job.company}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{job.title}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {job.location}
              {job.url && (
                <>
                  {' · '}
                  <a href={job.url} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                    Original listing ↗
                  </a>
                </>
              )}
            </p>
            {(job.source || job.contact) && (
              <p className="mt-1 text-sm text-slate-500">
                {job.source && <span className="font-medium text-slate-600">{job.source}</span>}
                {job.source && job.contact && ' · '}
                {job.contact && <ContactText text={job.contact} />}
              </p>
            )}
          </div>
          <button
            onClick={onEdit}
            className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {job.role_type && <Chip tone="indigo">{job.role_type}</Chip>}
          {job.seniority && <Chip tone="indigo">{job.seniority}</Chip>}
          {yoe && <Chip>{yoe} yrs experience</Chip>}
          {pay && (
            <Chip tone="emerald">
              {job.pay_currency} {pay}
              {job.pay_source && <span className="font-normal opacity-70"> · {job.pay_source}</span>}
            </Chip>
          )}
        </div>

        {job.tech_stack.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {job.tech_stack.map((t) => (
              <span key={t} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600">
                {t}
              </span>
            ))}
          </div>
        )}

        {!job.role_type && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Not parsed yet. Ask Claude Code to "parse new jobs" to fill in the details from the listing backup.
          </p>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Description</h2>
        {job.description ? <Suspense fallback={null}>
            <div className="prose prose-sm prose-slate max-w-none prose-a:text-indigo-600">
              <Markdown text={job.description} />
            </div>
          </Suspense> : <p className="text-sm text-slate-400">No description yet.</p>}
      </section>
    </>
  )
}

// --- Edit --------------------------------------------------------------------------------

const PAY_FIELDS = ['pay_min', 'pay_max', 'pay_currency'] as const

function EditJob({ job, onDone }: { job: Job; onDone: (saved?: Job) => void }) {
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const num = (v: string) => (v.trim() === '' ? null : Math.round(Number(v)))
    const changes: Partial<Job> = {
      company: f.company.trim(),
      title: f.title.trim(),
      url: f.url.trim() || null,
      source: f.source.trim() || null,
      contact: f.contact.trim() || null,
      location: f.location.trim(),
      region: f.region.trim(),
      role_type: (f.role_type || null) as Job['role_type'],
      seniority: (f.seniority || null) as Job['seniority'],
      yoe_min: num(f.yoe_min),
      yoe_max: num(f.yoe_max),
      tech_stack: f.tech_stack
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      description: f.description.trim() || null,
      pay_min: num(f.pay_min),
      pay_max: num(f.pay_max),
      pay_currency: f.pay_currency.trim().toUpperCase() || 'EUR',
    }
    // Editing the pay by hand overrides whatever the listing or levels.fyi said.
    if (PAY_FIELDS.some((k) => changes[k] !== job[k])) {
      changes.pay_source = changes.pay_min == null && changes.pay_max == null ? null : 'manual'
    }
    try {
      onDone(await api.patch<Job>(`/jobs/${job.id}`, changes))
    } catch (err) {
      setError(String(err))
    }
  }

  const field = (label: string, input: ReactNode, wide = false) => (
    <label className={`block text-xs font-medium text-slate-500 ${wide ? 'md:col-span-2' : ''}`}>
      <span className="mb-1 block">{label}</span>
      {input}
    </label>
  )
  const text = (name: keyof Job, props: { required?: boolean; type?: string; placeholder?: string } = {}) => (
    <input name={name} defaultValue={(job[name] as string | number | null) ?? ''} className={inputClass} {...props} />
  )

  return (
    <form onSubmit={submit} className={`${card} space-y-6`}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Edit job</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => onDone()} className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-500">Save</button>
        </div>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {field('Company', text('company', { required: true }), true)}
        {field('Title', text('title', { required: true }), true)}
        {field('Listing URL', text('url', { type: 'url' }), true)}
        {field('Source (how it reached you)', text('source', { placeholder: 'Recruiter email' }), true)}
        {field('Contact', text('contact', { placeholder: 'Name, email or profile link' }), true)}
        {field('Location', text('location'))}
        {field('Region', text('region'))}
        {field(
          'Role type',
          <select name="role_type" defaultValue={job.role_type ?? ''} className={inputClass}>
            <option value="">—</option>
            {ROLE_TYPES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>,
        )}
        {field(
          'Seniority',
          <select name="seniority" defaultValue={job.seniority ?? ''} className={inputClass}>
            <option value="">—</option>
            {SENIORITIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>,
        )}
        {field('Min. years of experience', text('yoe_min', { type: 'number' }))}
        {field('Max. years of experience', text('yoe_max', { type: 'number' }))}
        {field(
          'Tech stack (comma separated)',
          <input name="tech_stack" defaultValue={job.tech_stack.join(', ')} placeholder="Python, PyTorch, Spark" className={inputClass} />,
          true,
        )}
      </div>

      <fieldset className="rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-xs font-medium text-slate-500">
          Pay: yearly base{job.pay_source && ` · currently from ${job.pay_source}`}. Changing it marks it as manual.
        </legend>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {field('Min', text('pay_min', { type: 'number', placeholder: '80000' }))}
          {field('Max', text('pay_max', { type: 'number', placeholder: '110000' }))}
          {field('Currency', text('pay_currency', { placeholder: 'EUR' }))}
        </div>
      </fieldset>

      {field(
        'Description (Markdown)',
        <textarea name="description" defaultValue={job.description ?? ''} rows={14} className={`${inputClass} font-mono`} />,
        true,
      )}
    </form>
  )
}

// --- Listing backups ---------------------------------------------------------------------

function Backups({ jobId }: { jobId: number }) {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([])
  const [open, setOpen] = useState<{ snapshot: Snapshot; view: 'text' | 'html' } | null>(null)

  useEffect(() => {
    api
      .get<SnapshotInfo[]>(`/jobs/${jobId}/snapshots`)
      .then(setSnapshots)
      .catch(() => setSnapshots([]))
  }, [jobId])

  const show = async (info: SnapshotInfo, view: 'text' | 'html') => {
    if (open?.snapshot.id === info.id && open.view === view) return setOpen(null)
    const snapshot = open?.snapshot.id === info.id ? open.snapshot : await api.get<Snapshot>(`/snapshots/${info.id}`)
    setOpen({ snapshot, view })
  }

  const button = (active: boolean) =>
    `rounded-md px-2.5 py-1 text-xs font-medium ${active ? 'bg-indigo-600 text-white' : 'text-indigo-700 hover:bg-indigo-50'}`

  return (
    <section className={card}>
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Listing backups</h2>
      <p className="mb-4 text-xs text-slate-400">Local copies, so the listing stays readable after the posting goes offline.</p>
      {snapshots.length === 0 && <p className="text-sm text-slate-400">No backups for this job.</p>}
      <ul className="divide-y divide-slate-100">
        {snapshots.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <div className="min-w-0">
              <span className="font-medium text-slate-800">{formatDate(s.fetched_at)}</span>
              <span className="ml-2 text-slate-500">{SOURCE_LABEL[s.source]}</span>
              {s.source_url && <span className="ml-2 truncate text-xs text-slate-400">{URL.parse(s.source_url)?.hostname}</span>}
            </div>
            <div className="flex shrink-0 gap-1">
              <button onClick={() => show(s, 'text')} className={button(open?.snapshot.id === s.id && open.view === 'text')}>
                Text
              </button>
              {s.has_html && (
                <button onClick={() => show(s, 'html')} className={button(open?.snapshot.id === s.id && open.view === 'html')}>
                  Original page
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {open?.view === 'text' && (
        <pre className="mt-4 max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-700">
          {open.snapshot.text}
        </pre>
      )}
      {open?.view === 'html' && open.snapshot.html && (
        // sandbox="" disables scripts, forms and same-origin access: the stored page is inert.
        <iframe
          title="Original listing"
          sandbox=""
          srcDoc={withBase(open.snapshot.html, open.snapshot.source_url)}
          className="mt-4 h-[40rem] w-full rounded-lg border border-slate-200 bg-white"
        />
      )}
    </section>
  )
}

/** Resolve the page's relative links and images against where it came from. */
function withBase(html: string, url: string | null) {
  if (!url || /<base\s/i.test(html)) return html
  const base = `<base href="${url.replace(/"/g, '&quot;')}">`
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + base) : base + html
}
