import { useMemo } from 'react'
import { FileText, ExternalLink } from 'lucide-react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import { useAuth } from '../auth/AuthContext'
import type { ProposalLetter, EventSummary } from '../api/types'
import { EVENT_STATUS } from '../lib/derive'
import {
  Card, PageHead, StatusPill, Table, TR,
  Skeleton, ErrorNote, Empty, shortDate,
} from '../components/ui'

/* Signed proposal letters, one per event. The backend narrows the list by
   role -- an officer sees only letters for events they proposed, SDS staff
   see every one -- so the wording below says whose letters these are
   rather than implying it is everything. */

export default function Letters() {
  const { user } = useAuth()
  const q = useQuery(
    () => Promise.all([api.get<ProposalLetter[]>('/proposal-letters'), api.get<EventSummary[]>('/events')]),
    [],
  )

  const view = useMemo(() => {
    if (!q.data) return null
    const [letters, events] = q.data
    const byId = new Map(events.map((e) => [e.id, e]))
    return {
      rows: letters,
      eventFor: (l: ProposalLetter) => byId.get(l.event_id) ?? null,
    }
  }, [q.data])

  const scope =
    user?.role === 'officer' ? 'Letters for events you proposed.'
    : user?.role === 'sds_staff' ? 'Every letter submitted for institutional review.'
    : 'Letters for events in your department.'

  if (q.loading) {
    return <div className="space-y-5"><PageHead title="Proposal letters" /><Card><Skeleton rows={6} /></Card></div>
  }
  if (q.error || !view) {
    return (
      <div className="space-y-5">
        <PageHead title="Proposal letters" />
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHead title="Proposal letters" hint={scope} />

      <Card title={`${view.rows.length} ${view.rows.length === 1 ? 'letter' : 'letters'}`}>
        {view.rows.length === 0 ? (
          <Empty>No letters submitted yet.</Empty>
        ) : (
          <Table head={['Letter', 'Event', 'Submitted', 'Event status']}>
            {view.rows.map((l) => {
              const event = view.eventFor(l)
              return (
                <TR key={l.id}>
                  <td className="max-w-[300px] py-2.5 pr-4">
                    <a
                      href={l.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1.5 font-medium text-navy-600 hover:text-navy-700"
                      title={`Open "${l.title}" in a new tab`}
                    >
                      <FileText size={13} className="shrink-0" />
                      <span className="truncate">{l.title}</span>
                      <ExternalLink size={11} className="shrink-0 opacity-70" />
                    </a>
                  </td>
                  <td className="max-w-[200px] truncate py-2.5 pr-4 text-muted" title={event?.title}>
                    {event?.title ?? 'Event not visible to you'}
                  </td>
                  <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(l.created_at)}</td>
                  <td className="py-2.5 text-right">
                    {event
                      ? <StatusPill tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</StatusPill>
                      : <span className="text-xs text-muted">—</span>}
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
