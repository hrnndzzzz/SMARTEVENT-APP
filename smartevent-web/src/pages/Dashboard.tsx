import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, AlertTriangle } from 'lucide-react'
import { api, ApiError } from '../api/client'
import { useQuery } from '../api/useQuery'
import { useAuth } from '../auth/AuthContext'
import { hasFinancialAccess } from '../auth/roles'
import type { Category, Expense, EventSummary, Organization } from '../api/types'
import { EVENT_STATUS, isInProgress, budgetTotals, meterTone, awaitingAction } from '../lib/derive'
import {
  Card, StatTile, StatusPill, Meter, Skeleton, ErrorNote, Empty, peso, shortDate,
} from '../components/ui'

/* The first screen anyone sees, so every figure on it is read from the API
   rather than written here. What it chooses to show depends on the role:
   an officer's queue is their own unfinished work, a reviewer's is what is
   waiting on their signature. See awaitingAction in lib/derive. */

export default function Dashboard() {
  const { user } = useAuth()

  // The SDS Office is refused operational data outright by
  // require_operational_read, so asking for budgets on its behalf turned
  // its own landing page into "Your role does not have access to this
  // data." It reads proposals across organizations; it has no budgets.
  const financial = !user || hasFinancialAccess(user.role)

  const q = useQuery(async () => {
    // All four together. /organizations used to be awaited after the other
    // three and put its whole round trip on the end of the critical path --
    // measured at 1.3s of the dashboard's load for nothing.
    //
    // Officers cannot read /organizations — it is admin-only — so a 403
    // there is expected, not a failure. Their own organization's name comes
    // from /auth/me instead, which covers every event they can see. Any
    // other error still propagates.
    const [categories, expenses, events, organizations] = await Promise.all([
      financial ? api.get<Category[]>('/categories') : Promise.resolve<Category[]>([]),
      financial ? api.get<Expense[]>('/expenses') : Promise.resolve<Expense[]>([]),
      api.get<EventSummary[]>('/events'),
      api.get<Organization[]>('/organizations').catch((e) => {
        if (e instanceof ApiError && (e.status === 403 || e.status === 401)) return [] as Organization[]
        throw e
      }),
    ])
    return { categories, expenses, events, organizations }
  }, [financial])

  const view = useMemo(() => {
    if (!q.data || !user) return null
    const { categories, expenses, events, organizations } = q.data

    const orgName = new Map(organizations.map((o) => [o.id, o.name]))
    const budget = budgetTotals(categories)
    const queue = awaitingAction(user.role, user.id, events, expenses)
    const flagged = expenses.filter((e) => e.is_flagged)
    const inProgress = events.filter((e) => isInProgress(e.status))
    const tight = categories
      .filter((c) => c.allocated_budget > 0 && (c.allocated_budget - c.remaining_budget) / c.allocated_budget >= 0.75)
      .sort((a, b) => a.remaining_budget - b.remaining_budget)

    return {
      budget, queue, flagged, categories, tight,
      // Newest first, and the pipeline before anything settled: a dashboard
      // should lead with what still needs moving.
      rows: [...inProgress, ...events.filter((e) => !isInProgress(e.status))].slice(0, 6),
      total: events.length,
      // /organizations is admin-only, so for everyone else the name comes
      // from the reader's own account -- but only for a row that really is
      // theirs. An adviser or officer only ever reads their own
      // organization's rows, so that covers them; SDS staff read proposals
      // across organizations, and naming those after the reader's own would
      // be a lie. Unknown stays unknown.
      organizationFor: (e: EventSummary) =>
        (e.organization_id ? orgName.get(e.organization_id) : null) ??
        (e.organization_id && e.organization_id === user.organization_id ? user.organization_name : null) ??
        '—',
    }
  }, [q.data, user])

  if (q.loading) {
    return (
      <div className="space-y-5">
        <Greeting />
        <div className={`grid gap-4 sm:grid-cols-2 ${financial ? 'xl:grid-cols-4' : ''}`}>
          {Array.from({ length: financial ? 4 : 2 }).map((_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-[10px] border border-line bg-surface" />
          ))}
        </div>
        <div className={`grid gap-5 ${financial ? 'lg:grid-cols-3' : ''}`}>
          <Card title="Proposals in progress" className={financial ? 'lg:col-span-2' : ''}>
            <Skeleton rows={5} />
          </Card>
          {financial && <Card title="Budget by category"><Skeleton rows={3} /></Card>}
        </div>
      </div>
    )
  }

  if (q.error || !view) {
    return (
      <div className="space-y-5">
        <Greeting />
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <Greeting summary={summarize(view.queue.count, view.flagged.length, view.tight.length)} />

      <div className={`grid gap-4 sm:grid-cols-2 ${financial ? 'xl:grid-cols-4' : ''}`}>
        {financial && (
          <>
            <StatTile
              label="Allocated budget"
              value={peso(view.budget.allocated)}
              hint={`Across ${view.categories.length} ${view.categories.length === 1 ? 'category' : 'categories'}`}
            />
            <StatTile
              label="Spent"
              value={peso(view.budget.spent)}
              hint={view.budget.allocated > 0 ? `${view.budget.pct}% of allocation` : 'No budget allocated yet'}
              tone={meterTone(view.budget.pct)}
            />
          </>
        )}
        <StatTile
          label="Awaiting your action"
          value={String(view.queue.count)}
          hint={view.queue.hint}
          tone={view.queue.count ? 'warn' : 'neutral'}
        />
        {financial ? (
          <StatTile
            label="Flagged expenses"
            value={String(view.flagged.length)}
            hint={view.flagged.length ? view.flagged[0].flag_reason ?? 'Needs review' : 'Nothing flagged'}
            tone={view.flagged.length ? 'bad' : 'neutral'}
          />
        ) : (
          <StatTile
            label="Proposals you can read"
            value={String(view.total)}
            hint="Sent on by the Dean"
          />
        )}
      </div>

      <div className={`grid gap-5 ${financial ? 'lg:grid-cols-3' : ''}`}>
        <Card
          title="Proposals in progress"
          className={financial ? 'lg:col-span-2' : ''}
          action={
            <Link to="/events" className="flex items-center gap-1 text-xs font-medium text-navy-600 hover:text-navy-700">
              View all{view.total > view.rows.length ? ` (${view.total})` : ''} <ArrowRight size={13} />
            </Link>
          }
        >
          {view.rows.length === 0 ? (
            <Empty>No proposals yet.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th className="pb-2 font-medium">Event</th>
                    <th className="pb-2 font-medium">Organization</th>
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((e) => (
                    <tr key={e.id} className="border-b border-line last:border-0">
                      <td className="max-w-[280px] py-2.5 pr-4">
                        <span className="block truncate font-medium" title={e.title}>{e.title}</span>
                      </td>
                      <td className="max-w-[140px] truncate py-2.5 pr-4 text-muted">{view.organizationFor(e)}</td>
                      <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(e.event_date)}</td>
                      <td className="py-2.5 text-right">
                        <StatusPill tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {financial && (
        <Card
          title="Budget by category"
          action={
            <Link to="/money" className="flex items-center gap-1 text-xs font-medium text-navy-600 hover:text-navy-700">
              Money <ArrowRight size={13} />
            </Link>
          }
        >
          {view.categories.length === 0 ? (
            <Empty>No budget categories yet.</Empty>
          ) : (
            <>
              <div className="space-y-4">
                {view.categories.map((c) => {
                  const used = c.allocated_budget - c.remaining_budget
                  const pct = c.allocated_budget > 0 ? Math.round((used / c.allocated_budget) * 100) : 0
                  return (
                    <div key={c.id}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-medium">{c.name}</span>
                        <span className="tabular shrink-0 text-xs text-muted">{pct}%</span>
                      </div>
                      <Meter used={used} total={c.allocated_budget} />
                      <div className="tabular mt-1.5 text-xs text-muted">
                        {peso(used)} of {peso(c.allocated_budget)}
                      </div>
                    </div>
                  )
                })}
              </div>

              {view.tight.length > 0 && (
                <div className="mt-5 flex items-start gap-2 rounded-md border border-warn-600/20 bg-warn-50 px-3 py-2.5 text-xs text-warn-600">
                  <AlertTriangle size={14} className="mt-px shrink-0" />
                  <p>
                    <strong className="font-semibold">{view.tight[0].name}</strong> has{' '}
                    {peso(view.tight[0].remaining_budget)} left
                    {view.tight.length > 1 && `, and ${view.tight.length - 1} other ${
                      view.tight.length === 2 ? 'category is' : 'categories are'
                    } past 75%`}
                    .
                  </p>
                </div>
              )}
            </>
          )}
        </Card>
        )}
      </div>
    </div>
  )
}

/** One sentence that earns its place: what is actually true right now,
    rather than a fixed line of copy that happens to read well. */
function summarize(queue: number, flagged: number, tight: number): string {
  const parts: string[] = []
  if (queue) parts.push(`${queue} ${queue === 1 ? 'item needs' : 'items need'} your attention`)
  if (flagged) parts.push(`${flagged} flagged ${flagged === 1 ? 'expense' : 'expenses'}`)
  if (tight) parts.push(`${tight} ${tight === 1 ? 'category is' : 'categories are'} close to the limit`)
  if (!parts.length) return 'Nothing needs your attention right now.'
  return parts.join(', ').replace(/,([^,]*)$/, ' and$1') + '.'
}

function Greeting({ summary }: { summary?: string }) {
  const { user } = useAuth()
  const first = user?.full_name?.trim().split(/\s+/)[0]
  const hour = new Date().getHours()
  const partOfDay = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">
        Good {partOfDay}{first ? `, ${first}` : ''}
      </h2>
      <p className="mt-0.5 text-sm text-muted">{summary ?? ' '}</p>
    </div>
  )
}
