import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import PageHeader from '../../shared/PageHeader.tsx'
import GanttTimeline from './GanttTimeline.tsx'
import {
  addDays,
  dayKey,
  fmtDate,
  fmtTime,
  isActive,
  parseDay,
  relDay,
  today,
  trackerEvents,
  useOverview,
  type OverviewItem,
  type TrackerEvent,
} from './tracker.ts'

const VIEWS = ['agenda', 'month', 'timeline'] as const
type View = (typeof VIEWS)[number]

export default function Calendar() {
  const { items, error } = useOverview()
  const [params, setParams] = useSearchParams()
  const view: View = VIEWS.includes(params.get('view') as View) ? (params.get('view') as View) : 'agenda'
  const events = trackerEvents(items)

  return (
    <>
      <PageHeader title="Calendar" subtitle="Interviews and task deadlines across all applications">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm shadow-sm">
          {VIEWS.map((v) => (
            <button
              key={v}
              onClick={() => setParams({ view: v })}
              className={`rounded-md px-4 py-1.5 capitalize ${
                view === v ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </PageHeader>
      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Can't reach the backend. Is it running? ({error})
        </div>
      )}
      {view === 'agenda' && <Agenda items={items} events={events} />}
      {view === 'month' && <Month events={events} />}
      {view === 'timeline' && <GanttTimeline items={items} />}
    </>
  )
}

const jobLabel = (item: OverviewItem) => `${item.job.company} · ${item.job.title}`

// --- Agenda: what to do next, day by day -----------------------------------------------

function Agenda({ items, events }: { items: OverviewItem[]; events: TrackerEvent[] }) {
  const start = today()
  const overdue = events.filter((e) => e.kind === 'task' && !e.done && e.date < start)
  const upcoming = events.filter((e) => e.date >= start)
  const days = new Map<string, TrackerEvent[]>()
  for (const e of upcoming) days.set(dayKey(e.date), [...(days.get(dayKey(e.date)) ?? []), e])
  const toSchedule = items.flatMap((item) =>
    isActive(item.application.status) ? item.interviews.filter((i) => !i.scheduled_at).map((i) => ({ item, interview: i })) : [],
  )

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {overdue.length > 0 && (
          <DayCard title="Overdue" tone="rose">
            {overdue.map((e) => (
              <AgendaRow key={e.key} event={e} when={relDay(e.date)} />
            ))}
          </DayCard>
        )}
        {[...days].map(([key, dayEvents]) => {
          const d = parseDay(key)
          return (
            <DayCard
              key={key}
              title={d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
              badge={relDay(d)}
              tone={key === dayKey(start) ? 'indigo' : undefined}
            >
              {dayEvents.map((e) => (
                <AgendaRow key={e.key} event={e} when={e.timed ? fmtTime(e.date) : 'All day'} />
              ))}
            </DayCard>
          )
        })}
        {days.size === 0 && overdue.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
            Nothing planned. Add interviews and tasks on a job's page and they show up here.
          </div>
        )}
      </div>
      <aside>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">To schedule</h3>
          {toSchedule.length === 0 ? (
            <p className="text-sm text-slate-400">No interviews waiting for a date.</p>
          ) : (
            <ul className="space-y-2">
              {toSchedule.map(({ item, interview }) => (
                <li key={interview.id}>
                  <Link to={`/jobs/${item.job.id}`} className="group flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-indigo-400" />
                    <span className="font-medium text-slate-800 group-hover:text-indigo-600">{interview.stage}</span>
                    <span className="truncate text-slate-500">{item.job.company}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}

function DayCard({ title, badge, tone, children }: { title: string; badge?: string; tone?: 'indigo' | 'rose'; children: ReactNode }) {
  const toneClass = tone === 'rose' ? 'text-rose-700' : tone === 'indigo' ? 'text-indigo-700' : 'text-slate-800'
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-baseline gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
        <h3 className={`text-sm font-semibold ${toneClass}`}>{title}</h3>
        {badge && <span className="text-xs text-slate-400">{badge}</span>}
      </header>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </section>
  )
}

function AgendaRow({ event: e, when }: { event: TrackerEvent; when: string }) {
  return (
    <li>
      <Link to={`/jobs/${e.item.job.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">
        <span className="w-16 shrink-0 text-sm tabular-nums text-slate-500">{when}</span>
        <EventMark event={e} />
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-medium ${e.done && e.kind === 'task' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
            {e.kind === 'interview' ? `${e.title} interview` : e.title}
          </div>
          <div className="truncate text-xs text-slate-500">{jobLabel(e.item)}</div>
        </div>
      </Link>
    </li>
  )
}

function EventMark({ event: e }: { event: TrackerEvent }) {
  if (e.kind === 'interview') return <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />
  const overdue = !e.done && e.date < today()
  return <span className={`h-2.5 w-2.5 shrink-0 rotate-45 ${e.done ? 'bg-slate-300' : overdue ? 'bg-rose-500' : 'bg-amber-400'}`} />
}

// --- Month grid ------------------------------------------------------------------------

const MAX_PER_DAY = 4

function Month({ events }: { events: TrackerEvent[] }) {
  const navigate = useNavigate()
  const [month, setMonth] = useState(() => new Date(today().getFullYear(), today().getMonth(), 1))
  const first = addDays(month, -((month.getDay() + 6) % 7)) // Monday on or before the 1st
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const weeks = Math.ceil((((month.getDay() + 6) % 7) + last.getDate()) / 7)
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i))
  const byDay = new Map<string, TrackerEvent[]>()
  for (const e of events) byDay.set(dayKey(e.date), [...(byDay.get(dayKey(e.date)) ?? []), e])
  const todayKey = dayKey(today())
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3">
        <h2 className="mr-auto text-base font-semibold text-slate-900">
          {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </h2>
        <button onClick={() => setMonth(new Date(today().getFullYear(), today().getMonth(), 1))} className="rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-600 hover:bg-slate-50">
          Today
        </button>
        <button onClick={() => shift(-1)} className="rounded-lg px-2.5 py-1 text-slate-500 hover:bg-slate-100" title="Previous month">
          ‹
        </button>
        <button onClick={() => shift(1)} className="rounded-lg px-2.5 py-1 text-slate-500 hover:bg-slate-100" title="Next month">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
        {cells.slice(0, 7).map((d) => (
          <div key={d.getDay()} className="px-3 py-2">
            {d.toLocaleDateString(undefined, { weekday: 'short' })}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d) => {
          const key = dayKey(d)
          const dayEvents = byDay.get(key) ?? []
          const inMonth = d.getMonth() === month.getMonth()
          const weekend = d.getDay() === 0 || d.getDay() === 6
          return (
            <div
              key={key}
              className={`min-h-28 border-b border-r border-slate-100 p-1.5 [&:nth-child(7n)]:border-r-0 ${
                inMonth ? (weekend ? 'bg-slate-50/50' : '') : 'bg-slate-50 text-slate-400'
              }`}
            >
              <div className="mb-1 flex justify-end">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                    key === todayKey ? 'bg-indigo-600 font-semibold text-white' : inMonth ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {d.getDate()}
                </span>
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, MAX_PER_DAY).map((e) => (
                  <button
                    key={e.key}
                    onClick={() => navigate(`/jobs/${e.item.job.id}`)}
                    title={`${e.kind === 'interview' ? `${fmtTime(e.date)} ${e.title} interview` : `Task: ${e.title}`}\n${jobLabel(e.item)}`}
                    className={`flex w-full items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-left text-xs ${
                      e.kind === 'interview'
                        ? 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                        : e.done
                          ? 'text-slate-400 line-through hover:bg-slate-100'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <EventMark event={e} />
                    <span className="truncate">
                      {e.kind === 'interview' && <span className="font-medium">{fmtTime(e.date)} </span>}
                      {e.item.job.company} · {e.title}
                    </span>
                  </button>
                ))}
                {dayEvents.length > MAX_PER_DAY && (
                  <div
                    className="px-1.5 text-xs text-slate-400"
                    title={dayEvents.slice(MAX_PER_DAY).map((e) => `${e.item.job.company} · ${e.title}`).join('\n')}
                  >
                    +{dayEvents.length - MAX_PER_DAY} more
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex gap-5 px-5 py-3 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Interview
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rotate-45 bg-amber-400" /> Task due
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rotate-45 bg-rose-500" /> Overdue
        </span>
        <span className="ml-auto">{fmtDate(today(), { weekday: 'long', year: 'numeric' })}</span>
      </div>
    </div>
  )
}
