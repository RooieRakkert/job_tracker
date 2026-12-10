import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api, ROLE_TYPES, type Job } from '../../shared/api.ts'
import { inputClass } from '../../shared/ui.ts'
import { ingestListing } from './ingest.ts'

const MODES = { url: 'Link', paste: 'Paste text', file: 'HTML file', manual: 'No public listing' } as const
const SOURCES = ['Recruiter email', 'Hiring manager', 'Referral', 'LinkedIn message', 'Networking']
type Mode = keyof typeof MODES

/** Add a job from a listing URL, pasted text or a saved .html page, or by hand when there is
 *  no public listing (a recruiter email, a hiring manager reaching out), then open it. */
export default function AddJob() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('url')
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const link = url.trim() || undefined
      let job: Job
      if (mode === 'manual') {
        const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
        job = await api.post<Job>('/jobs', {
          company: form.company,
          title: form.title,
          url: null,
          source: form.source.trim() || null,
          contact: form.contact.trim() || null,
          description: form.description.trim() || null,
          role_type: form.role_type || null,
        })
      } else if (mode === 'paste') {
        job = await ingestListing({ url: link, text })
      } else if (mode === 'file') {
        job = await ingestListing({ url: link, html: await file!.text() })
      } else {
        job = await ingestListing({ url: link })
      }
      navigate(`/jobs/${job.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      if (mode === 'url') setMode('paste') // the usual fix: paste the text instead
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm w-fit">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-md px-3 py-1.5 ${mode === m ? 'bg-white font-medium text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {MODES[m]}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</div>}

      {mode !== 'manual' && (
        <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        required={mode === 'url'}
        autoFocus
        placeholder={mode === 'url' ? 'https://… listing URL' : 'Listing URL (optional, recommended)'}
        className={inputClass}
        />
      )}

      {mode === 'paste' && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          rows={8}
          placeholder="Paste the full listing text (select all on the job page, copy, paste)"
          className={inputClass}
        />
      )}

      {mode === 'file' && (
        <div className="text-sm text-slate-600">
          <input
            type="file"
            accept=".html,.htm,text/html"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
          />
          <p className="mt-2 text-xs text-slate-500">In your browser: Ctrl+S / Cmd+S on the job page, "Webpage, HTML only" or "Complete".</p>
        </div>
      )}

      {mode === 'manual' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input name="company" required autoFocus placeholder="Company" className={inputClass} />
          <input name="title" required placeholder="Job title" className={inputClass} />
          <select name="role_type" className={inputClass} defaultValue="">
            <option value="">Type…</option>
            {ROLE_TYPES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <input name="source" list="job-sources" placeholder="How it reached you (e.g. Recruiter email)" className={inputClass} />
          <datalist id="job-sources">
            {SOURCES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <input name="contact" placeholder="Contact: name, email or profile link" className={`${inputClass} md:col-span-2`} />
          <textarea
            name="description"
            rows={6}
            placeholder="What you know about the role: paste the message or your notes (Markdown)"
            className={`${inputClass} md:col-span-3`}
          />
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          disabled={busy}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {busy ? (mode === 'url' ? 'Fetching…' : 'Saving…') : 'Save job'}
        </button>
        {mode !== 'manual' && (
          <span className="text-xs text-slate-500">A full backup of the listing is kept. Ask Claude Code to "parse new jobs" to fill in the details.</span>
        )}
      </div>
    </form>
  )
}
