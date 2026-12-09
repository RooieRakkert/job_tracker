import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ROLE_TYPES, STATUSES, type Application, type Job, type Status } from '../api.ts'
import PageHeader from '../components/PageHeader.tsx'

const STATUS_STYLE: Record<Status, string> = {
  Saved: 'bg-slate-100 text-slate-700',
  Applied: 'bg-sky-100 text-sky-800',
  'Recruiter screen': 'bg-violet-100 text-violet-800',
  Interviewing: 'bg-amber-100 text-amber-800',
  Offer: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-rose-100 text-rose-800',
  Withdrawn: 'bg-slate-200 text-slate-600',
  Ghosted: 'bg-zinc-200 text-zinc-600',
}

const formatPay = (job: Job) =>
  job.pay_min || job.pay_max
    ? `${job.pay_currency} ${[job.pay_min, job.pay_max].filter(Boolean).map((n) => `${Math.round(n! / 1000)}k`).join('–')}`
    : '—'

export default function Tracker() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    try {
      const [j, a] = await Promise.all([api.get<Job[]>('/jobs'), api.get<Application[]>('/applications')])
      setJobs(j)
      setApplications(a)
      setError(null)
    } catch (e) {
      setError(String(e))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const jobsById = new Map(jobs.map((j) => [j.id, j]))
  const rows = applications
    .map((a) => ({ application: a, job: jobsById.get(a.job_id)! }))
    .filter((r) => r.job)
    .sort((a, b) => b.application.created_at.localeCompare(a.application.created_at))

  const setStatus = async (application: Application, status: Status) => {
    await api.patch(`/applications/${application.id}`, { status })
    load()
  }

  const removeJob = async (job: Job) => {
    if (!confirm(`Delete ${job.title} at ${job.company}? This removes its backup and history too.`)) return
    await api.delete(`/jobs/${job.id}`)
    load()
  }

  return (
    <>
      <PageHeader title="Applications" subtitle={`${rows.length} tracked`}>
        <button
          onClick={() => setAdding((v) => !v)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500"
        >
          {adding ? 'Cancel' : '+ Add job'}
        </button>
      </PageHeader>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Can't reach the backend. Is it running? ({error})
        </div>
      )}

      {adding && (
        <AddJobForm
          onAdded={() => {
            setAdding(false)
            load()
          }}
        />
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Company</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Pay</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ application, job }) => (
              <tr key={application.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{job.company}</td>
                <td className="px-4 py-3">
                  {job.url ? (
                    <a href={job.url} target="_blank" rel="noreferrer" className="hover:text-indigo-600 hover:underline">
                      {job.title}
                    </a>
                  ) : (
                    job.title
                  )}
                </td>
                <td className="px-4 py-3 text-slate-500">{job.role_type ?? '—'}</td>
                <td className="px-4 py-3 text-slate-500">{formatPay(job)}</td>
                <td className="px-4 py-3">
                  <select
                    value={application.status}
                    onChange={(e) => setStatus(application, e.target.value as Status)}
                    className={`cursor-pointer rounded-full border-0 px-3 py-1 text-xs font-medium ${STATUS_STYLE[application.status]}`}
                  >
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => removeJob(job)} className="text-slate-400 hover:text-rose-600" title="Delete">
                    ✕
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && !error && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                  No applications yet. Add your first job to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100'

function AddJobForm({ onAdded }: { onAdded: () => void }) {
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    await api.post('/jobs', {
      company: form.company,
      title: form.title,
      url: form.url || null,
      role_type: form.role_type || null,
    })
    onAdded()
  }

  return (
    <form onSubmit={submit} className="mb-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-5">
      <input name="company" required placeholder="Company" className={inputClass} />
      <input name="title" required placeholder="Job title" className={inputClass} />
      <input name="url" type="url" placeholder="Listing URL" className={inputClass} />
      <select name="role_type" className={inputClass} defaultValue="">
        <option value="">Type…</option>
        {ROLE_TYPES.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">Save</button>
    </form>
  )
}
