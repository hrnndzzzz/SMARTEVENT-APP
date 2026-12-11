import { useMemo, useState } from 'react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import type { EventSummary, EventStatus } from '../api/types'
import { EVENT_STATUS, isInProgress } from '../lib/derive'
import {
  Card, PageHead, Segmented, StatusPill, Meter, Table, TR,
  Skeleton, ErrorNote, Empty, peso, shortDate,
} from '../components/ui'

/* The proposal pipeline. Officers see their own organization's events,
   reviewers see everything in their department -- the backend's
   scope_event_query decides, so this screen just renders what it is given
   and never filters by role itself. */

type Filter = 'in_progress' | 'approved' | 'completed' | 'draft' | 'rejected' | 'all'

const FILTERS: { value: Filter; label: string; match: (s: EventStatus) => boolean }[] = [
  { value: 'in_progress', label: 'In progress', match: isInProgress },
  { value: 'approved', label: 'Approved', match: (s) => s === 'approved' },
  { value: 'completed', label: 'Completed', match: (s) => s === 'completed' },
  { value: 'draft', label: 'Drafts', match: (s) => s === 'draft' },
  { value: 'rejected', label: 'Rejected', match: (s) => s === 'rejected' },
  { value: 'all', label: 'All', match: () => true },
]

export default function Events() {
  // null means the reader has not picked a tab yet, so the page may choose
  // one for them. Once they click, their choice stands -- including a click
  // on an empty tab.
  const [chosen, setChosen] = useState<Filter | null>(null)
  const [year, setYear] = useState<string>('all')

  const q = useQuery(() => api.get<EventSummary[]>('/events'), [])

  const view = useMemo(() => {
    if (!q.data) return null
    const years = [...new Set(q.data.map((e) => e.school_year).filter((y): y is string => !!y))].sort().reverse()
    const byYear = year === 'all' ? q.data : q.data.filter((e) => e.school_year === year)
    const counts = Object.fromEntries(FILTERS.map((f) => [f.value, byYear.filter((e) => f.match(e.status)).length]))
    // Lead with the pipeline, which is what a reviewer came to see. But an
    // adviser whose events have all settled would then land on "Nothing
    // here" while the header says they have several, so in that case open
    // on All instead.
    const filter: Filter = chosen ?? (counts.in_progress === 0 && byYear.length > 0 ? 'all' : 'in_progress')
    return {
      years,
      filter,
      counts,
      // Newest first. Events without a date sort last rather than first,
      // which is what a null date would otherwise do.
      rows: byYear
        .filter((e) => FILTERS.find((f) => f.value === filter)!.match(e.status))
        .sort((a, b) => (b.event_date ?? '').localeCompare(a.event_date ?? '')),
      total: byYear.length,
    }
  }, [q.data, chosen, year])

  if (q.loading) {
    return <div className="space-y-5"><PageHead title="Events" /><Card><Skeleton rows={8} /></Card></div>
  }
  if (q.error || !view) {
    return (
      <div className="space-y-5">
        <PageHead title="Events" />
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Events"
        hint={`${view.total} ${view.total === 1 ? 'proposal' : 'proposals'}${year === 'all' ? '' : ` in ${year}`}`}
        action={
          view.years.length > 1 ? (
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              aria-label="School year"
              className="h-9 rounded-md border border-line bg-surface px-2.5 text-[13px] outline-none focus:border-navy-500"
            >
              <option value="all">All school years</option>
              {view.years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          ) : undefined
        }
      />

      <Card
        title="Proposals"
        action={
          <Segmented
            name="Status"
            value={view.filter}
            onChange={setChosen}
            options={FILTERS.map((f) => ({ value: f.value, label: f.label, count: view.counts[f.value] }))}
          />
        }
      >
        {view.rows.length === 0 ? (
          <Empty>Nothing here.</Empty>
        ) : (
          <Table head={['Event', 'School year', 'Date', 'Budget', 'Status']}>
            {view.rows.map((e) => {
              const used = e.allocated_budget - e.remaining_budget
              return (
                <TR key={e.id}>
                  <td className="max-w-[300px] py-2.5 pr-4">
                    <span className="block truncate font-medium" title={e.title}>{e.title}</span>
                    {e.event_scope && (
                      <span className="mt-0.5 block text-xs capitalize text-muted">{e.event_scope}</span>
                    )}
                  </td>
                  <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">
                    {e.school_year ?? '—'}{e.semester ? ` · ${e.semester}` : ''}
                  </td>
                  <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(e.event_date)}</td>
                  <td className="w-[180px] py-2.5 pr-4">
                    {e.allocated_budget > 0 ? (
                      <>
                        <Meter used={used} total={e.allocated_budget} />
                        <div className="tabular mt-1 text-xs text-muted">
                          {peso(used)} of {peso(e.allocated_budget)}
                        </div>
                      </>
                    ) : (
                      <span className="tabular text-xs text-muted">
                        {e.estimated_cost > 0 ? `${peso(e.estimated_cost)} estimated` : 'No budget'}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    <StatusPill tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</StatusPill>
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
