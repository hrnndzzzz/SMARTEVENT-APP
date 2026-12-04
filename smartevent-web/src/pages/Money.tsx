import { useMemo, useState } from 'react'
import { AlertTriangle, Paperclip } from 'lucide-react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import type { Category, Expense, Income, EventSummary, ExpenseStatus } from '../api/types'
import { FUND_SOURCE_LABEL } from '../api/types'
import { Card, StatTile, StatusPill, Meter, Skeleton, ErrorNote, Empty, peso, shortDate } from '../components/ui'

/* The section the panel called the weakest. Their objection was not that
   the numbers were missing but that you could not see them together: a
   category's ceiling, what has been spent against it, and which expenses
   made up that spend all lived on separate mobile screens. A desktop
   viewport can hold all three at once, which is the whole argument for the
   web version, so this page puts them side by side. */

const STATUS: Record<ExpenseStatus, { label: string; tone: 'ok' | 'warn' | 'bad' }> = {
  approved: { label: 'Approved', tone: 'ok' },
  pending: { label: 'Pending', tone: 'warn' },
  rejected: { label: 'Rejected', tone: 'bad' },
}

type Tab = 'expenses' | 'income'

export default function Money() {
  const [tab, setTab] = useState<Tab>('expenses')
  const [categoryId, setCategoryId] = useState<string | null>(null)

  // One round trip per resource, in parallel. None of these endpoints
  // paginate, so a single fetch each is the complete picture.
  const q = useQuery(
    () =>
      Promise.all([
        api.get<Category[]>('/categories'),
        api.get<Expense[]>('/expenses'),
        api.get<Income[]>('/incomes?include_general=true'),
        api.get<EventSummary[]>('/events'),
      ]),
    [],
  )

  const view = useMemo(() => {
    if (!q.data) return null
    const [categories, expenses, incomes, events] = q.data

    const eventTitle = new Map(events.map((e) => [e.id, e.title]))
    const categoryName = new Map(categories.map((c) => [c.id, c.name]))

    const allocated = categories.reduce((s, c) => s + c.allocated_budget, 0)
    const remaining = categories.reduce((s, c) => s + c.remaining_budget, 0)

    return {
      categories,
      events,
      eventTitle,
      categoryName,
      allocated,
      spent: allocated - remaining,
      received: incomes.reduce((s, i) => s + i.amount, 0),
      pending: expenses.filter((e) => e.status === 'pending'),
      flagged: expenses.filter((e) => e.is_flagged),
      expenses: categoryId ? expenses.filter((e) => e.category_id === categoryId) : expenses,
      incomes,
    }
  }, [q.data, categoryId])

  if (q.loading) {
    return (
      <div className="space-y-5">
        <Head />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-[10px] border border-line bg-surface" />
          ))}
        </div>
        <Card title="Expenses"><Skeleton rows={6} /></Card>
      </div>
    )
  }

  if (q.error || !view) {
    return (
      <div className="space-y-5">
        <Head />
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  const pendingTotal = view.pending.reduce((s, e) => s + e.amount, 0)
  const pct = view.allocated > 0 ? Math.round((view.spent / view.allocated) * 100) : 0

  return (
    <div className="space-y-5">
      <Head />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Allocated budget"
          value={peso(view.allocated)}
          hint={`Across ${view.categories.length} ${view.categories.length === 1 ? 'category' : 'categories'}`}
        />
        <StatTile
          label="Spent"
          value={peso(view.spent)}
          hint={view.allocated > 0 ? `${pct}% of allocation` : 'No budget allocated yet'}
          tone={pct >= 90 ? 'bad' : pct >= 75 ? 'warn' : 'neutral'}
        />
        <StatTile
          label="Income received"
          value={peso(view.received)}
          hint={`${view.incomes.length} ${view.incomes.length === 1 ? 'record' : 'records'}`}
        />
        <StatTile
          label="Awaiting approval"
          value={String(view.pending.length)}
          hint={view.pending.length ? `${peso(pendingTotal)} in total` : 'Nothing queued'}
          tone={view.pending.length ? 'warn' : 'neutral'}
        />
      </div>

      {view.flagged.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-bad-600/20 bg-bad-50 px-4 py-3 text-[13px] text-bad-600">
          <AlertTriangle size={16} className="mt-px shrink-0" />
          <p>
            <strong className="font-semibold">
              {view.flagged.length} {view.flagged.length === 1 ? 'expense is' : 'expenses are'} flagged
            </strong>{' '}
            for review. {view.flagged[0].flag_reason ?? 'No reason recorded.'}
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          title={tab === 'expenses' ? 'Expenses' : 'Income'}
          className="lg:col-span-2"
          action={
            <div className="flex items-center gap-1 rounded-md bg-canvas p-0.5">
              {(['expenses', 'income'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  aria-current={tab === t}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    tab === t ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(16,24,40,0.06)]' : 'text-muted hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          }
        >
          {categoryId && tab === 'expenses' && (
            <div className="mb-3.5 flex items-center gap-2 text-xs text-muted">
              <span>
                Filtered to <strong className="font-semibold text-ink">{view.categoryName.get(categoryId)}</strong>
              </span>
              <button onClick={() => setCategoryId(null)} className="font-medium text-navy-600 hover:text-navy-700">
                Clear
              </button>
            </div>
          )}

          {tab === 'expenses' ? (
            view.expenses.length === 0 ? (
              <Empty>{categoryId ? 'No expenses in this category.' : 'No expenses recorded yet.'}</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th className="pb-2 font-medium">Description</th>
                      <th className="pb-2 font-medium">Category</th>
                      <th className="pb-2 font-medium">Event</th>
                      <th className="pb-2 font-medium">Date</th>
                      <th className="pb-2 text-right font-medium">Amount</th>
                      <th className="pb-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.expenses.map((e) => (
                      <tr key={e.id} className="border-b border-line last:border-0">
                        <td className="max-w-[260px] py-2.5 pr-4">
                          <div className="flex items-center gap-1.5">
                            {e.is_flagged && (
                              <AlertTriangle
                                size={13}
                                className="shrink-0 text-bad-600"
                                aria-label={e.flag_reason ?? 'Flagged'}
                              />
                            )}
                            <span className="truncate font-medium" title={e.description}>
                              {e.description}
                            </span>
                            {e.receipt_url && (
                              <Paperclip size={12} className="shrink-0 text-muted" aria-label="Receipt attached" />
                            )}
                          </div>
                          {e.purchase_vendor && (
                            <div className="mt-0.5 truncate text-xs text-muted">{e.purchase_vendor}</div>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-muted">{view.categoryName.get(e.category_id) ?? '—'}</td>
                        <td className="max-w-[160px] truncate py-2.5 pr-4 text-muted">
                          {e.event_id ? view.eventTitle.get(e.event_id) ?? 'Unknown event' : 'General fund'}
                        </td>
                        <td className="tabular py-2.5 pr-4 text-muted">{shortDate(e.expense_date)}</td>
                        <td className="tabular py-2.5 pr-4 text-right font-medium">{peso(e.amount)}</td>
                        <td className="py-2.5 text-right">
                          <StatusPill tone={STATUS[e.status].tone}>{STATUS[e.status].label}</StatusPill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : view.incomes.length === 0 ? (
            <Empty>No income recorded yet.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th className="pb-2 font-medium">Source</th>
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 font-medium">Event</th>
                    <th className="pb-2 font-medium">Received</th>
                    <th className="pb-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {view.incomes.map((i) => (
                    <tr key={i.id} className="border-b border-line last:border-0">
                      <td className="max-w-[240px] py-2.5 pr-4">
                        <span className="truncate font-medium" title={i.source}>{i.source}</span>
                        <div className="mt-0.5 truncate text-xs text-muted" title={i.purpose}>{i.purpose}</div>
                      </td>
                      <td className="py-2.5 pr-4 text-muted">{FUND_SOURCE_LABEL[i.source_type]}</td>
                      <td className="max-w-[160px] truncate py-2.5 pr-4 text-muted">
                        {i.event_id ? view.eventTitle.get(i.event_id) ?? 'Unknown event' : 'General fund'}
                      </td>
                      <td className="tabular py-2.5 pr-4 text-muted">{shortDate(i.received_on)}</td>
                      <td className="tabular py-2.5 text-right font-medium">{peso(i.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Budget by category">
          {view.categories.length === 0 ? (
            <Empty>No budget categories yet.</Empty>
          ) : (
            <div className="space-y-4">
              {view.categories.map((c) => {
                const used = c.allocated_budget - c.remaining_budget
                const cpct = c.allocated_budget > 0 ? Math.round((used / c.allocated_budget) * 100) : 0
                const active = categoryId === c.id
                return (
                  <button
                    key={c.id}
                    onClick={() => setCategoryId(active ? null : c.id)}
                    aria-pressed={active}
                    title="Filter the expense list by this category"
                    className={`-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-1.5 text-left transition-colors ${
                      active ? 'bg-navy-50' : 'hover:bg-canvas'
                    }`}
                  >
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-medium">{c.name}</span>
                      <span className="tabular shrink-0 text-xs text-muted">{cpct}%</span>
                    </div>
                    <Meter used={used} total={c.allocated_budget} />
                    <div className="tabular mt-1.5 text-xs text-muted">
                      {peso(used)} of {peso(c.allocated_budget)}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function Head() {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">Money</h2>
      <p className="mt-0.5 text-sm text-muted">
        Budgets, expenses and income for the organizations you can see.
      </p>
    </div>
  )
}
