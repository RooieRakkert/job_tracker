// Owned by the ingestion feature: job fields (editable, incl. pay override) and listing backups.
export default function JobDetails({ jobId }: { jobId: number }) {
  return <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">Job {jobId}</section>
}
