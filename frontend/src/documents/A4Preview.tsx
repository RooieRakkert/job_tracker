// Scaled on-screen preview of an A4 document, plus an unscaled copy in <body> that is the
// only thing printed (see documents.css). Warns when the content spills past one page.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './documents.css'

const A4_WIDTH = 793.7 // 210mm in CSS px
const A4_HEIGHT = 1122.5 // 297mm

export default function A4Preview({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.7)
  const [height, setHeight] = useState(A4_HEIGHT)

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      if (box.current) setScale(Math.min(1, box.current.clientWidth / A4_WIDTH))
      if (page.current) setHeight(page.current.offsetHeight)
    })
    if (box.current) observer.observe(box.current)
    if (page.current) observer.observe(page.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className="w-full self-start 2xl:sticky 2xl:top-6">
      {height > A4_HEIGHT + 1 && (
        <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Longer than one A4 page: the PDF cuts off below the dashed line. Shorten the content.
        </div>
      )}
      <div className="relative overflow-hidden shadow-lg ring-1 ring-slate-200" style={{ width: A4_WIDTH * scale, height: height * scale }}>
        <div ref={page} style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: A4_WIDTH }}>
          {children}
        </div>
        {height > A4_HEIGHT + 1 && (
          <div className="absolute inset-x-0 border-t-2 border-dashed border-rose-400" style={{ top: A4_HEIGHT * scale }} />
        )}
      </div>
      {createPortal(<div className="print-root">{children}</div>, document.body)}
    </div>
  )
}
