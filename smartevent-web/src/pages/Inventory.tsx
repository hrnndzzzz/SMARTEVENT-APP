import { useMemo, useState } from 'react'
import { AlertTriangle, FileWarning, MapPin } from 'lucide-react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import type { InventoryItem, EventSummary } from '../api/types'
import {
  Card, PageHead, Segmented, StatTile, StatusPill, Table, TR,
  Skeleton, ErrorNote, Empty, shortDate,
} from '../components/ui'

/* Stock on hand. Two things here are easy to miss and matter:

   - a draft item came from a receipt scan and nobody has confirmed it yet,
     so its quantity is a guess until someone does
   - low stock is per item, against that item's own threshold, not one
     number for everything

   Archived items are already excluded by the backend. */

type Filter = 'all' | 'low' | 'draft'

export default function Inventory() {
  const [filter, setFilter] = useState<Filter>('all')

  const q = useQuery(
    () => Promise.all([api.get<InventoryItem[]>('/inventory'), api.get<EventSummary[]>('/events')]),
    [],
  )

  const view = useMemo(() => {
    if (!q.data) return null
    const [items, events] = q.data
    const eventTitle = new Map(events.map((e) => [e.id, e.title]))
    const isLow = (i: InventoryItem) => i.quantity <= i.low_stock_threshold
    const low = items.filter(isLow)
    const drafts = items.filter((i) => i.is_draft)
    const rows = filter === 'low' ? low : filter === 'draft' ? drafts : items
    return {
      items, low, drafts, eventTitle, isLow,
      counts: { all: items.length, low: low.length, draft: drafts.length },
      // Scarcest first within the chosen filter: the rows that need acting
      // on should not be somewhere in the middle of an alphabetical list.
      rows: [...rows].sort((a, b) => {
        const d = Number(isLow(b)) - Number(isLow(a))
        return d !== 0 ? d : a.item_name.localeCompare(b.item_name)
      }),
    }
  }, [q.data, filter])

  if (q.loading) {
    return <div className="space-y-5"><PageHead title="Inventory" /><Card><Skeleton rows={8} /></Card></div>
  }
  if (q.error || !view) {
    return (
      <div className="space-y-5">
        <PageHead title="Inventory" />
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHead title="Inventory" hint="Equipment and supplies held by your organization." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Items tracked" value={String(view.items.length)} hint="Archived items excluded" />
        <StatTile
          label="At or below threshold"
          value={String(view.low.length)}
          hint={view.low.length ? `Lowest: ${view.low[0]?.item_name}` : 'All stocked'}
          tone={view.low.length ? 'warn' : 'neutral'}
        />
        <StatTile
          label="Unconfirmed drafts"
          value={String(view.drafts.length)}
          hint={view.drafts.length ? 'From receipt scans — quantities unverified' : 'Nothing pending'}
          tone={view.drafts.length ? 'warn' : 'neutral'}
        />
      </div>

      <Card
        title="Items"
        action={
          <Segmented
            name="Filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: view.counts.all },
              { value: 'low', label: 'Low stock', count: view.counts.low },
              { value: 'draft', label: 'Drafts', count: view.counts.draft },
            ]}
          />
        }
      >
        {view.rows.length === 0 ? (
          <Empty>
            {filter === 'low' ? 'Nothing is running low.'
              : filter === 'draft' ? 'No unconfirmed items.'
              : 'No inventory recorded yet.'}
          </Empty>
        ) : (
          <Table head={['Item', 'Event', 'Location', 'Added', 'Quantity']}>
            {view.rows.map((i) => {
              const low = view.isLow(i)
              return (
                <TR key={i.id}>
                  <td className="max-w-[280px] py-2.5 pr-4">
                    <div className="flex items-center gap-1.5">
                      {low && <AlertTriangle size={13} className="shrink-0 text-warn-600" aria-label="Low stock" />}
                      <span className="truncate font-medium" title={i.item_name}>{i.item_name}</span>
                      {i.is_draft && (
                        <span title="From a receipt scan, not yet confirmed">
                          <StatusPill tone="warn">
                            <FileWarning size={10} className="mr-1" />Draft
                          </StatusPill>
                        </span>
                      )}
                    </div>
                    {i.description && (
                      <div className="mt-0.5 truncate text-xs text-muted" title={i.description}>{i.description}</div>
                    )}
                  </td>
                  <td className="max-w-[160px] truncate py-2.5 pr-4 text-muted">
                    {i.event_id ? view.eventTitle.get(i.event_id) ?? 'Unknown event' : 'General stock'}
                  </td>
                  <td className="py-2.5 pr-4 text-muted">
                    {i.location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="shrink-0" />{i.location}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(i.created_at)}</td>
                  <td className="py-2.5 text-right">
                    <span className={`tabular font-medium ${low ? 'text-warn-600' : ''}`}>
                      {i.quantity} {i.unit}
                    </span>
                    <div className="tabular text-xs text-muted">threshold {i.low_stock_threshold}</div>
                  </td>
                </TR>
              )
            })}
          </Table>
        )}
      </Card>
    </div>
  )
}
