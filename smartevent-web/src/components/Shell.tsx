import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Wallet, Package, BarChart3,
  Flag, Mail, Settings, LogOut, Search, Bell,
} from 'lucide-react'

/* The shell: a fixed sidebar, a top bar, and a content column.
   Taken from the SariTrack dashboard layout — a persistent left rail is
   what every institutional system the SDS office already uses looks like,
   and it is the single biggest reason this reads as administrative
   software rather than a consumer app. */

const NAV = [
  { to: '/',          label: 'Dashboard', icon: LayoutDashboard },
  { to: '/events',    label: 'Events',    icon: CalendarDays },
  { to: '/money',     label: 'Money',     icon: Wallet },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/reports',   label: 'Reports',   icon: BarChart3 },
  { to: '/flagged',   label: 'Flagged',   icon: Flag },
  { to: '/letters',   label: 'Letters',   icon: Mail },
]

function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-60 flex-col bg-navy-900 text-navy-100">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="grid h-8 w-8 place-items-center rounded-md bg-white/10 text-sm font-bold">
          SE
        </div>
        <span className="text-[15px] font-semibold tracking-tight text-white">
          Smart<span className="text-accent-500">Event</span>
        </span>
      </div>

      <nav className="mt-2 flex-1 space-y-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-white/12 font-medium text-white'
                  : 'text-navy-100/70 hover:bg-white/6 hover:text-white',
              ].join(' ')
            }
          >
            <Icon size={17} strokeWidth={1.9} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-0.5 border-t border-white/10 px-3 py-3">
        <button className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-navy-100/70 hover:bg-white/6 hover:text-white">
          <Settings size={17} strokeWidth={1.9} /> Settings
        </button>
        <button className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-navy-100/70 hover:bg-white/6 hover:text-white">
          <LogOut size={17} strokeWidth={1.9} /> Log out
        </button>
      </div>
    </aside>
  )
}

function TopBar() {
  const { pathname } = useLocation()
  const current = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-line bg-surface px-7">
      <div className="min-w-0">
        <h1 className="truncate text-[15px] font-semibold tracking-tight">
          {current?.label ?? 'SmartEvent'}
        </h1>
        <p className="truncate text-xs text-muted">
          ACPES · CITE Department · 1st Semester, SY 2026–2027
        </p>
      </div>

      <div className="relative ml-auto hidden w-72 lg:block">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          placeholder="Search events, expenses, items…"
          className="h-9 w-full rounded-md border border-line bg-canvas pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-navy-500 focus:bg-surface"
        />
      </div>

      <button
        className="relative grid h-9 w-9 place-items-center rounded-md border border-line text-muted hover:bg-canvas"
        aria-label="Notifications"
      >
        <Bell size={17} strokeWidth={1.9} />
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent-500" />
      </button>

      <div className="flex items-center gap-2.5 border-l border-line pl-4">
        <div className="grid h-8 w-8 place-items-center rounded-full bg-navy-600 text-xs font-semibold text-white">
          SR
        </div>
        <div className="hidden text-left sm:block">
          <div className="text-[13px] font-medium leading-tight">Sean Reyes</div>
          <div className="text-xs leading-tight text-muted">Officer</div>
        </div>
      </div>
    </header>
  )
}

export default function Shell() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="pl-60">
        <TopBar />
        <main className="mx-auto max-w-[1400px] px-7 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
