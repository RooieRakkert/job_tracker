// Tracker feature: types, colors and date helpers shared by the matrix, panel and calendar.
import { useCallback, useEffect, useState } from 'react'
import { api, type Application, type Job, type Status } from './api.ts'

export interface StatusEvent {
  id: number
  application_id: number
  status: Status
  changed_at: string
  note: string | null
}

export interface Interview {
  id: number
  application_id: number
  stage: string
  scheduled_at: string | null // ISO with timezone; send with toISOString()
  duration_minutes: number | null
  location: string | null
  interviewers: string | null
  prep_notes: string | null
  notes: string | null
  outcome: string | null
}

export interface Task {
  id: number
  application_id: number
  title: string
  due_on: string | null // YYYY-MM-DD
  done: boolean
}

export interface OverviewItem {
  application: Application
  job: Job
  history: StatusEvent[]
  interviews: Interview[]
  tasks: Task[]
}

export const CLOSED_STATUSES: Status[] = ['Rejected', 'Withdrawn', 'Ghosted']
export const isActive = (status: Status) => !CLOSED_STATUSES.includes(status)

export const OUTCOMES = ['Pending', 'Passed', 'Rejected', 'Cancelled'] as const

// Pill style (badges, selects).
export const STATUS_STYLE: Record<Status, string> = {
  Saved: 'bg-slate-100 text-slate-700',
  Applied: 'bg-sky-100 text-sky-800',
  'Recruiter screen': 'bg-violet-100 text-violet-800',
  Interviewing: 'bg-amber-100 text-amber-800',
  Offer: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-rose-100 text-rose-800',
  Withdrawn: 'bg-slate-200 text-slate-600',
  Ghosted: 'bg-zinc-200 text-zinc-600',
}

// Solid fill (timeline bars, dots).
export const STATUS_FILL: Record<Status, string> = {
  Saved: 'bg-slate-300',
  Applied: 'bg-sky-400',
  'Recruiter screen': 'bg-violet-400',
  Interviewing: 'bg-amber-400',
  Offer: 'bg-emerald-500',
  Rejected: 'bg-rose-400',
  Withdrawn: 'bg-slate-400',
  Ghosted: 'bg-zinc-300',
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100'

// --- Dates: due_on / applied_on are plain local dates, scheduled_at is an instant ------

const DAY = 86_400_000

export const parseDay = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const today = () => startOfDay(new Date())
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY)

export const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions = {}) =>
  d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...opts })
export const fmtTime = (d: Date) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

/** "today", "tomorrow", "in 5d", "3d ago". */
export function relDay(d: Date) {
  const n = daysBetween(today(), d)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n}d` : `${-n}d ago`
}

/** ISO instant -> value for <input type="datetime-local">, in local time. */
export const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export const fromLocalInput = (s: string) => (s ? new Date(s).toISOString() : null)

// --- Derived per application -----------------------------------------------------------

/** PATCH body for a status change; moving to Applied fills in today's date if missing. */
export const statusPatch = (application: Application, status: Status): Partial<Application> =>
  status === 'Applied' && !application.applied_on ? { status, applied_on: dayKey(new Date()) } : { status }

export const nextInterview = (item: OverviewItem) =>
  item.interviews
    .filter((i) => i.scheduled_at && new Date(i.scheduled_at) >= today())
    .sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!))[0]

export const nextTask = (item: OverviewItem) =>
  item.tasks
    .filter((t) => !t.done)
    .sort((a, b) => (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999'))[0]

export const lastUpdate = (item: OverviewItem) =>
  new Date(item.history.at(-1)?.changed_at ?? item.application.created_at)

// --- Events for the calendar and agenda ------------------------------------------------

export interface TrackerEvent {
  key: string
  kind: 'interview' | 'task'
  date: Date
  timed: boolean
  title: string
  done: boolean
  item: OverviewItem
}

export function trackerEvents(items: OverviewItem[]): TrackerEvent[] {
  const events: TrackerEvent[] = []
  for (const item of items) {
    for (const i of item.interviews) {
      if (!i.scheduled_at) continue
      const date = new Date(i.scheduled_at)
      events.push({
        key: `i${i.id}`,
        kind: 'interview',
        date,
        timed: true,
        title: i.stage,
        done: date < new Date(),
        item,
      })
    }
    for (const t of item.tasks) {
      if (!t.due_on) continue
      events.push({ key: `t${t.id}`, kind: 'task', date: parseDay(t.due_on), timed: false, title: t.title, done: t.done, item })
    }
  }
  return events.sort((a, b) => a.date.getTime() - b.date.getTime() || Number(a.timed) - Number(b.timed))
}

export function useOverview() {
  const [items, setItems] = useState<OverviewItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const load = useCallback(async () => {
    try {
      setItems(await api.get<OverviewItem[]>('/overview'))
      setError(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoaded(true)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])
  // The backend may still be starting when the page opens: keep retrying until it answers.
  useEffect(() => {
    if (!error) return
    const timer = setInterval(load, 2000)
    return () => clearInterval(timer)
  }, [error, load])
  return { items, error, loaded, load }
}
