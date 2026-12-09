import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api, type StudyNote } from '../api.ts'
import PageHeader from '../components/PageHeader.tsx'

export default function Study() {
  const [notes, setNotes] = useState<StudyNote[]>([])
  const [content, setContent] = useState('')
  const [params, setParams] = useSearchParams()
  const current = params.get('note') ?? notes[0]?.path

  useEffect(() => {
    api.get<StudyNote[]>('/study').then(setNotes).catch(() => setNotes([]))
  }, [])

  useEffect(() => {
    if (current) api.get<string>(`/study/${current}`).then(setContent)
  }, [current])

  return (
    <>
      <PageHeader title="Study" subtitle="Curated notes to get back up to speed before interviews" />
      <div className="flex gap-6">
        <nav className="w-60 shrink-0 space-y-1">
          {notes.map((n) => (
            <button
              key={n.path}
              onClick={() => setParams({ note: n.path })}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${
                n.path === current ? 'bg-white font-medium text-indigo-700 shadow-sm' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {n.title}
              <span className="block text-xs text-slate-400">{n.path}</span>
            </button>
          ))}
        </nav>
        <article className="min-w-0 flex-1 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-8 text-sm leading-relaxed shadow-sm">
          {content || 'No notes yet.'}
        </article>
      </div>
    </>
  )
}
