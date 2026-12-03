import { ArrowRight } from 'lucide-react'
import { Card, StatTile, StatusPill, Meter, peso } from '../components/ui'

/* Placeholder figures, shaped like the real API responses so swapping in
   the live client is a one-line change per block. Numbers mirror the demo
   organization seeded by scripts/seed_demo_org.py. */

const PROPOSALS = [
  { title: 'Capstone Project Exhibit',    org: 'CITE', date: '9 Oct 2026',  status: 'Completed',  tone: 'ok' },
  { title: 'CITE Week: Opening Ceremony', org: 'CITE', date: '20 Oct 2026', status: 'Approved',   tone: 'ok' },
  { title: 'HACK THE FUTURE',             org: 'ACPES', date: '28 Oct 2026', status: 'With adviser', tone: 'warn' },
  { title: 'Industry Immersion Talk',     org: 'ACPES', date: '5 Nov 2026',  status: 'Rejected',  tone: 'bad' },
  { title: 'Cloud Computing Workshop',    org: 'ACPES', date: '19 Nov 2026', status: 'With SDS',  tone: 'warn' },
] as const

const CATEGORIES = [
  { name: 'Supplies',            used: 7600,  total: 20000 },
  { name: 'Honoraria',           used: 6000,  total: 15000 },
  { name: 'Venue and Logistics', used: 16200, total: 18000 },
]

export default function Dashboard() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Good morning, Sean</h2>
        <p className="mt-0.5 text-sm text-muted">
          Three proposals need attention and one category is close to its limit.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Allocated budget" value={peso(53000)} hint="Across 3 categories" />
        <StatTile label="Spent" value={peso(29800)} hint="56% of allocation" />
        <StatTile label="Awaiting your action" value="3" hint="2 proposals, 1 expense" tone="warn" />
        <StatTile label="Flagged expenses" value="1" hint="Possible duplicate receipt" tone="bad" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          title="Proposals in progress"
          className="lg:col-span-2"
          action={
            <button className="flex items-center gap-1 text-xs font-medium text-navy-600 hover:text-navy-700">
              View all <ArrowRight size={13} />
            </button>
          }
        >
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
              {PROPOSALS.map((p) => (
                <tr key={p.title} className="border-b border-line last:border-0">
                  <td className="py-2.5 pr-4 font-medium">{p.title}</td>
                  <td className="py-2.5 pr-4 text-muted">{p.org}</td>
                  <td className="tabular py-2.5 pr-4 text-muted">{p.date}</td>
                  <td className="py-2.5 text-right">
                    <StatusPill tone={p.tone}>{p.status}</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Budget by category">
          <div className="space-y-4">
            {CATEGORIES.map((c) => {
              const pct = Math.round((c.used / c.total) * 100)
              return (
                <div key={c.name}>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-[13px] font-medium">{c.name}</span>
                    <span className="tabular text-xs text-muted">{pct}%</span>
                  </div>
                  <Meter used={c.used} total={c.total} />
                  <div className="tabular mt-1.5 text-xs text-muted">
                    {peso(c.used)} of {peso(c.total)}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-5 rounded-md border border-warn-600/20 bg-warn-50 px-3 py-2.5 text-xs text-warn-600">
            <strong className="font-semibold">Venue and Logistics</strong> is at 90% with
            six weeks left in the semester.
          </div>
        </Card>
      </div>
    </div>
  )
}
