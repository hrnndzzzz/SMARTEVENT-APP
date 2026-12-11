import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Wallet, Package, BarChart3,
  Flag, Mail, Settings, LogOut, ArrowRight, Building2, Menu, X,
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
   promises the app can do something it cannot.

   Below lg the rail becomes a drawer over the page. A 228px column is a
   fifth of a 1440px window but two thirds of a phone, so left in flow it
   does not crowd the content, it replaces it. */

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

function NavItem({ item, count, onNavigate }: { item: Item; count?: number; onNavigate?: () => void }) {
  const { icon: Icon, to, label } = item
  return (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onNavigate}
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

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <>
      {/* Tapping away is how a drawer is dismissed; without this the only
          way out is the X, which is a long reach on a tall phone. */}
      {open && (
        <div onClick={onClose} aria-hidden className="fixed inset-0 z-40 bg-navy-900/40 lg:hidden" />
      )}

      <aside
        aria-label="Sections"
        className={[
          // Phone and tablet: a drawer over the page, off-canvas until asked for.
          'fixed left-0 top-0 z-50 flex h-screen w-[270px] max-w-[82vw] flex-col',
          'overflow-y-auto border-r border-line bg-surface',
          'transition-transform duration-200 ease-out',
          open ? 'translate-x-0' : '-translate-x-full',
          // lg and up: back in the flow, as the rail the layout is built around.
          'lg:sticky lg:top-4 lg:z-auto lg:h-[calc(100vh-3rem)] lg:w-[228px] lg:max-w-none',
          'lg:shrink-0 lg:translate-x-0 lg:self-start lg:rounded-[14px] lg:border',
        ].join(' ')}
      >
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-900 text-[11px] font-bold text-white">
          SE
        </div>
        <span className="text-[15px] font-semibold tracking-tight">
          Smart<span className="text-accent-500">Event</span>
        </span>
        <button
          onClick={onClose}
          aria-label="Close menu"
          className="-mr-1 ml-auto rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink lg:hidden"
        >
          <X size={17} strokeWidth={2} />
        </button>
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
        <NavItem item={DASHBOARD} onNavigate={onClose} />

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
                  <NavItem key={item.to} item={item} count={countFor(item.to)} onNavigate={onClose} />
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
    </>
  )
}

/** Morning before noon, afternoon to 18:00, evening after. */
function greeting(name: string | undefined) {
  const h = new Date().getHours()
  const part = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'
  const first = name?.trim().split(/\s+/)[0]
  return first ? `Good ${part}, ${first}` : `Good ${part}`
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const onDashboard = pathname === '/'
  const current = ALL.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))

  return (
    <header className="flex items-center gap-3 pb-4 sm:gap-4">
      <button
        onClick={onMenu}
        aria-label="Open menu"
        className="-ml-1 shrink-0 rounded-lg p-2 text-muted hover:bg-surface hover:text-ink lg:hidden"
      >
        <Menu size={20} strokeWidth={1.9} />
      </button>

      <h1 className="min-w-0 truncate text-[21px] font-semibold tracking-tight sm:text-[26px]">
        {onDashboard ? greeting(user?.full_name) : current?.label ?? 'SmartEvent'}
      </h1>

      {/* Hidden on a phone rather than shrunk to a bare arrow: Events is one
          tap away in the drawer, and an unlabelled icon beside a truncated
          greeting is two ambiguous controls where there was one. */}
      <Link
        to="/events"
        className="ml-auto hidden shrink-0 items-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-navy-700 sm:inline-flex"
      >
        View all events <ArrowRight size={15} strokeWidth={2} />
      </Link>
    </header>
  )
}

export default function Shell() {
  const [navOpen, setNavOpen] = useState(false)

  /* Escape closes it, and the page behind does not scroll while it is
     open -- a drawer you can scroll the page under reads as a bug. */
  useEffect(() => {
    if (!navOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false) }
    window.addEventListener('keydown', onKey)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [navOpen])

  return (
    <div className="min-h-screen p-3 sm:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1480px] gap-4 rounded-[var(--radius-panel)] bg-canvas p-3 sm:p-4">
        <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
        <div className="min-w-0 flex-1">
          <TopBar onMenu={() => setNavOpen(true)} />
          <main className="pb-2">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
