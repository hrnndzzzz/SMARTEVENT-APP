import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Wallet, Package, BarChart3,
  Flag, Mail, Settings, LogOut, ArrowRight, Building2,
} from 'lucide-react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import type { EventSummary } from '../api/types'
import { isInProgress } from '../lib/derive'
import { useAuth, type Role } from '../auth/AuthContext'
import { hasOperationalAccess } from '../auth/roles'

/* The shell: the whole app is one rounded panel floating on a grey page,
   with the sidebar inside it rather than bolted to the window edge.

   A persistent left rail is what every institutional system the SDS office
   already uses looks like, and it is the single biggest reason this reads
   as administrative software rather than a consumer app. The frame around
   it is what stops a wide screen reading as an unbounded sheet of white.

   Deliberately absent, though the reference layout has both: a search box
   and a notification bell. There is no search endpoint and no notification
   feed, and a control that does nothing is worse than no control — it
   promises the app can do something it cannot. */

/* `operational` marks the sections the backend closes to letter-only roles.
   Showing SDS staff a Money tab that answers 403 is worse than not showing
   it: the app would be promising something it cannot do. */
type Item = { to: string; label: string; icon: typeof LayoutDashboard; operational: boolean }

const DASHBOARD: Item = { to: '/', label: 'Dashboard', icon: LayoutDashboard, operational: false }

const GROUPS: { heading: string; items: Item[] }[] = [
  {
    heading: 'Approval journey',
    items: [
      { to: '/events',  label: 'Events',  icon: CalendarDays, operational: true },
      { to: '/letters', label: 'Letters', icon: Mail,         operational: false },
    ],
  },
  {
    heading: 'Workspace',
    items: [
      { to: '/money',     label: 'Money',     icon: Wallet,   operational: true },
      { to: '/inventory', label: 'Inventory', icon: Package,  operational: true },
      { to: '/flagged',   label: 'Flagged',   icon: Flag,     operational: true },
      { to: '/reports',   label: 'Reports',   icon: BarChart3, operational: true },
    ],
  },
]

const ALL = [DASHBOARD, ...GROUPS.flatMap((g) => g.items)]

const allowed = (role: Role | undefined, item: Item) =>
  !item.operational || (role ? hasOperationalAccess(role) : true)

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

function NavItem({ item, count }: { item: Item; count?: number }) {
  const { icon: Icon, to, label } = item
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        [
          'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors',
          isActive
            ? 'bg-navy-900 font-medium text-white'
            : 'text-muted hover:bg-canvas hover:text-ink',
        ].join(' ')
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={16} strokeWidth={1.9} />
          <span className="truncate">{label}</span>
          {count !== undefined && count > 0 && (
            <span className={`tabular ml-auto text-[11px] ${isActive ? 'text-white/70' : 'text-muted'}`}>
              {count}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

function Sidebar() {
  const { user, signOut } = useAuth()

  /* One count, on the section it belongs to. The request is shared with
     whatever the page itself asks for — the client collapses identical GETs
     in flight — so on every screen that already reads /events this is free.
     A failure leaves the count off rather than breaking the shell. */
  const events = useQuery(
    () => api.get<EventSummary[]>('/events').catch(() => [] as EventSummary[]),
    [],
  )
  const inProgress = events.data?.filter((e) => isInProgress(e.status)).length

  const countFor = (to: string) => (to === '/events' ? inProgress : undefined)
  const where = [user?.organization_name, user?.department_name].filter(Boolean).join(' · ')

  return (
    <aside className="sticky top-4 flex h-[calc(100vh-3rem)] w-[228px] shrink-0 flex-col self-start overflow-y-auto rounded-[14px] border border-line bg-surface">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-900 text-[11px] font-bold text-white">
          SE
        </div>
        <span className="text-[15px] font-semibold tracking-tight">
          Smart<span className="text-accent-500">Event</span>
        </span>
      </div>

      {/* Where the reader stands. Not a switcher: nobody here belongs to
          more than one organization, and the SDS Office belongs to none. */}
      {where && (
        <div className="mx-3 mb-3 flex items-start gap-2 rounded-lg bg-canvas px-3 py-2.5">
          <Building2 size={15} strokeWidth={1.9} className="mt-px shrink-0 text-muted" />
          <div className="min-w-0">
            <div className="truncate text-[12px] font-medium leading-tight">{user?.organization_name}</div>
            {user?.department_name && (
              <div className="truncate text-[11px] leading-tight text-muted">{user.department_name}</div>
            )}
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-1 px-3">
        <NavItem item={DASHBOARD} />

        {GROUPS.map((group) => {
          const items = group.items.filter((i) => allowed(user?.role, i))
          if (items.length === 0) return null
          return (
            <div key={group.heading} className="pt-3">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.07em] text-muted/70">
                {group.heading}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavItem key={item.to} item={item} count={countFor(item.to)} />
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="space-y-0.5 px-3 pb-2">
        <button className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink">
          <Settings size={16} strokeWidth={1.9} /> Settings
        </button>
      </div>

      <div className="m-3 mt-0 flex items-center gap-2.5 rounded-lg border border-line px-3 py-2.5">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-600 text-[11px] font-semibold text-white">
          {initials(user?.full_name ?? '')}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium leading-tight">{user?.full_name ?? '—'}</div>
          <div className="truncate text-[11px] leading-tight text-muted">
            {user ? user.position || ROLE_LABEL[user.role] : ''}
          </div>
        </div>
        <button
          onClick={() => { void signOut() }}
          title="Log out"
          aria-label="Log out"
          className="shrink-0 rounded p-1 text-muted hover:bg-canvas hover:text-ink"
        >
          <LogOut size={15} strokeWidth={1.9} />
        </button>
      </div>
    </aside>
  )
}

/** Morning before noon, afternoon to 18:00, evening after. */
function greeting(name: string | undefined) {
  const h = new Date().getHours()
  const part = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'
  const first = name?.trim().split(/\s+/)[0]
  return first ? `Good ${part}, ${first}` : `Good ${part}`
}

function TopBar() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const onDashboard = pathname === '/'
  const current = ALL.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))

  return (
    <header className="flex items-center gap-4 pb-4">
      <h1 className="min-w-0 truncate text-[26px] font-semibold tracking-tight">
        {onDashboard ? greeting(user?.full_name) : current?.label ?? 'SmartEvent'}
      </h1>

      <Link
        to="/events"
        className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-navy-700"
      >
        View all events <ArrowRight size={15} strokeWidth={2} />
      </Link>
    </header>
  )
}

export default function Shell() {
  return (
    <div className="min-h-screen p-3 sm:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1480px] gap-4 rounded-[var(--radius-panel)] bg-canvas p-3 sm:p-4">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <TopBar />
          <main className="pb-2">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
