// Resume versions and cover letters. `ResumeVersion.content` is a JSON string in the
// `Resume` format below, validated by backend/src/job_tracker/resume.py (keep in sync).
import type { RoleType } from '../../shared/api.ts'

export interface Resume {
  name: string // first word is set in bold, like the original layout
  headline: string
  photo?: string | null // image URL or data: URI
  contact: { phone?: string | null; email?: string | null; location?: string | null; linkedin?: string | null; website?: string | null }
  summary: string[] // paragraphs
  experience: {
    role: string
    company: string
    start: string
    end?: string // default "current"
    location?: string | null
    description?: string | null // one line under the title
    bullets: string[] // inline **bold** / *italic* allowed
  }[]
  education: { degree: string; school: string; start: string; end: string; details?: string[] }[]
  skills: string[]
  technical_skills: { name: string; items: string[] }[]
  projects?: { title: string; description?: string | null; date?: string | null; url?: string | null }[]
  languages: { name: string; level?: string | null }[]
}

export interface ResumeVersion {
  id: number
  name: string
  role_type: RoleType | null
  job_id: number | null
  content: string
  notes: string | null
  created_at: string
}

export interface CoverLetter {
  id: number
  job_id: number
  content: string // Markdown
  created_at: string
}

export function parseResume(content: string): Resume {
  const data = content.trim() ? JSON.parse(content) : {}
  return {
    name: '',
    headline: '',
    contact: {},
    summary: [],
    experience: [],
    education: [],
    skills: [],
    technical_skills: [],
    languages: [],
    ...data,
  }
}

/** A base version has no job. Prefer one for the role type, then one named "Base". */
export function findBase(versions: ResumeVersion[], roleType?: RoleType | null): ResumeVersion | undefined {
  const bases = versions.filter((v) => v.job_id === null)
  return (
    bases.find((v) => roleType && v.role_type === roleType) ??
    bases.find((v) => v.name.toLowerCase() === 'base') ??
    bases[0]
  )
}

/** Print only the document (see documents.css) with a sensible PDF filename. */
export function printDocument(title: string) {
  const previous = document.title
  document.title = title
  window.addEventListener('afterprint', () => (document.title = previous), { once: true })
  window.print()
}

// Obviously fake placeholder used to start a base resume; replace it with your own.
export const SAMPLE_RESUME: Resume = {
  name: 'Jane Placeholder',
  headline: 'Senior Applied Scientist | Machine Learning, Forecasting & Optimization',
  contact: {
    phone: '+00 0 00 00 00 00',
    email: 'jane@example.com',
    location: 'Exampletown, Netherlands',
    linkedin: 'linkedin.com/in/example',
  },
  summary: [
    'Placeholder summary: applied scientist with N years of experience building forecasting and optimization systems.',
    'Replace this text with your own summary, or ask Claude Code to tailor it for a job.',
  ],
  experience: [
    {
      role: 'Senior Applied Scientist',
      company: 'Acme Corp',
      start: '2023',
      end: 'current',
      description: 'Example Team',
      bullets: [
        'Built an example forecasting service, improving a made-up metric by **25%**.',
        'Designed a placeholder optimization model for capacity planning.',
      ],
    },
    {
      role: 'Data Scientist',
      company: 'Example B.V.',
      start: '2018',
      end: '2023',
      description: 'Fictional marketplace',
      bullets: ['Shipped an anomaly detection system (fake).', 'Mentored imaginary engineers.'],
    },
  ],
  education: [
    { degree: 'MSc Example Studies', school: 'University of Nowhere', start: '2016', end: '2018', details: ['Thesis: A placeholder title'] },
  ],
  skills: ['Machine Learning', 'Forecasting', 'Software Engineering'],
  technical_skills: [
    { name: 'Programming', items: ['Python', 'SQL', 'PySpark'] },
    { name: 'Machine Learning', items: ['scikit-learn', 'PyTorch'] },
  ],
  projects: [],
  languages: [
    { name: 'English', level: 'fluent' },
    { name: 'Dutch', level: 'native' },
  ],
}
