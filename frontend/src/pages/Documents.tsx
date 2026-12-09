import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { api, ROLE_TYPES, type Job, type RoleType } from '../api.ts'
import PageHeader from '../components/PageHeader.tsx'
import A4Preview from '../documents/A4Preview.tsx'
import CoverLetterTemplate from '../documents/CoverLetterTemplate.tsx'
import ResumeTemplate from '../documents/ResumeTemplate.tsx'
import { findBase, parseResume, printDocument, SAMPLE_RESUME, type CoverLetter, type Resume, type ResumeVersion } from '../documents/types.ts'
import { card, inputClass, jobLabel, primaryButton, secondaryButton } from '../documents/ui.ts'

// /documents?tab=letters&letter=3   /documents?resume=5   (&print=1 opens the print dialog)
export default function Documents() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'letters' || params.has('letter') ? 'letters' : 'resumes'
  const [resumes, setResumes] = useState<ResumeVersion[]>([])
  const [letters, setLetters] = useState<CoverLetter[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [r, l, j] = await Promise.all([
        api.get<ResumeVersion[]>('/resumes'),
        api.get<CoverLetter[]>('/cover-letters'),
        api.get<Job[]>('/jobs'),
      ])
      setResumes(r)
      setLetters(l)
      setJobs(j)
      setLoaded(true)
      setError(null)
    } catch (e) {
      setError(String(e))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const jobsById = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs])
  const select = (key: 'resume' | 'letter', id: number) => setParams(key === 'letter' ? { tab: 'letters', letter: String(id) } : { resume: String(id) })
  const autoPrint = params.get('print') === '1'
  const printed = () => {
    params.delete('print')
    setParams(params, { replace: true })
  }

  const resume = resumes.find((r) => r.id === Number(params.get('resume'))) ?? (tab === 'resumes' && !params.has('resume') ? findBase(resumes) : undefined)
  const letter = letters.find((l) => l.id === Number(params.get('letter'))) ?? (tab === 'letters' && !params.has('letter') ? letters[0] : undefined)

  const createBase = async () => {
    const created = await api.post<ResumeVersion>('/resumes', { name: 'Base', content: JSON.stringify(SAMPLE_RESUME, null, 2) })
    await load()
    select('resume', created.id)
  }
  const duplicate = async (from: ResumeVersion, name?: string) => {
    const created = await api.post<ResumeVersion>(`/resumes/${from.id}/duplicate`, name ? { name } : {})
    await load()
    select('resume', created.id)
  }
  const newLetter = async (jobId: number) => {
    const created = await api.post<CoverLetter>('/cover-letters', { job_id: jobId })
    await load()
    select('letter', created.id)
  }

  return (
    <>
      <PageHeader title="Resume & cover letters" subtitle="Tailored versions per job, exported as one-page A4 PDFs">
        <div className="flex rounded-lg bg-slate-100 p-1 text-sm font-medium">
          {(['resumes', 'letters'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setParams(t === 'letters' ? { tab: t } : {})}
              className={`rounded-md px-4 py-1.5 ${tab === t ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t === 'resumes' ? 'Resumes' : 'Cover letters'}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">Can't reach the backend. ({error})</div>}

      {loaded && tab === 'resumes' && (
        <div className="flex gap-6">
          <ResumeList
            resumes={resumes}
            jobsById={jobsById}
            current={resume}
            onSelect={(id) => select('resume', id)}
            onNew={findBase(resumes) && (() => duplicate(findBase(resumes)!, 'New version'))}
          />
          <div className="min-w-0 flex-1">
            {resume ? (
              <ResumeEditor
                key={resume.id}
                version={resume}
                jobs={jobs}
                autoPrint={autoPrint}
                onPrinted={printed}
                onSaved={load}
                onDuplicate={() => duplicate(resume)}
                onDeleted={async () => {
                  await load()
                  setParams({})
                }}
              />
            ) : resumes.length === 0 ? (
              <Empty text="No resume versions yet. Start with a base resume filled with placeholder content, then replace it with your own (or ask Claude Code).">
                <button onClick={createBase} className={primaryButton}>
                  Create base resume
                </button>
              </Empty>
            ) : (
              <Empty text="Pick a version on the left." />
            )}
          </div>
        </div>
      )}

      {loaded && tab === 'letters' && (
        <div className="flex gap-6">
          <LetterList letters={letters} jobsById={jobsById} current={letter} onSelect={(id) => select('letter', id)} jobs={jobs} onCreate={newLetter} />
          <div className="min-w-0 flex-1">
            {letter ? (
              <LetterEditor
                key={letter.id}
                letter={letter}
                jobs={jobs}
                sender={senderFor(letter, resumes, jobsById.get(letter.job_id))}
                autoPrint={autoPrint}
                onPrinted={printed}
                onSaved={load}
                onDeleted={async () => {
                  await load()
                  setParams({ tab: 'letters' })
                }}
              />
            ) : (
              <Empty text={jobs.length ? 'No cover letter selected. Create one for a job on the left, or ask Claude Code to write one.' : 'Add a job first; cover letters belong to a job.'} />
            )}
          </div>
        </div>
      )}
    </>
  )
}

/** Name and contact details for a letter: this job's resume version, else the base. */
function senderFor(letter: CoverLetter, resumes: ResumeVersion[], job?: Job): Resume {
  const version = resumes.findLast((r) => r.job_id === letter.job_id) ?? findBase(resumes, job?.role_type)
  try {
    return parseResume(version?.content ?? '')
  } catch {
    return parseResume('')
  }
}

function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className={`${card} flex flex-col items-center gap-4 px-6 py-16 text-center text-sm text-slate-500`}>
      <p className="max-w-md">{text}</p>
      {children}
    </div>
  )
}

function ListButton({ active, onClick, title, subtitle, badge }: { active: boolean; onClick: () => void; title: string; subtitle?: string; badge?: string }) {
  return (
    <button
      onClick={onClick}
      className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${active ? 'bg-white font-medium text-indigo-700 shadow-sm' : 'text-slate-600 hover:bg-white'}`}
    >
      {title}
      {badge && <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">{badge}</span>}
      {subtitle && <span className="block truncate text-xs font-normal text-slate-400">{subtitle}</span>}
    </button>
  )
}

function ResumeList(props: {
  resumes: ResumeVersion[]
  jobsById: Map<number, Job>
  current?: ResumeVersion
  onSelect: (id: number) => void
  onNew?: () => void
}) {
  const { resumes, jobsById, current, onSelect, onNew } = props
  // Grouped by role type; base versions (no job) first within each group.
  const groups = [...ROLE_TYPES, null].map((roleType) => ({
    roleType,
    items: resumes.filter((r) => r.role_type === roleType).sort((a, b) => Number(a.job_id !== null) - Number(b.job_id !== null) || b.created_at.localeCompare(a.created_at)),
  }))
  return (
    <nav className="w-60 shrink-0 space-y-4">
      {onNew && (
        <button onClick={onNew} className={`${secondaryButton} w-full`}>
          + New version from base
        </button>
      )}
      {groups
        .filter((g) => g.items.length)
        .map((g) => (
          <div key={g.roleType ?? 'none'}>
            <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{g.roleType ?? 'Any role'}</div>
            {g.items.map((r) => (
              <ListButton
                key={r.id}
                active={r.id === current?.id}
                onClick={() => onSelect(r.id)}
                title={r.name}
                badge={r.job_id === null ? 'base' : undefined}
                subtitle={r.job_id !== null ? jobLabel(jobsById.get(r.job_id)) : undefined}
              />
            ))}
          </div>
        ))}
    </nav>
  )
}

function LetterList(props: {
  letters: CoverLetter[]
  jobs: Job[]
  jobsById: Map<number, Job>
  current?: CoverLetter
  onSelect: (id: number) => void
  onCreate: (jobId: number) => void
}) {
  const { letters, jobs, jobsById, current, onSelect, onCreate } = props
  const jobIds = [...new Set(letters.map((l) => l.job_id))]
  return (
    <nav className="w-60 shrink-0 space-y-4">
      {jobs.length > 0 && (
        <select className={inputClass} value="" onChange={(e) => e.target.value && onCreate(Number(e.target.value))}>
          <option value="">+ New letter for…</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {jobLabel(j)}
            </option>
          ))}
        </select>
      )}
      {jobIds.map((jobId) => {
        const job = jobsById.get(jobId)
        return (
          <div key={jobId}>
            <div className="mb-1 truncate px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{job?.company ?? 'Unknown job'}</div>
            {letters
              .filter((l) => l.job_id === jobId)
              .map((l) => (
                <ListButton
                  key={l.id}
                  active={l.id === current?.id}
                  onClick={() => onSelect(l.id)}
                  title={job?.title ?? `Letter ${l.id}`}
                  subtitle={new Date(l.created_at).toLocaleDateString('en-GB')}
                />
              ))}
          </div>
        )
      })}
    </nav>
  )
}

/** Opened with ?print=1 (from a job page): open the print dialog once the preview is drawn. */
function useAutoPrint(autoPrint: boolean, exportPdf: () => void, onPrinted: () => void) {
  useEffect(() => {
    if (!autoPrint) return
    const timer = setTimeout(() => {
      onPrinted()
      exportPdf()
    }, 300)
    return () => clearTimeout(timer)
  }, [autoPrint]) // eslint-disable-line react-hooks/exhaustive-deps -- run once per ?print=1
}

function Toolbar({ dirty, saving, error, onSave, onExport, children }: { dirty: boolean; saving: boolean; error: string | null; onSave: () => void; onExport: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={onSave} disabled={!dirty || saving} className={primaryButton}>
        {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}
      </button>
      <button onClick={onExport} className={secondaryButton}>
        Export PDF
      </button>
      {children}
      {error && <span className="text-sm text-rose-600">{error}</span>}
    </div>
  )
}

function ResumeEditor(props: {
  version: ResumeVersion
  jobs: Job[]
  autoPrint: boolean
  onPrinted: () => void
  onSaved: () => void
  onDuplicate: () => void
  onDeleted: () => void
}) {
  const { version, jobs } = props
  const [meta, setMeta] = useState({ name: version.name, role_type: version.role_type, job_id: version.job_id, notes: version.notes ?? '' })
  const [text, setText] = useState(() => prettyJson(version.content))
  const [saved, setSaved] = useState({ meta, text })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // The preview keeps showing the last valid JSON while you type.
  const [parsed, setParsed] = useState(() => parseOrError(text, parseResume('')))
  const edit = (value: string) => {
    setText(value)
    setParsed(parseOrError(value, parsed.resume))
  }

  const dirty = text !== saved.text || JSON.stringify(meta) !== JSON.stringify(saved.meta)
  const job = jobs.find((j) => j.id === meta.job_id)
  const title = job ? `Resume - ${job.company} - ${job.title}` : `Resume - ${parsed.resume.name || meta.name}`
  const exportPdf = () => printDocument(title)
  useAutoPrint(props.autoPrint, exportPdf, props.onPrinted)

  const save = async () => {
    setSaving(true)
    try {
      await api.patch(`/resumes/${version.id}`, { ...meta, notes: meta.notes || null, content: text })
      setSaved({ meta, text })
      setSaveError(null)
      props.onSaved()
    } catch {
      setSaveError("Couldn't save: the JSON doesn't match the resume format (see CLAUDE.md).")
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!confirm(`Delete resume version "${version.name}"?`)) return
    await api.delete(`/resumes/${version.id}`)
    props.onDeleted()
  }

  return (
    <div className="grid gap-6 2xl:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <Toolbar dirty={dirty} saving={saving} error={saveError} onSave={save} onExport={exportPdf}>
          <button onClick={props.onDuplicate} className={secondaryButton}>
            Duplicate
          </button>
          <button onClick={remove} className="ml-auto text-sm text-slate-400 hover:text-rose-600">
            Delete
          </button>
        </Toolbar>
        <div className={`${card} grid grid-cols-2 gap-3 p-4`}>
          <Field label="Version name">
            <input className={inputClass} value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} />
          </Field>
          <Field label="Role type">
            <select className={inputClass} value={meta.role_type ?? ''} onChange={(e) => setMeta({ ...meta, role_type: (e.target.value || null) as RoleType | null })}>
              <option value="">Any role</option>
              {ROLE_TYPES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Tailored for job (none = base version)">
            <select className={inputClass} value={meta.job_id ?? ''} onChange={(e) => setMeta({ ...meta, job_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">— Base version —</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {jobLabel(j)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Notes">
            <input className={inputClass} value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} />
          </Field>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-slate-500">
            <span>Content (JSON, format in CLAUDE.md; **bold** works in bullets)</span>
            {parsed.error && <span className="text-rose-600">Invalid JSON: {parsed.error}</span>}
          </div>
          <textarea
            value={text}
            onChange={(e) => edit(e.target.value)}
            spellCheck={false}
            className={`${inputClass} h-[70vh] resize-y font-mono text-xs leading-relaxed ${parsed.error ? 'border-rose-400' : ''}`}
          />
        </div>
      </div>
      <A4Preview>
        <ResumeTemplate resume={parsed.resume} />
      </A4Preview>
    </div>
  )
}

function LetterEditor(props: {
  letter: CoverLetter
  jobs: Job[]
  sender: Resume
  autoPrint: boolean
  onPrinted: () => void
  onSaved: () => void
  onDeleted: () => void
}) {
  const { letter, jobs } = props
  const [jobId, setJobId] = useState(letter.job_id)
  const [text, setText] = useState(letter.content)
  const [saved, setSaved] = useState({ jobId, text })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const job = jobs.find((j) => j.id === jobId)
  const exportPdf = () => printDocument(job ? `Cover letter - ${job.company} - ${job.title}` : 'Cover letter')
  useAutoPrint(props.autoPrint, exportPdf, props.onPrinted)

  const save = async () => {
    setSaving(true)
    try {
      await api.patch(`/cover-letters/${letter.id}`, { job_id: jobId, content: text })
      setSaved({ jobId, text })
      setSaveError(null)
      props.onSaved()
    } catch (e) {
      setSaveError(String(e))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!confirm('Delete this cover letter?')) return
    await api.delete(`/cover-letters/${letter.id}`)
    props.onDeleted()
  }

  return (
    <div className="grid gap-6 2xl:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <Toolbar dirty={text !== saved.text || jobId !== saved.jobId} saving={saving} error={saveError} onSave={save} onExport={exportPdf}>
          <button onClick={remove} className="ml-auto text-sm text-slate-400 hover:text-rose-600">
            Delete
          </button>
        </Toolbar>
        <div className={`${card} p-4`}>
          <Field label="Job">
            <select className={inputClass} value={jobId} onChange={(e) => setJobId(Number(e.target.value))}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {jobLabel(j)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div>
          <div className="mb-1 text-xs text-slate-500">Letter (Markdown: blank line between paragraphs, "- " lists, **bold**, *italic*)</div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Dear hiring team,\n\n…\n\nKind regards,\nYour Name'}
            className={`${inputClass} h-[70vh] resize-y leading-relaxed`}
          />
        </div>
      </div>
      <A4Preview>
        <CoverLetterTemplate sender={props.sender} job={job} content={text} date={letter.created_at} />
      </A4Preview>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium text-slate-500">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  )
}

function parseOrError(text: string, fallback: Resume): { resume: Resume; error: string | null } {
  try {
    return { resume: parseResume(text), error: null }
  } catch (e) {
    return { resume: fallback, error: (e as Error).message }
  }
}

function prettyJson(content: string) {
  try {
    return content.trim() ? JSON.stringify(JSON.parse(content), null, 2) : ''
  } catch {
    return content
  }
}
