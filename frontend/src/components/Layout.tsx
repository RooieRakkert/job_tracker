import { NavLink, Outlet } from 'react-router'

const NAV = [
  { to: '/', label: 'Tracker', icon: '▦' },
  { to: '/calendar', label: 'Calendar', icon: '◷' },
  { to: '/documents', label: 'Resume & letters', icon: '✎' },
  { to: '/study', label: 'Study', icon: '❖' },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen">
      <aside className="w-56 shrink-0 border-r border-slate-200 bg-white px-3 py-6">
        <div className="mb-8 px-3">
          <div className="text-lg font-semibold tracking-tight text-slate-900">Job Tracker</div>
          <div className="text-xs text-slate-500">Amsterdam · DS / MLE / AS</div>
        </div>
        <nav className="space-y-1">
          {NAV.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <span className="w-4 text-center opacity-70">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-10 py-8">
        <Outlet />
      </main>
    </div>
  )
}
