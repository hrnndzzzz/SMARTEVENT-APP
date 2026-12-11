import type { EventSummary, EventStatus } from '../api/types'

/* The approval chain, as a funnel.

   SMARTEVENT's whole reason to exist is this sequence: an officer drafts a
   proposal, the adviser reviews it, the Dean approves it, the SDS Office
   signs off, and it becomes an approved event. The data has always carried
   it and no screen ever showed it — the dashboard listed proposals in a
   table, which tells you what exists but not where work piles up.

   Each stage counts the events that have reached it or gone past it, so
   the numbers only ever fall left to right. The percentage under a stage
   is how many of the stage before it got this far: that is the number that
   says where proposals die. A stage counting only its current occupants
   would not survive the comparison — three events sitting with the Dean
   means nothing without knowing whether thirty or four ever got there. */

type Stage = {
  key: string
  label: string
  /** Statuses that mean "sitting here right now". */
  at: EventStatus[]
}

/** In chain order. Rejected is not a stage: it is how a proposal leaves. */
const STAGES: Stage[] = [
  { key: 'draft',    label: 'Draft',        at: ['draft'] },
  { key: 'adviser',  label: 'With adviser', at: ['pending', 'pending_adviser'] },
  { key: 'dean',     label: 'With Dean',    at: ['pending_admin'] },
  { key: 'sds',      label: 'With SDS',     at: ['pending_institutional_review'] },
  { key: 'approved', label: 'Approved',     at: ['approved'] },
  { key: 'done',     label: 'Completed',    at: ['completed'] },
]

/** Index of the furthest stage a status has reached, or -1 for rejected. */
function reached(status: EventStatus): number {
  const i = STAGES.findIndex((s) => s.at.includes(status))
  return i
}

export default function Pipeline({ events }: { events: EventSummary[] }) {
  const live = events.filter((e) => reached(e.status) >= 0)

  // Reached-or-passed, so the funnel never widens.
  const counts = STAGES.map((_, i) => live.filter((e) => reached(e.status) >= i).length)
  const widest = counts[0] || 1
  const rejected = events.length - live.length

  return (
    <section className="rounded-[10px] border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <header className="flex items-baseline justify-between gap-3 border-b border-line px-5 py-3.5">
        <div>
          <h2 className="text-[13px] font-semibold tracking-tight">Approval pipeline</h2>
          <p className="mt-0.5 text-[11px] text-muted">Draft to approved · everything you can see</p>
        </div>
        {rejected > 0 && (
          <span className="shrink-0 text-[11px] text-muted">
            {rejected} rejected, not shown
          </span>
        )}
      </header>

      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((stage, i) => {
          const count = counts[i]
          const here = live.filter((e) => reached(e.status) === i).length
          const prev = i === 0 ? null : counts[i - 1]
          // Share of the stage before. Null on the first, and on a stage
          // nothing ever reached — 0 of 0 is not 0%.
          const pct = prev === null || prev === 0 ? null : Math.round((count / prev) * 100)
          const last = i === STAGES.length - 1

          return (
            <div key={stage.key} className="min-w-0 bg-surface px-4 py-3.5">
              {/* Label on its own row. Six stages across means roughly
                  130px a column, and "With institutional review" sharing a
                  line with a percentage truncates to "With ...". */}
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${last ? 'bg-ok-600' : 'bg-navy-500'}`}
                  aria-hidden
                />
                <span className="truncate text-[11px] font-medium">{stage.label}</span>
              </div>

              {/* Width is the stage against the widest, so the shape of the
                  funnel is visible without reading any number. */}
              <div className="mt-2.5 h-8 overflow-hidden rounded-md border border-line bg-canvas">
                <div
                  className={`h-full ${last ? 'bg-ok-600/30' : 'bg-navy-500/25'}`}
                  style={{ width: `${widest > 0 ? Math.max(5, (count / widest) * 100) : 5}%` }}
                />
              </div>

              <div className="mt-2.5 flex items-baseline gap-1.5">
                <span className="tabular text-[20px] leading-none font-semibold tracking-tight">
                  {count}
                </span>
                {pct !== null && (
                  <span className="tabular ml-auto shrink-0 text-[10px] text-muted">{pct}%</span>
                )}
              </div>

              <div className="mt-1 truncate text-[10px] leading-tight text-muted">
                {/* "here now" only where it says something the count does
                    not. At the end of the chain every proposal that reached
                    the stage is still at it, so "4 here now" is just 4. */}
                {here > 0 && here !== count
                  ? `${here} here now`
                  : count === 1 ? 'proposal' : 'proposals'}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
