// Listing ingestion and backups. Types mirror backend/src/job_tracker/schemas.py.
import type { Job } from '../../shared/api.ts'

export type SnapshotSource = 'url' | 'paste' | 'html_file'

export interface SnapshotInfo {
  id: number
  job_id: number
  source: SnapshotSource
  source_url: string | null
  fetched_at: string
  has_html: boolean
}

export interface Snapshot extends Omit<SnapshotInfo, 'has_html'> {
  html: string | null
  text: string
}

export const SOURCE_LABEL: Record<SnapshotSource, string> = {
  url: 'Fetched from URL',
  paste: 'Pasted text',
  html_file: 'Saved HTML page',
}

/** Save a listing as a job (or add a backup to the job with the same URL). Errors carry the
 * backend's explanation, e.g. "The site wants a login… Paste the listing text instead." */
export async function ingestListing(body: { url?: string; text?: string; html?: string }): Promise<Job> {
  const res = await fetch('/api/jobs/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : `Could not save the listing (HTTP ${res.status}).`)
  }
  return data as Job
}
