import 'highlight.js/styles/github.css'
import bash from 'highlight.js/lib/languages/bash'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import 'katex/dist/katex.min.css'
import { memo } from 'react'
import ReactMarkdown, { type Components, type Options } from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import rehypeKatex from 'rehype-katex'
import rehypeSlug from 'rehype-slug'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

const remarkPlugins = [remarkGfm, remarkMath]
const rehypePlugins: Options['rehypePlugins'] = [
  rehypeSlug,
  rehypeKatex,
  // Only a few languages keeps the bundle small; unknown languages render as plain code.
  [rehypeHighlight, { languages: { bash, python, sql }, plainText: ['text', 'txt'] }],
]

// GFM Markdown with $math$ / $$math$$ (KaTeX), highlighted code and heading ids for a TOC.
// `onNoteLink` receives relative links to other notes (e.g. `heaps.md`) so they open in-app.
function Markdown({ text, onNoteLink }: { text: string; onNoteLink?: (href: string) => void }) {
  const components: Components = {
    a: ({ href = '', children }) => {
      const isNote = onNoteLink && /^[^:]+\.md(#.*)?$/.test(href)
      const external = /^https?:/.test(href)
      return (
        <a
          href={href}
          target={external ? '_blank' : undefined}
          rel={external ? 'noreferrer' : undefined}
          onClick={(e) => {
            if (!isNote) return
            e.preventDefault()
            onNoteLink(href)
          }}
        >
          {children}
        </a>
      )
    },
    table: ({ children }) => (
      <div className="overflow-x-auto">
        <table>{children}</table>
      </div>
    ),
  }
  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {text}
    </ReactMarkdown>
  )
}

export default memo(Markdown)
