import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ROLE_TYPES, STATUSES, type Application, type Job, type RoleType, type Status } from '../api.ts'
import PageHeader from '../components/PageHeader.tsx'
import {
  daysBetween,
  fmtDate,
  fmtTime,
  isActive,
  lastUpdate,
  nextInterview,
  nextTask,
  parseDay,
  relDay,
  STATUS_FILL,
  STATUS_STYLE,
  statusPatch,
  today,
  useOverview,
  type OverviewItem,
} from '../tracker.ts'

const formatPay = (job: Job) =>
  job.pay_min || job.pay_max
    ? `${job.pay_currency} ${[job.pay_min, job.pay_max].filter(Boolean).map((n) => `${Math.round(n! / 1000)}k`).join('–')}`
    : '—'

type View = 'active' | 'closed' | 'all'
type SortKey = 'company' | 'status' | 'applied' | 'next' | 'updated'

// Soonest upcoming interview or open task due date: what needs attention first.
const nextDate = (item: OverviewItem) => {
  const i = nextInterview(item)
  const t = nextTask(item)
  const dates = [i && new Date(i.scheduled_at!), t?.due_on && parseDay(t.due_on)].filter(Boolean) as Date[]
  return dates.length ? Math.min(...dates.map((d) => d.getTime())) : Infinity
}

const SORTS: Record<SortKey, (a: OverviewItem, b: OverviewItem) => number> = {
  company: (a, b) => a.job.company.localeCompare(b.job.company),
  status: (a, b) => STATUSES.indexOf(a.application.status) - STATUSES.indexOf(b.application.status),
  applied: (a, b) => (b.application.applied_on ?? '').localeCompare(a.application.applied_on ?? ''),
  next: (a, b) => nextDate(a) - nextDate(b) || lastUpdate(b).getTime() - lastUpdate(a).getTime(),
  updated: (a, b) => lastUpdate(b).getTime() - lastUpdate(a).getTime(),
}

export default function Tracker() {
  const { items, error, loaded, load } = useOverview()
  const [adding, setAdding] = useState(false)
  const [view, setView] = useState<View>('active')
  const [statusFilter, setStatusFilter] = useState<Status | null>(null)
  const [role, setRole] = useState<RoleType | ''>('')
  const [sort, setSort] = useState<SortKey>('next')

  const counts = new Map<Status, number>()
  for (const { application } of items) counts.set(application.status, (counts.get(application.status) ?? 0) + 1)
  const activeCount = items.filter((i) => isActive(i.application.status)).length

  const rows = items
    .filter(({ application: a, job }) => {
      if (role && job.role_type !== role) return false
      if (statusFilter) return a.status === statusFilter
      return view === 'all' || isActive(a.status) === (view === 'active')
    })
    .sort(SORTS[sort])

  const setStatus = async (application: Application, status: Status) => {
    await api.patch(`/applications/${application.id}`, statusPatch(application, status))
    load()
  }

  const removeJob = async (job: Job) => {
    if (!confirm(`Delete ${job.title} at ${job.company}? This removes its backup and history too.`)) return
    await api.delete(`/jobs/${job.id}`)
    load()
  }

  const th = (label: string, k?: SortKey) => (
    <th className="px-4 py-3 font-medium">
      {k ? (
        <button onClick={() => setSort(k)} className={`uppercase tracking-wide hover:text-slate-800 ${sort === k ? 'text-indigo-600' : ''}`}>
          {label}
          {sort === k && ' ↓'}
        </button>
      ) : (
        label
      )}
    </th>
  )

  return (
    <>
      <PageHeader title="Applications" subtitle={`${activeCount} active · ${items.length} tracked`}>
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

      {items.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm shadow-sm">
            {(['active', 'closed', 'all'] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => {
                  setView(v)
                  setStatusFilter(null)
                }}
                className={`rounded-md px-3 py-1 capitalize ${
                  view === v && !statusFilter ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as RoleType | '')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm"
          >
            <option value="">All role types</option>
            {ROLE_TYPES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.filter((s) => counts.get(s)).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(statusFilter === s ? null : s)}
                title={`Show only ${s}`}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                  statusFilter === s
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${STATUS_FILL[s]}`} />
                {s}
                <span className="font-semibold text-slate-800">{counts.get(s)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {th('Company', 'company')}
              {th('Role')}
              {th('Status', 'status')}
              {th('Applied', 'applied')}
              {th('Next up', 'next')}
              {th('Updated', 'updated')}
              {th('Pay')}
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((item) => {
              const { application, job } = item
              return (
                <tr key={application.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{job.company}</td>
                  <td className="px-4 py-3">
                    <Link to={`/jobs/${job.id}`} className="hover:text-indigo-600 hover:underline">
                      {job.title}
                    </Link>
                    {job.role_type && <div className="text-xs text-slate-400">{job.role_type}</div>}
                  </td>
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
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {application.applied_on ? fmtDate(parseDay(application.applied_on)) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <NextUp item={item} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Updated item={item} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatPay(job)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => removeJob(job)} className="text-slate-400 hover:text-rose-600" title="Delete">
                      ✕
                    </button>
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && loaded && !error && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  {items.length ? 'Nothing matches these filters.' : 'No applications yet. Add your first job to get started.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

function NextUp({ item }: { item: OverviewItem }) {
  const interview = nextInterview(item)
  const task = nextTask(item)
  if (!interview && !task) return <span className="text-slate-300">—</span>
  const unscheduled = item.interviews.filter((i) => !i.scheduled_at).length
  return (
    <div className="space-y-1 text-xs">
      {interview && (
        <div className="flex items-center gap-1.5" title={interview.stage}>
          <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
          <span className="font-medium text-slate-800">{interview.stage}</span>
          <span className="whitespace-nowrap text-slate-500">
            {fmtDate(new Date(interview.scheduled_at!), { weekday: 'short' })} {fmtTime(new Date(interview.scheduled_at!))} ·{' '}
            {relDay(new Date(interview.scheduled_at!))}
          </span>
        </div>
      )}
      {!interview && unscheduled > 0 && (
        <div className="flex items-center gap-1.5 text-slate-500">
          <span className="h-2 w-2 shrink-0 rounded-full border border-indigo-400" />
          {unscheduled} interview{unscheduled > 1 && 's'} to schedule
        </div>
      )}
      {task && <TaskLine title={task.title} due={task.due_on} />}
    </div>
  )
}

function TaskLine({ title, due }: { title: string; due: string | null }) {
  const overdue = due && parseDay(due) < today()
  return (
    <div className="flex items-center gap-1.5">
      <span className={`h-2 w-2 shrink-0 rotate-45 ${overdue ? 'bg-rose-500' : 'bg-amber-400'}`} />
      <span className="text-slate-700">{title}</span>
      {due && (
        <span className={`whitespace-nowrap ${overdue ? 'font-medium text-rose-600' : 'text-slate-500'}`}>
          {overdue ? 'overdue ' : 'due '}
          {relDay(parseDay(due))}
        </span>
      )}
    </div>
  )
}

function Updated({ item }: { item: OverviewItem }) {
  const days = daysBetween(lastUpdate(item), new Date())
  // An active application that hasn't moved in two weeks probably needs a follow-up.
  const stale = days >= 14 && isActive(item.application.status) && item.application.status !== 'Saved'
  return (
    <span
      className={stale ? 'font-medium text-amber-600' : 'text-slate-500'}
      title={`Last status change ${lastUpdate(item).toLocaleString()}`}
    >
      {days === 0 ? 'today' : `${days}d ago`}
    </span>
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
