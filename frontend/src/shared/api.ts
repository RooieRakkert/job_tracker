// Types mirror backend/src/job_tracker/models.py.

export const STATUSES = [
  'Saved',
  'Applied',
  'Recruiter screen',
  'Interviewing',
  'Offer',
  'Rejected',
  'Withdrawn',
  'Ghosted',
] as const
export type Status = (typeof STATUSES)[number]

export const ROLE_TYPES = ['Data Science', 'ML Engineering', 'Applied Science'] as const
export type RoleType = (typeof ROLE_TYPES)[number]

export interface Job {
  id: number
  company: string
  title: string
  url: string | null
  source: string | null
  contact: string | null
  location: string
  region: string
  role_type: RoleType | null
  seniority: 'Senior' | 'Staff' | 'Other' | null
  yoe_min: number | null
  yoe_max: number | null
  tech_stack: string[]
  description: string | null
  pay_min: number | null
  pay_max: number | null
  pay_currency: string
  pay_source: string | null
  created_at: string
}

export interface Application {
  id: number
  job_id: number
  status: Status
  applied_on: string | null
  resume_version_id: number | null
  cover_letter_id: number | null
  notes: string | null
  created_at: string
}

export interface StudyNote {
  path: string
  title: string
  area: string // folder, e.g. "ml"; "" for files in the study root
  summary: string // from optional front matter
  snippet?: string // only in search results (GET /study?q=...)
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) throw new Error(`${init?.method ?? 'GET'} ${path} failed: ${res.status}`)
  if (res.status === 204) return undefined as T
  const type = res.headers.get('content-type') ?? ''
  return (type.includes('application/json') ? res.json() : res.text()) as Promise<T>
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (path: string) => request<void>(path, { method: 'DELETE' }),
}
