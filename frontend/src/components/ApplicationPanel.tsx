// Owned by the tracker feature: status, history, interviews and tasks for this job's application.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, STATUSES, type Application, type Status } from '../api.ts'
import {
  fmtDate,
  fmtTime,
  fromLocalInput,
  inputClass,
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
} from '../tracker.ts'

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
        <label className="flex items-center gap-2 text-sm text-slate-500">
          Status
          <select
            value={application.status}
            onChange={(e) => update(statusPatch(application, e.target.value as Status))}
            className={`cursor-pointer rounded-full border-0 px-3 py-1 text-sm font-medium ${STATUS_STYLE[application.status]}`}
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <span className="text-sm text-slate-500">
          Applied{' '}
          <span className="font-medium text-slate-700">
            {application.applied_on ? fmtDate(parseDay(application.applied_on), { year: 'numeric' }) : 'not yet'}
          </span>
        </span>
      </header>

      <div className="grid gap-8 p-6 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <Interviews applicationId={application.id} interviews={interviews} reload={load} />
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
        <div className="space-y-8">
          <Tasks applicationId={application.id} tasks={tasks} reload={load} />
          <History applicationId={application.id} history={history} reload={load} />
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

// --- Tasks -----------------------------------------------------------------------------

function Tasks({ applicationId, tasks, reload }: { applicationId: number; tasks: Task[]; reload: () => void }) {
  const sorted = [...tasks].sort(
    (a, b) => Number(a.done) - Number(b.done) || (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999') || a.id - b.id,
  )

  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>
    await api.post('/tasks', { application_id: applicationId, title: f.title, due_on: f.due_on || null })
    form.reset()
    reload()
  }
  const toggle = async (task: Task) => {
    await api.patch(`/tasks/${task.id}`, { done: !task.done })
    reload()
  }
  const remove = async (task: Task) => {
    await api.delete(`/tasks/${task.id}`)
    reload()
  }

  return (
    <div>
      <SectionTitle>Tasks</SectionTitle>
      <ul className="space-y-1">
        {sorted.map((t) => {
          const overdue = !t.done && t.due_on && parseDay(t.due_on) < today()
          return (
            <li key={t.id} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
              <input type="checkbox" checked={t.done} onChange={() => toggle(t)} className="h-4 w-4 cursor-pointer accent-indigo-600" />
              <span className={`flex-1 text-sm ${t.done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{t.title}</span>
              {t.due_on && (
                <span
                  title={fmtDate(parseDay(t.due_on), { weekday: 'short', year: 'numeric' })}
                  className={`text-xs ${overdue ? 'font-medium text-rose-600' : 'text-slate-400'}`}
                >
                  {relDay(parseDay(t.due_on))}
                </span>
              )}
              <button onClick={() => remove(t)} className="text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100" title="Delete">
                ✕
              </button>
            </li>
          )
        })}
      </ul>
      <form onSubmit={add} className="mt-2 flex flex-wrap gap-2">
        <input name="title" required placeholder="New task…" className={`${inputClass} py-1.5`} />
        <input name="due_on" type="date" title="Due date" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-slate-600" />
        <button className="rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700">Add task</button>
      </form>
    </div>
  )
}

// --- History ---------------------------------------------------------------------------

// Dates are edited as plain days; stored at midday local time so they never shift a day.
const toDay = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const fromDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toISOString()
}

function History({ applicationId, history, reload }: { applicationId: number; history: StatusEvent[]; reload: () => void }) {
  const [newStatus, setNewStatus] = useState<Status>('Applied')
  const [newDay, setNewDay] = useState('')

  const change = async (event: StatusEvent, changes: Partial<StatusEvent>) => {
    await api.patch(`/status-events/${event.id}`, changes)
    reload()
  }
  const remove = async (event: StatusEvent) => {
    await api.delete(`/status-events/${event.id}`)
    reload()
  }
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!newDay) return
    await api.post(`/applications/${applicationId}/history`, { status: newStatus, changed_at: fromDay(newDay) })
    setNewDay('')
    reload()
  }

  const field = 'rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-700'
  return (
    <div>
      <SectionTitle>Status history</SectionTitle>
      <p className="mb-3 text-xs text-slate-400">
        When the status changed. A call or meeting date goes under Interviews, so it shows up in the calendar.
      </p>
      <ol className="relative ml-1 space-y-3 border-l border-slate-200 pl-5">
        {[...history].reverse().map((e) => (
          <li key={e.id} className="group relative flex flex-wrap items-center gap-2">
            <span className={`absolute -left-[26px] top-2.5 h-3 w-3 rounded-full ring-2 ring-white ${STATUS_FILL[e.status]}`} />
            <select
              aria-label="Pipeline step"
              value={e.status}
              onChange={(ev) => change(e, { status: ev.target.value as Status })}
              className={field}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Date of step"
              value={toDay(e.changed_at)}
              onChange={(ev) => ev.target.value && change(e, { changed_at: fromDay(ev.target.value) })}
              className={field}
            />
            {history.length > 1 && (
              <button onClick={() => remove(e)} className="text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100" title="Remove this step">
                ✕
              </button>
            )}
          </li>
        ))}
      </ol>
      <form onSubmit={add} className="mt-3 flex flex-wrap gap-2">
        <select aria-label="New step" value={newStatus} onChange={(e) => setNewStatus(e.target.value as Status)} className={field}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input type="date" aria-label="New step date" required value={newDay} onChange={(e) => setNewDay(e.target.value)} className={field} />
        <button className="rounded-lg bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-700">Add step</button>
      </form>
    </div>
  )
}
