// Gantt-style timeline: one row per application, status spans plus interview / task markers.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { STATUSES, type Status } from '../../shared/api.ts'
import {
  addDays,
  daysBetween,
  fmtDate,
  fmtTime,
  isActive,
  parseDay,
  STATUS_FILL,
  today,
  type OverviewItem,
} from './tracker.ts'

const DAY = 86_400_000
const PX = 18 // pixels per day
const LABEL_W = 232

interface Span {
  status: Status
  start: number
  end: number
}

/** Status history as time spans. A backdated applied_on moves the Applied span's start. */
function spansOf({ application, history }: OverviewItem): Span[] {
  const times = history.map((e) => new Date(e.changed_at).getTime())
  const k = history.findIndex((e) => e.status === 'Applied')
  if (k >= 0 && application.applied_on) {
    times[k] = Math.min(times[k], parseDay(application.applied_on).getTime())
    for (let j = 0; j < k; j++) times[j] = Math.min(times[j], times[k])
  }
  const last = times.at(-1) ?? Date.now()
  const end = isActive(application.status) ? Math.max(Date.now(), last) : last + DAY
  return history
    .map((e, i) => ({ status: e.status, start: times[i], end: i < times.length - 1 ? times[i + 1] : end }))
    .filter((s) => s.end > s.start)
}

export default function GanttTimeline({ items }: { items: OverviewItem[] }) {
  const [showClosed, setShowClosed] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  const rows = items
    .filter((item) => showClosed || isActive(item.application.status))
    .map((item) => ({ item, spans: spansOf(item) }))
    .sort((a, b) => (a.spans[0]?.start ?? 0) - (b.spans[0]?.start ?? 0))

  // Range: at least 3 weeks back and 6 weeks ahead, widened to fit every span and marker.
  const t0 = today()
  let min = addDays(t0, -21).getTime()
  let max = addDays(t0, 42).getTime()
  for (const { item, spans } of rows) {
    const times = [
      ...spans.map((s) => s.start),
      ...item.interviews.filter((i) => i.scheduled_at).map((i) => new Date(i.scheduled_at!).getTime()),
      ...item.tasks.filter((t) => t.due_on).map((t) => parseDay(t.due_on!).getTime()),
    ]
    for (const t of times) {
      min = Math.min(min, t)
      max = Math.max(max, t + 7 * DAY)
    }
  }
  const minDay = new Date(min)
  const start = addDays(minDay, -((minDay.getDay() + 6) % 7) - 7) // a Monday, with a week of margin
  const days = daysBetween(start, new Date(max)) + 1
  const x = (t: number) => ((t - start.getTime()) / DAY) * PX
  const todayX = x(Date.now())

  const scrollToToday = () => scroller.current?.scrollTo({ left: todayX - 320, behavior: 'smooth' })
  // Start scrolled to today once rows are in; keep the user's scroll position after that.
  const scrolled = useRef(false)
  useEffect(() => {
    if (scrolled.current || !rows.length || !scroller.current) return
    scroller.current.scrollLeft = todayX - 320
    scrolled.current = true
  })

  const dates = Array.from({ length: days }, (_, i) => addDays(start, i))
  const trackStyle = {
    width: days * PX,
    // Weekend shading and a line at each Monday; `start` is a Monday.
    backgroundImage: `repeating-linear-gradient(to right, #e2e8f0 0 1px, transparent 1px ${5 * PX}px, #f8fafc ${5 * PX}px ${7 * PX}px)`,
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 px-5 py-3 text-xs text-slate-500">
        {STATUSES.filter((s) => showClosed || isActive(s)).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-4 rounded-sm ${STATUS_FILL[s]}`} /> {s}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-indigo-600 ring-2 ring-indigo-100" /> Interview
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rotate-45 bg-amber-500" /> Task
        </span>
        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-slate-600">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-indigo-600" />
          Show closed
        </label>
        <button onClick={scrollToToday} className="rounded-lg border border-slate-200 px-3 py-1 text-slate-600 hover:bg-slate-50">
          Today
        </button>
      </div>

      <div ref={scroller} className="overflow-x-auto">
        <div style={{ width: LABEL_W + days * PX }}>
          {/* Axis: months on top, day numbers of each Monday below. */}
          <div className="flex border-b border-slate-200 bg-slate-50">
            <div className="sticky left-0 z-20 shrink-0 border-r border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-slate-500" style={{ width: LABEL_W }}>
              Application
            </div>
            <div className="relative h-12" style={{ width: days * PX }}>
              {dates.map((d) =>
                d.getDate() === 1 || d.getTime() === start.getTime() ? (
                  <div key={`m${d.getTime()}`} className="absolute top-1.5 whitespace-nowrap pl-1 text-xs font-semibold text-slate-700" style={{ left: x(d.getTime()) }}>
                    {d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                  </div>
                ) : null,
              )}
              {dates.map((d) =>
                d.getDay() === 1 ? (
                  <div key={`w${d.getTime()}`} className="absolute bottom-1 border-l border-slate-300 pl-1 text-[10px] text-slate-400" style={{ left: x(d.getTime()) }}>
                    {d.getDate()}
                  </div>
                ) : null,
              )}
              <div className="absolute bottom-0 z-10 -translate-x-1/2 rounded-t bg-rose-500 px-1.5 text-[10px] font-medium text-white" style={{ left: todayX }}>
                Today
              </div>
            </div>
          </div>

          {rows.map(({ item, spans }) => (
            <div key={item.application.id} className="group flex border-b border-slate-100 last:border-b-0">
              <Link
                to={`/jobs/${item.job.id}`}
                className="sticky left-0 z-20 shrink-0 border-r border-slate-200 bg-white px-4 py-2 group-hover:bg-slate-50"
                style={{ width: LABEL_W }}
              >
                <div className="truncate text-sm font-medium text-slate-900">{item.job.company}</div>
                <div className="truncate text-xs text-slate-500">{item.job.title}</div>
              </Link>
              <div className="relative" style={trackStyle}>
                {spans.map((s) => (
                  <div
                    key={s.start}
                    title={`${s.status}: ${fmtDate(new Date(s.start))} – ${fmtDate(new Date(s.end))}`}
                    className={`absolute top-1/2 flex h-6 -translate-y-1/2 items-center overflow-hidden rounded-md px-1.5 text-[11px] font-medium text-slate-900/75 ${STATUS_FILL[s.status]}`}
                    style={{ left: x(s.start), width: Math.max(x(s.end) - x(s.start) - 2, 4) }}
                  >
                    <span className="truncate">{x(s.end) - x(s.start) > 64 ? s.status : ''}</span>
                  </div>
                ))}
                {item.tasks
                  .filter((t) => t.due_on)
                  .map((t) => {
                    const due = parseDay(t.due_on!)
                    const color = t.done ? 'bg-slate-400' : due < today() ? 'bg-rose-500' : 'bg-amber-500'
                    return (
                      <div
                        key={`t${t.id}`}
                        title={`Task: ${t.title}${t.done ? ' (done)' : ''}\nDue ${fmtDate(due, { weekday: 'short' })}`}
                        className={`absolute top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 ring-2 ring-white ${color}`}
                        style={{ left: x(due.getTime() + DAY / 2) }}
                      />
                    )
                  })}
                {item.interviews
                  .filter((i) => i.scheduled_at)
                  .map((i) => {
                    const when = new Date(i.scheduled_at!)
                    return (
                      <div
                        key={`i${i.id}`}
                        title={`${i.stage} interview\n${fmtDate(when, { weekday: 'short' })} ${fmtTime(when)}${i.outcome ? `\n${i.outcome}` : ''}`}
                        className={`absolute top-1/2 z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${
                          when < new Date() ? 'bg-indigo-300' : 'bg-indigo-600'
                        }`}
                        style={{ left: x(when.getTime()) }}
                      />
                    )
                  })}
                <div className="absolute inset-y-0 z-0 w-0.5 bg-rose-500/70" style={{ left: todayX }} />
              </div>
            </div>
          ))}
          {rows.length === 0 && (
            <div className="px-6 py-12 text-center text-sm text-slate-500">No {showClosed ? '' : 'active '}applications to show.</div>
          )}
        </div>
      </div>
    </div>
  )
}
