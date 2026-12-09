import { Link, useParams, useSearchParams } from 'react-router'
import ApplicationPanel from '../components/ApplicationPanel.tsx'
import JobDetails from '../components/JobDetails.tsx'
import JobDocuments from '../components/JobDocuments.tsx'

const TABS = [
  { id: 'details', label: 'Details' },
  { id: 'application', label: 'Application' },
] as const

// One page per job, in two tabs (kept in the URL: /jobs/1?tab=application):
// Details (ingestion: job fields and listing backups) and
// Application (tracker: status history, interviews, tasks; plus resume & cover letter).
export default function JobPage() {
  const jobId = Number(useParams().jobId)
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'application' ? 'application' : 'details'

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-block text-sm text-slate-500 hover:text-indigo-600">
        ← All applications
      </Link>
      <div role="tablist" className="flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'details' ? {} : { tab: t.id }, { replace: true })}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition ${
              tab === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'details' ? (
        <JobDetails jobId={jobId} />
      ) : (
        <>
          <ApplicationPanel jobId={jobId} />
          <JobDocuments jobId={jobId} />
        </>
      )}
    </div>
  )
}
