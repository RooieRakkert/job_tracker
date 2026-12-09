import type { ReactNode } from 'react'

// A tiny, safe Markdown renderer (headings, lists, paragraphs, **bold**, `code`, links).
// Builds React elements, never raw HTML, so listing text can't inject markup.

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
      return (
        <code key={i} className="rounded bg-slate-100 px-1 py-0.5 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      )
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/)
    if (link)
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
          {link[1]}
        </a>
      )
    return part
  })
}

const HEADING = ['text-lg', 'text-base', 'text-sm'] as const
const LIST_ITEM = /^\s*([-*+•]|\d+[.)])\s+(.*)$/

export default function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (!line.trim()) {
      i++
    } else if (heading) {
      const size = HEADING[Math.min(heading[1].length, 3) - 1]
      blocks.push(
        <h3 key={i} className={`${size} mt-5 font-semibold text-slate-900 first:mt-0`}>
          {inline(heading[2])}
        </h3>,
      )
      i++
    } else if (LIST_ITEM.test(line)) {
      const ordered = /^\s*\d/.test(line)
      const items: ReactNode[] = []
      while (i < lines.length && LIST_ITEM.test(lines[i])) {
        items.push(<li key={i}>{inline(lines[i].match(LIST_ITEM)![2])}</li>)
        i++
      }
      blocks.push(
        ordered ? (
          <ol key={i} className="list-decimal space-y-1 pl-5">
            {items}
          </ol>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {items}
          </ul>
        ),
      )
    } else {
      const para: string[] = []
      while (i < lines.length && lines[i].trim() && !LIST_ITEM.test(lines[i]) && !/^#{1,6}\s/.test(lines[i])) {
        para.push(lines[i].trim())
        i++
      }
      blocks.push(<p key={i}>{inline(para.join(' '))}</p>)
    }
  }
  return <div className="space-y-3 text-sm leading-relaxed text-slate-700">{blocks}</div>
}
