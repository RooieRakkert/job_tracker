import { useParams } from 'react-router'
import ApplicationPanel from '../components/ApplicationPanel.tsx'
import JobDetails from '../components/JobDetails.tsx'
import JobDocuments from '../components/JobDocuments.tsx'

// One page per job. Each section is owned by a feature:
// JobDetails (ingestion), ApplicationPanel (tracker), JobDocuments (resume & cover letters).
export default function JobPage() {
  const jobId = Number(useParams().jobId)
  return (
    <div className="space-y-6">
      <JobDetails jobId={jobId} />
      <ApplicationPanel jobId={jobId} />
      <JobDocuments jobId={jobId} />
    </div>
  )
}
