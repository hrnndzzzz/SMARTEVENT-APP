import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Wallet, Package, BarChart3,
  Flag, Mail, Settings, LogOut,
} from 'lucide-react'
import { useAuth, type Role } from '../auth/AuthContext'
import { hasOperationalAccess } from '../auth/roles'

/* The shell: a fixed sidebar, a top bar, and a content column.
   Taken from the SariTrack dashboard layout — a persistent left rail is
   what every institutional system the SDS office already uses looks like,
   and it is the single biggest reason this reads as administrative
   software rather than a consumer app. */

/* `operational` marks the sections the backend closes to letter-only roles.
   Showing SDS staff a Money tab that answers 403 is worse than not showing
   it: the app would be promising something it cannot do. */
const NAV = [
  { to: '/',          label: 'Dashboard', icon: LayoutDashboard, operational: false },
  { to: '/events',    label: 'Events',    icon: CalendarDays,    operational: true },
  { to: '/money',     label: 'Money',     icon: Wallet,          operational: true },
  { to: '/inventory', label: 'Inventory', icon: Package,         operational: true },
  { to: '/reports',   label: 'Reports',   icon: BarChart3,       operational: true },
  { to: '/flagged',   label: 'Flagged',   icon: Flag,            operational: true },
  { to: '/letters',   label: 'Letters',   icon: Mail,            operational: false },
]

const navFor = (role: Role | undefined) =>
  NAV.filter((n) => !n.operational || (role ? hasOperationalAccess(role) : true))

/** What the person is called in their own institution, not the raw enum. */
const ROLE_LABEL: Record<Role, string> = {
  officer: 'Officer',
  adviser: 'Adviser',
  admin: 'Dean',
  sds_staff: 'SDS Staff',
  super_admin: 'Super Admin',
}

/** First letter of the first two words — "Demo Officer" gives DO. */
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'

function Sidebar() {
  const { user, signOut } = useAuth()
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
        {navFor(user?.role).map(({ to, label, icon: Icon }) => (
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
        <button
          onClick={() => { void signOut() }}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-navy-100/70 hover:bg-white/6 hover:text-white"
        >
          <LogOut size={17} strokeWidth={1.9} /> Log out
        </button>
      </div>
    </aside>
  )
}

function TopBar() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const current = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))
  // Only the parts that exist: an officer with no organization should not
  // be given an interpunct with nothing after it.
  const where = [user?.organization_name, user?.department_name].filter(Boolean).join(' · ')

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-line bg-surface px-7">
      <div className="min-w-0">
        <h1 className="truncate text-[15px] font-semibold tracking-tight">
          {current?.label ?? 'SmartEvent'}
        </h1>
        <p className="truncate text-xs text-muted">{where || '\u00a0'}</p>
      </div>


      <div className="ml-auto flex items-center gap-2.5 border-l border-line pl-4">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-600 text-xs font-semibold text-white">
          {initials(user?.full_name ?? '')}
        </div>
        <div className="hidden text-left sm:block">
          <div className="max-w-[180px] truncate text-[13px] font-medium leading-tight">
            {user?.full_name ?? '—'}
          </div>
          <div className="text-xs leading-tight text-muted">
            {user ? user.position || ROLE_LABEL[user.role] : ''}
          </div>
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
