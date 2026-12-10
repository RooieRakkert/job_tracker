// A small "?" that explains a term on hover or keyboard focus.
export default function Hint({ children, label }: { children: string; label: string }) {
  return (
    <span className="group relative inline-flex align-middle normal-case tracking-normal">
      <button
        type="button"
        aria-label={`What is a ${label}?`}
        className="flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold leading-none text-slate-400 hover:border-indigo-400 hover:text-indigo-600 focus:border-indigo-400 focus:text-indigo-600 focus:outline-none"
      >
        ?
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-20 mt-1.5 hidden w-60 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-left text-xs font-normal leading-snug text-white shadow-lg group-focus-within:block group-hover:block"
      >
        {children}
      </span>
    </span>
  )
}
