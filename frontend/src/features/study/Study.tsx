import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api, type StudyNote } from '../../shared/api.ts'
import Markdown from '../../shared/Markdown.tsx'
import PageHeader from '../../shared/PageHeader.tsx'

interface Heading {
  id: string
  text: string
  level: number
}

const label = (area: string) => (area ? area.replace(/[-_/]/g, ' ') : 'General')

// Resolve a relative note link ("heaps.md", "../ml/x.md#a") against the open note's path.
function resolveNote(from: string, href: string) {
  const parts = from.split('/').slice(0, -1)
  for (const seg of href.split('#')[0].split('/')) {
    if (seg === '..') parts.pop()
    else if (seg !== '.') parts.push(seg)
  }
  return parts.join('/')
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

export default function Study() {
  const [notes, setNotes] = useState<StudyNote[]>([])
  const [hits, setHits] = useState<StudyNote[] | null>(null)
  const [query, setQuery] = useState('')
  const [content, setContent] = useState('')
  const [toc, setToc] = useState<Heading[]>([])
  const article = useRef<HTMLElement>(null)
  const anchor = useRef('') // heading to scroll to once a linked note has rendered
  const scrollToAnchor = () => {
    if (anchor.current) scrollToId(anchor.current)
    anchor.current = ''
  }
  const [params, setParams] = useSearchParams()
  const current = params.get('note') ?? notes[0]?.path

  useEffect(() => {
    api.get<StudyNote[]>('/study').then(setNotes).catch(() => setNotes([]))
  }, [])

  useEffect(() => {
    if (!current) return
    api
      .get<string>(`/study/${current}`)
      .then(setContent)
      .catch(() => setContent('Note not found.'))
    window.scrollTo(0, 0)
  }, [current])

  // Full-text search on the server, debounced. Titles are matched there too.
  useEffect(() => {
    const q = query.trim()
    if (!q) return
    const t = setTimeout(() => {
      api.get<StudyNote[]>(`/study?q=${encodeURIComponent(q)}`).then(setHits).catch(() => setHits([]))
    }, 150)
    return () => clearTimeout(t)
  }, [query])

  // Table of contents from the rendered headings (ids come from rehype-slug).
  useEffect(() => {
    const els = article.current?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? []
    setToc([...els].map((el) => ({ id: el.id, text: el.textContent ?? '', level: el.tagName === 'H2' ? 2 : 3 })))
    scrollToAnchor()
  }, [content])

  const results = query.trim() ? hits : null
  const groups = useMemo(() => {
    const map = new Map<string, StudyNote[]>()
    for (const n of results ?? notes) map.set(n.area, [...(map.get(n.area) ?? []), n])
    return [...map]
  }, [notes, results])

  const open = useCallback((path: string) => setParams({ note: path }), [setParams])
  const openLink = useCallback(
    (href: string) => {
      if (!current) return
      anchor.current = href.split('#')[1] ?? ''
      const path = resolveNote(current, href)
      if (path === current) scrollToAnchor()
      else open(path)
    },
    [current, open],
  )

  return (
    <>
      <PageHeader title="Study" subtitle="Curated notes to get back up to speed before interviews" />
      <div className="flex items-start gap-6">
        <nav className="sticky top-8 flex max-h-[calc(100vh-4rem)] w-64 shrink-0 flex-col">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes…"
            className="mb-4 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <div className="-mr-2 space-y-5 overflow-y-auto pr-2 pb-4 [scrollbar-width:thin]">
            {results?.length === 0 && <p className="px-3 text-sm text-slate-400">No matches.</p>}
            {groups.map(([area, items]) => (
              <section key={area}>
                <h2 className="mb-1 px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">{label(area)}</h2>
                {items.map((n) => (
                  <button
                    key={n.path}
                    onClick={() => open(n.path)}
                    title={n.summary || undefined}
                    className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm transition ${
                      n.path === current
                        ? 'bg-white font-medium text-indigo-700 shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {n.title}
                    {n.snippet && <span className="mt-0.5 line-clamp-2 text-xs font-normal text-slate-400">{n.snippet}</span>}
                  </button>
                ))}
              </section>
            ))}
          </div>
        </nav>

        <article
          ref={article}
          className="prose prose-slate min-w-0 max-w-none flex-1 rounded-xl border border-slate-200 bg-white p-8 shadow-sm prose-headings:scroll-mt-6 prose-headings:font-semibold prose-h1:text-2xl prose-h2:mt-10 prose-h2:border-b prose-h2:border-slate-100 prose-h2:pb-1 prose-h2:text-lg prose-h3:text-base prose-a:text-indigo-600 prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-slate-200 prose-pre:bg-slate-50 prose-pre:text-slate-800 prose-table:text-sm prose-th:bg-slate-50 prose-th:px-3 prose-td:px-3 [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-slate-100 [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-normal [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_pre]:[scrollbar-width:thin]"
        >
          {content ? <Markdown text={content} onNoteLink={openLink} /> : <p>No notes yet.</p>}
        </article>

        {toc.length > 1 && (
          <aside className="sticky top-8 hidden max-h-[calc(100vh-4rem)] w-52 shrink-0 overflow-y-auto xl:block">
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">On this page</h2>
            {toc.map((h) => (
              <a
                key={h.id}
                href={`#${h.id}`}
                onClick={(e) => {
                  e.preventDefault()
                  scrollToId(h.id)
                }}
                className={`block truncate py-1 text-sm text-slate-500 hover:text-indigo-700 ${h.level === 3 ? 'pl-3 text-xs' : ''}`}
              >
                {h.text}
              </a>
            ))}
          </aside>
        )}
      </div>
    </>
  )
}
