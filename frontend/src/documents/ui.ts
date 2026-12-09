import type { Job } from '../api.ts'

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100'
export const primaryButton = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50'
export const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50'
export const card = 'rounded-xl border border-slate-200 bg-white shadow-sm'

export const jobLabel = (job?: Job) => (job ? `${job.company} — ${job.title}` : 'Unknown job')
