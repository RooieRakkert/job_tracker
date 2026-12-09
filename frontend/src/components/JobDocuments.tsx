// Owned by the resume & cover letter feature: documents tailored for this job.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, type Application, type Job } from '../api.ts'
import { findBase, type CoverLetter, type ResumeVersion } from '../documents/types.ts'
import { card, inputClass, secondaryButton } from '../documents/ui.ts'

export default function JobDocuments({ jobId }: { jobId: number }) {
  const navigate = useNavigate()
  const [job, setJob] = useState<Job>()
  const [application, setApplication] = useState<Application>()
  const [resumes, setResumes] = useState<ResumeVersion[]>([])
  const [letters, setLetters] = useState<CoverLetter[]>([])

  const load = useCallback(async () => {
    const [j, [a], r, l] = await Promise.all([
      api.get<Job>(`/jobs/${jobId}`),
      api.get<Application[]>(`/applications?job_id=${jobId}`),
      api.get<ResumeVersion[]>('/resumes'),
      api.get<CoverLetter[]>(`/cover-letters?job_id=${jobId}`),
    ])
    setJob(j)
    setApplication(a)
    setResumes(r)
    setLetters(l)
  }, [jobId])

  useEffect(() => {
    load().catch(() => setJob(undefined))
  }, [load])

  if (!job || !application) return null

  const link = (changes: Partial<Application>) => api.patch(`/applications/${application.id}`, changes).then(load)
  const base = findBase(resumes, job.role_type)
  const tailored = resumes.filter((r) => r.job_id === jobId)
  const bases = resumes.filter((r) => r.job_id === null)
  const chosen = resumes.find((r) => r.id === application.resume_version_id)
  const others = chosen && !tailored.includes(chosen) && !bases.includes(chosen) ? [chosen] : []

  const tailorFromBase = async () => {
    if (!base) return
    const created = await api.post<ResumeVersion>(`/resumes/${base.id}/duplicate`, {
      name: `${job.company} - ${job.title}`,
      job_id: jobId,
      role_type: job.role_type,
    })
    await link({ resume_version_id: created.id })
    navigate(`/documents?resume=${created.id}`)
  }

  const newLetter = async () => {
    const created = await api.post<CoverLetter>('/cover-letters', { job_id: jobId })
    await link({ cover_letter_id: created.id })
    navigate(`/documents?letter=${created.id}`)
  }

  return (
    <section className={`${card} p-6`}>
      <h2 className="text-lg font-semibold text-slate-900">Resume & cover letter</h2>
      <p className="mt-1 text-sm text-slate-500">
        Pick what you send with this application. Ask Claude Code to "tailor my resume for job {jobId}" or "write a cover letter for job {jobId}".
      </p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <DocumentPicker
          label="Resume version"
          value={application.resume_version_id}
          onChange={(id) => link({ resume_version_id: id })}
          groups={[
            ['Tailored for this job', tailored.map((r) => [r.id, r.name])],
            ['Base versions', bases.map((r) => [r.id, r.role_type ? `${r.name} (${r.role_type})` : r.name])],
            ['Other', others.map((r) => [r.id, r.name])],
          ]}
          href={(id) => `/documents?resume=${id}`}
        >
          {base && (
            <button onClick={tailorFromBase} className={secondaryButton}>
              + Tailor from base
            </button>
          )}
        </DocumentPicker>
        <DocumentPicker
          label="Cover letter"
          value={application.cover_letter_id}
          onChange={(id) => link({ cover_letter_id: id })}
          groups={[['Letters for this job', letters.map((l) => [l.id, `Letter of ${new Date(l.created_at).toLocaleDateString('en-GB')}`])]]}
          href={(id) => `/documents?letter=${id}`}
        >
          <button onClick={newLetter} className={secondaryButton}>
            + New cover letter
          </button>
        </DocumentPicker>
      </div>
    </section>
  )
}

function DocumentPicker(props: {
  label: string
  value: number | null
  onChange: (id: number | null) => void
  groups: [string, [number, string][]][]
  href: (id: number) => string
  children?: ReactNode
}) {
  const { value } = props
  return (
    <div>
      <label className="block text-xs font-medium text-slate-500">
        <span className="mb-1 block">{props.label}</span>
        <select className={inputClass} value={value ?? ''} onChange={(e) => props.onChange(e.target.value ? Number(e.target.value) : null)}>
          <option value="">— None —</option>
          {props.groups
            .filter(([, items]) => items.length)
            .map(([name, items]) => (
              <optgroup key={name} label={name}>
                {items.map(([id, text]) => (
                  <option key={id} value={id}>
                    {text}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {value && (
          <>
            <Link to={props.href(value)} className="font-medium text-indigo-600 hover:underline">
              Edit
            </Link>
            <Link to={`${props.href(value)}&print=1`} className="font-medium text-indigo-600 hover:underline">
              Export PDF
            </Link>
          </>
        )}
        <span className="ml-auto">{props.children}</span>
      </div>
    </div>
  )
}
