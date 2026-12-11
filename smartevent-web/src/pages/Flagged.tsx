import { useMemo } from 'react'
import { AlertTriangle, Paperclip, ExternalLink } from 'lucide-react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import type { Expense, Category, EventSummary } from '../api/types'
import {
  Card, PageHead, StatTile, StatusPill, Table, TR,
  Skeleton, ErrorNote, Empty, peso, shortDate,
} from '../components/ui'

/* Expenses the backend has flagged -- most often a receipt that looks like
   one already recorded. The flag is a prompt to look, not a verdict, so
   this screen leads with the reason and keeps the receipt one click away
   rather than presenting a judgement.

   /analytics/threats is the endpoint for this, and it is restricted to
   officer, adviser and admin. */

export default function Flagged() {
  const q = useQuery(
    () =>
      Promise.all([
        api.get<Expense[]>('/analytics/threats'),
        api.get<Category[]>('/categories'),
        api.get<EventSummary[]>('/events'),
      ]),
    [],
  )

  const view = useMemo(() => {
    if (!q.data) return null
    const [flagged, categories, events] = q.data
    const categoryName = new Map(categories.map((c) => [c.id, c.name]))
    const eventTitle = new Map(events.map((e) => [e.id, e.title]))

    // Group by reason so a run of the same problem reads as one problem.
    const byReason = new Map<string, Expense[]>()
    for (const e of flagged) {
      const key = e.flag_reason?.trim() || 'No reason recorded'
      byReason.set(key, [...(byReason.get(key) ?? []), e])
    }

    return {
      flagged,
      categoryName,
      eventTitle,
      groups: [...byReason.entries()].sort((a, b) => b[1].length - a[1].length),
      total: flagged.reduce((s, e) => s + e.amount, 0),
      stillPending: flagged.filter((e) => e.status === 'pending').length,
    }
  }, [q.data])

  if (q.loading) {
    return <div className="space-y-5"><PageHead title="Flagged expenses" /><Card><Skeleton rows={6} /></Card></div>
  }
  if (q.error || !view) {
    return (
      <div className="space-y-5">
        <PageHead title="Flagged expenses" />
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  if (view.flagged.length === 0) {
    return (
      <div className="space-y-5">
        <PageHead title="Flagged expenses" hint="Nothing needs a second look." />
        <Card>
          <Empty>No expense is flagged. Duplicate receipts and mismatched amounts would show up here.</Empty>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Flagged expenses"
        hint="Flagged for a second look — a flag is a prompt to check, not a finding."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Flagged" value={String(view.flagged.length)} hint={`${view.groups.length} distinct reasons`} tone="bad" />
        <StatTile label="Value flagged" value={peso(view.total)} hint="Across every flagged row" />
        <StatTile
          label="Still awaiting approval"
          value={String(view.stillPending)}
          hint={view.stillPending ? 'Can be resolved before approval' : 'All already decided'}
          tone={view.stillPending ? 'warn' : 'neutral'}
        />
      </div>

      {view.groups.map(([reason, rows]) => (
        <Card
          key={reason}
          title={`${rows.length} ${rows.length === 1 ? 'expense' : 'expenses'}`}
          action={
            <span className="flex items-center gap-1.5 text-xs text-bad-600">
              <AlertTriangle size={13} />
              <span className="font-medium">{reason}</span>
            </span>
          }
        >
          <Table head={['Description', 'Category', 'Event', 'Date', 'Amount']}>
            {rows.map((e) => (
              <TR key={e.id}>
                <td className="max-w-[280px] py-2.5 pr-4">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium" title={e.description}>{e.description}</span>
                    {e.receipt_url && (
                      <a
                        href={e.receipt_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open the receipt in a new tab"
                        className="inline-flex shrink-0 items-center gap-0.5 text-muted hover:text-navy-600"
                      >
                        <Paperclip size={12} />
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                  {e.purchase_vendor && <div className="mt-0.5 truncate text-xs text-muted">{e.purchase_vendor}</div>}
                </td>
                <td className="py-2.5 pr-4 text-muted">{view.categoryName.get(e.category_id) ?? '—'}</td>
                <td className="max-w-[150px] truncate py-2.5 pr-4 text-muted">
                  {e.event_id ? view.eventTitle.get(e.event_id) ?? 'Unknown event' : 'General fund'}
                </td>
                <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(e.expense_date)}</td>
                <td className="py-2.5 text-right">
                  <div className="tabular font-medium">{peso(e.amount)}</div>
                  <StatusPill tone={e.status === 'approved' ? 'ok' : e.status === 'rejected' ? 'bad' : 'warn'}>
                    {e.status}
                  </StatusPill>
                </td>
              </TR>
            ))}
          </Table>
        </Card>
      ))}
    </div>
  )
}
