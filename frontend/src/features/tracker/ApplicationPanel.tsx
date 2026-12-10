// Owned by the tracker feature: timeline (status steps and tasks), interviews and notes.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { inputClass } from '../../shared/ui.ts'
import Hint from '../../shared/Hint.tsx'
import { api, STATUSES, type Application, type Status } from '../../shared/api.ts'
import {
  fmtDate,
  fmtTime,
  fromLocalInput,
  OUTCOMES,
  parseDay,
  relDay,
  STATUS_FILL,
  STATUS_STYLE,
  statusPatch,
  toLocalInput,
  today,
  type Interview,
  type StatusEvent,
  type Task,
} from './tracker.ts'

const STAGES = ['Recruiter screen', 'Hiring manager', 'Coding', 'ML system design', 'ML breadth', 'Case study', 'Behavioral', 'Take-home', 'Onsite', 'Team match']

const OUTCOME_STYLE: Record<string, string> = {
  Passed: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-rose-100 text-rose-800',
  Cancelled: 'bg-slate-100 text-slate-500',
}

const byDate = (a: Interview, b: Interview) =>
  (a.scheduled_at ?? '9999').localeCompare(b.scheduled_at ?? '9999') || a.id - b.id

export default function ApplicationPanel({ jobId }: { jobId: number }) {
  const [application, setApplication] = useState<Application | null>(null)
  const [history, setHistory] = useState<StatusEvent[]>([])
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [tasks, setTasks] = useState<Task[]>([])

  const load = useCallback(async () => {
    const [app] = await api.get<Application[]>(`/applications?job_id=${jobId}`)
    if (!app) return
    const [h, i, t] = await Promise.all([
      api.get<StatusEvent[]>(`/applications/${app.id}/history`),
      api.get<Interview[]>(`/interviews?application_id=${app.id}`),
      api.get<Task[]>(`/tasks?application_id=${app.id}`),
    ])
    setApplication(app)
    setHistory(h)
    setInterviews(i.sort(byDate))
    setTasks(t)
  }, [jobId])

  useEffect(() => {
    load()
  }, [load])

  if (!application) return null

  const update = async (patch: Partial<Application>) => {
    setApplication(await api.patch<Application>(`/applications/${application.id}`, patch))
    if (patch.status) setHistory(await api.get<StatusEvent[]>(`/applications/${application.id}/history`))
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center gap-4 border-b border-slate-100 px-6 py-4">
        <h2 className="mr-auto text-lg font-semibold text-slate-900">Application</h2>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <label htmlFor="application-status">Status</label>
          <Hint label="status">{STATUS_HINT}</Hint>
          <select
            id="application-status"
            value={application.status}
            onChange={(e) => update(statusPatch(application, e.target.value as Status))}
            className={`cursor-pointer rounded-full border-0 px-3 py-1 text-sm font-medium ${STATUS_STYLE[application.status]}`}
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <span className="text-sm text-slate-500">
          Applied{' '}
          <span className="font-medium text-slate-700">
            {application.applied_on ? fmtDate(parseDay(application.applied_on), { year: 'numeric' }) : 'not yet'}
          </span>
        </span>
      </header>

      <div className="space-y-8 p-6">
        <ApplicationTimeline applicationId={application.id} history={history} tasks={tasks} reload={load} />
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Interviews applicationId={application.id} interviews={interviews} reload={load} />
          </div>
          <div>
            <SectionTitle>Notes</SectionTitle>
            <textarea
              key={application.id}
              defaultValue={application.notes ?? ''}
              onBlur={(e) => e.target.value !== (application.notes ?? '') && update({ notes: e.target.value || null })}
              rows={4}
              placeholder="Referral, recruiter name, salary expectations shared, … (saved when you click away)"
              className={inputClass}
            />
          </div>
        </div>
      </div>
    </section>
  )
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</h3>
      {action}
    </div>
  )
}

const smallButton = 'rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50'

// --- Interviews ------------------------------------------------------------------------

function Interviews({ applicationId, interviews, reload }: { applicationId: number; interviews: Interview[]; reload: () => void }) {
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const done = () => {
    setEditing(null)
    reload()
  }
  const remove = async (interview: Interview) => {
    if (!confirm(`Delete the ${interview.stage} interview?`)) return
    await api.delete(`/interviews/${interview.id}`)
    reload()
  }

  return (
    <div>
      <SectionTitle
        action={
          editing !== 'new' && (
            <button onClick={() => setEditing('new')} className={smallButton}>
              + Add interview
            </button>
          )
        }
      >
        Interviews
      </SectionTitle>
      <div className="space-y-3">
        {editing === 'new' && <InterviewForm applicationId={applicationId} onDone={done} onCancel={() => setEditing(null)} />}
        {interviews.map((interview) =>
          editing === interview.id ? (
            <InterviewForm key={interview.id} applicationId={applicationId} interview={interview} onDone={done} onCancel={() => setEditing(null)} />
          ) : (
            <InterviewCard key={interview.id} interview={interview} onEdit={() => setEditing(interview.id)} onDelete={() => remove(interview)} />
          ),
        )}
        {interviews.length === 0 && editing !== 'new' && (
          <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">
            No interviews yet. Add one as soon as it's on the horizon, even without a date.
          </p>
        )}
      </div>
    </div>
  )
}

function InterviewCard({ interview: i, onEdit, onDelete }: { interview: Interview; onEdit: () => void; onDelete: () => void }) {
  const when = i.scheduled_at ? new Date(i.scheduled_at) : null
  const past = when && when < new Date()
  const isLink = i.location?.startsWith('http')
  return (
    <div className={`group flex gap-4 rounded-xl border p-4 ${past ? 'border-slate-200 bg-slate-50/60' : 'border-indigo-100 bg-indigo-50/30'}`}>
      <div className={`w-16 shrink-0 rounded-lg py-2 text-center ${when ? (past ? 'bg-slate-200 text-slate-600' : 'bg-indigo-600 text-white') : 'border border-dashed border-slate-300 text-slate-400'}`}>
        {when ? (
          <>
            <div className="text-[10px] font-medium uppercase">{when.toLocaleDateString(undefined, { weekday: 'short' })}</div>
            <div className="text-xl font-semibold leading-tight">{when.getDate()}</div>
            <div className="text-[10px] uppercase">{when.toLocaleDateString(undefined, { month: 'short' })}</div>
          </>
        ) : (
          <div className="py-2 text-[10px] font-medium uppercase">To plan</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <div className="font-medium text-slate-900">{i.stage}</div>
          {i.outcome && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${OUTCOME_STYLE[i.outcome] ?? 'bg-amber-100 text-amber-800'}`}>{i.outcome}</span>
          )}
          <div className="ml-auto flex gap-1 opacity-0 transition group-hover:opacity-100">
            <button onClick={onEdit} className="rounded px-2 text-xs text-slate-500 hover:bg-white hover:text-indigo-600">
              Edit
            </button>
            <button onClick={onDelete} className="rounded px-2 text-xs text-slate-400 hover:bg-white hover:text-rose-600">
              Delete
            </button>
          </div>
        </div>
        <div className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-slate-500">
          {when && (
            <span>
              {fmtTime(when)}
              {i.duration_minutes ? ` · ${i.duration_minutes} min` : ''} · {relDay(when)}
            </span>
          )}
          {i.location &&
            (isLink ? (
              <a href={i.location} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                Join link
              </a>
            ) : (
              <span>{i.location}</span>
            ))}
          {i.interviewers && <span>with {i.interviewers}</span>}
          {!when && (
            <button onClick={onEdit} className="font-medium text-indigo-600 hover:underline">
              Set date & time
            </button>
          )}
        </div>
        {i.prep_notes && <NoteBlock label="Prep">{i.prep_notes}</NoteBlock>}
        {i.notes && <NoteBlock label="Notes">{i.notes}</NoteBlock>}
      </div>
    </div>
  )
}

function NoteBlock({ label, children }: { label: string; children: string }) {
  return (
    <details className="mt-2 text-sm" open={children.length < 240}>
      <summary className="cursor-pointer text-xs font-medium text-slate-500">{label}</summary>
      <div className="mt-1 whitespace-pre-wrap text-slate-700">{children}</div>
    </details>
  )
}

function InterviewForm({
  applicationId,
  interview,
  onDone,
  onCancel,
}: {
  applicationId: number
  interview?: Interview
  onDone: () => void
  onCancel: () => void
}) {
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const body = {
      application_id: applicationId,
      stage: f.stage,
      scheduled_at: fromLocalInput(f.scheduled_at),
      duration_minutes: f.duration_minutes ? Number(f.duration_minutes) : null,
      location: f.location || null,
      interviewers: f.interviewers || null,
      outcome: f.outcome || null,
      prep_notes: f.prep_notes || null,
      notes: f.notes || null,
    }
    if (interview) await api.patch(`/interviews/${interview.id}`, body)
    else await api.post('/interviews', body)
    onDone()
  }

  const label = 'space-y-1 text-xs font-medium text-slate-500'
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-indigo-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-4">
        <label className={`${label} sm:col-span-2`}>
          Stage
          <input name="stage" required list="interview-stages" defaultValue={interview?.stage} autoFocus className={inputClass} />
          <datalist id="interview-stages">
            {STAGES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className={label}>
          Date & time
          <input name="scheduled_at" type="datetime-local" defaultValue={toLocalInput(interview?.scheduled_at ?? null)} className={inputClass} />
        </label>
        <label className={label}>
          Minutes
          <input name="duration_minutes" type="number" min={0} step={15} defaultValue={interview?.duration_minutes ?? ''} className={inputClass} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Location or video link
          <input name="location" defaultValue={interview?.location ?? ''} className={inputClass} />
        </label>
        <label className={label}>
          Interviewers
          <input name="interviewers" defaultValue={interview?.interviewers ?? ''} className={inputClass} />
        </label>
        <label className={label}>
          Outcome
          <select name="outcome" defaultValue={interview?.outcome ?? ''} className={inputClass}>
            <option value="">—</option>
            {OUTCOMES.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Prep notes
          <textarea name="prep_notes" rows={4} defaultValue={interview?.prep_notes ?? ''} placeholder="Topics to review, questions to ask…" className={inputClass} />
        </label>
        <label className={label}>
          Notes after
          <textarea name="notes" rows={4} defaultValue={interview?.notes ?? ''} placeholder="What they asked, how it went…" className={inputClass} />
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
          Cancel
        </button>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
          {interview ? 'Save' : 'Add interview'}
        </button>
      </div>
    </form>
  )
}

// --- Application timeline: status steps and tasks over time ------------------------------------------

// Dates are edited as plain days; stored at midday local time so they never shift a day.
const toDay = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const fromDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toISOString()
}

const STATUS_HINT =
  'A change in where the application stands (Applied, Interviewing, Rejected…). It is a step in this timeline and is not shown in the calendar. Calls and meetings go under Interviews.'
const TASK_HINT =
  'Something you still have to do, with an optional due date (send a thank-you, finish the take-home). Tasks with a date show up in the calendar, next to interviews.'

type Entry = { key: string; time: number } & ({ event: StatusEvent } | { task: Task })

function ApplicationTimeline({
  applicationId,
  history,
  tasks,
  reload,
}: {
  applicationId: number
  history: StatusEvent[]
  tasks: Task[]
  reload: () => void
}) {
  // Newest first. Open to-dos without a date have no place in time, so they lead the list.
  const entries: Entry[] = [
    ...history.map((event) => ({ key: `s${event.id}`, time: new Date(event.changed_at).getTime(), event })),
    ...tasks.map((task) => ({
      key: `t${task.id}`,
      time: task.due_on ? parseDay(task.due_on).getTime() + 12 * 3600_000 : Infinity,
      task,
    })),
  ].sort((a, b) => b.time - a.time)

  const field = 'rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-700'
  return (
    <div>
      <SectionTitle>Timeline</SectionTitle>
      <ol className="relative ml-1 space-y-2.5 border-l border-slate-200 pl-5">
        {entries.map((entry) =>
          'event' in entry ? (
            <StatusRow key={entry.key} event={entry.event} removable={history.length > 1} field={field} reload={reload} />
          ) : (
            <TaskRow key={entry.key} task={entry.task} reload={reload} />
          ),
        )}
      </ol>
      <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
        <AddStep applicationId={applicationId} field={field} reload={reload} />
        <AddTask applicationId={applicationId} field={field} reload={reload} />
      </div>
    </div>
  )
}

function StatusRow({ event: e, removable, field, reload }: { event: StatusEvent; removable: boolean; field: string; reload: () => void }) {
  const change = async (changes: Partial<StatusEvent>) => {
    await api.patch(`/status-events/${e.id}`, changes)
    reload()
  }
  const remove = async () => {
    await api.delete(`/status-events/${e.id}`)
    reload()
  }
  return (
    <li className="group relative flex flex-wrap items-center gap-2">
      <span className={`absolute -left-[26px] top-2.5 h-3 w-3 rounded-full ring-2 ring-white ${STATUS_FILL[e.status]}`} />
      <select aria-label="Pipeline step" value={e.status} onChange={(ev) => change({ status: ev.target.value as Status })} className={field}>
        {STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <input
        type="date"
        aria-label="Date of step"
        value={toDay(e.changed_at)}
        onChange={(ev) => ev.target.value && change({ changed_at: fromDay(ev.target.value) })}
        className={field}
      />
      {removable && (
        <button onClick={remove} className="text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100" title="Remove this step">
          ✕
        </button>
      )}
    </li>
  )
}

function TaskRow({ task: t, reload }: { task: Task; reload: () => void }) {
  const overdue = !t.done && t.due_on && parseDay(t.due_on) < today()
  const toggle = async () => {
    await api.patch(`/tasks/${t.id}`, { done: !t.done })
    reload()
  }
  const remove = async () => {
    await api.delete(`/tasks/${t.id}`)
    reload()
  }
  return (
    <li className="group relative flex items-center gap-2 py-0.5">
      <span className="absolute -left-[26px] top-2 h-3 w-3 rounded-sm bg-white ring-2 ring-slate-300" />
      <input type="checkbox" checked={t.done} onChange={toggle} aria-label={`Done: ${t.title}`} className="h-4 w-4 cursor-pointer accent-indigo-600" />
      <span className={`text-sm ${t.done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{t.title}</span>
      <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium uppercase text-slate-400">Task</span>
      {t.due_on && (
        <span title={fmtDate(parseDay(t.due_on), { weekday: 'short', year: 'numeric' })} className={`text-xs ${overdue ? 'font-medium text-rose-600' : 'text-slate-400'}`}>
          {relDay(parseDay(t.due_on))}
        </span>
      )}
      <button onClick={remove} className="text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100" title="Delete task">
        ✕
      </button>
    </li>
  )
}

function AddStep({ applicationId, field, reload }: { applicationId: number; field: string; reload: () => void }) {
  const [status, setStatus] = useState<Status>('Applied')
  const [day, setDay] = useState('')
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!day) return
    await api.post(`/applications/${applicationId}/history`, { status, changed_at: fromDay(day) })
    setDay('')
    reload()
  }
  return (
    <form onSubmit={add} className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Add status step <Hint label="status step">{STATUS_HINT}</Hint>
      </div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="New step" value={status} onChange={(e) => setStatus(e.target.value as Status)} className={field}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input type="date" aria-label="New step date" required value={day} onChange={(e) => setDay(e.target.value)} className={field} />
        <button className="rounded-lg bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-700">Add step</button>
      </div>
    </form>
  )
}

function AddTask({ applicationId, field, reload }: { applicationId: number; field: string; reload: () => void }) {
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>
    await api.post('/tasks', { application_id: applicationId, title: f.title, due_on: f.due_on || null })
    form.reset()
    reload()
  }
  return (
    <form onSubmit={add} className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Add task <Hint label="task">{TASK_HINT}</Hint>
      </div>
      <div className="flex flex-wrap gap-2">
        <input name="title" required placeholder="New task…" className={`${field} min-w-0 flex-1`} />
        <input name="due_on" type="date" title="Due date (optional)" className={field} />
        <button className="rounded-lg bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-700">Add task</button>
      </div>
    </form>
  )
}
