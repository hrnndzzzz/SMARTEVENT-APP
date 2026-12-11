import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Minus, AlertTriangle } from 'lucide-react'
import { api } from '../api/client'
import { useQuery } from '../api/useQuery'
import type { FinancialReport, ReportPeriod, Semester } from '../api/types'
import { FUND_SOURCE_LABEL } from '../api/types'
import { EVENT_STATUS } from '../lib/derive'
import TrendChart from '../components/TrendChart'
import {
  Card, PageHead, Segmented, StatTile, StatusPill, Meter, Table, TR,
  Skeleton, ErrorNote, Empty, peso, shortDate,
} from '../components/ui'

/* The consolidated financial report, straight from /reports/financial --
   every total, the per-event rollup and the ledger are the backend's own
   figures, not re-added here. School-year and semester periods require a
   school_year (and semester) or the endpoint answers 422, so those controls
   appear with the period that needs them. */

const PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: 'weekly', label: 'Week' },
  { value: 'monthly', label: 'Month' },
  { value: 'semester', label: 'Semester' },
  { value: 'school_year', label: 'School year' },
]

const SEMESTERS: Semester[] = ['1st', '2nd', 'summer']

export default function Reports() {
  const [period, setPeriod] = useState<ReportPeriod>('monthly')
  const [year, setYear] = useState<string | null>(null)
  const [semester, setSemester] = useState<Semester>('1st')

  const years = useQuery(() => api.get<string[]>('/events/school-years'), [])
  // Fall back to the newest year on offer, so switching to an academic
  // period does not need two clicks before anything loads.
  const activeYear = year ?? years.data?.[years.data.length - 1] ?? null
  const needsYear = period === 'school_year' || period === 'semester'
  const ready = !needsYear || !!activeYear

  const q = useQuery(() => {
    if (!ready) return Promise.resolve(null)
    const p = new URLSearchParams({ period })
    if (needsYear && activeYear) p.set('school_year', activeYear)
    if (period === 'semester') p.set('semester', semester)
    return api.get<FinancialReport>(`/reports/financial?${p}`)
  }, [period, activeYear, semester, ready])

  const r = q.data
  const delta = useMemo(() => {
    if (!r?.previous) return null
    const was = r.previous.net_balance
    const now = r.net_balance
    return { diff: now - was, was }
  }, [r])

  const head = (
    <PageHead
      title="Reports"
      hint={r ? describe(r) : 'Income, spending and balance over a period.'}
      action={
        <div className="flex items-center gap-2">
          {period === 'semester' && (
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value as Semester)}
              aria-label="Semester"
              className="h-9 rounded-md border border-line bg-surface px-2.5 text-[13px] outline-none focus:border-navy-500"
            >
              {SEMESTERS.map((s) => <option key={s} value={s}>{s} semester</option>)}
            </select>
          )}
          {needsYear && (
            <select
              value={activeYear ?? ''}
              onChange={(e) => setYear(e.target.value)}
              aria-label="School year"
              className="h-9 rounded-md border border-line bg-surface px-2.5 text-[13px] outline-none focus:border-navy-500"
            >
              {(years.data ?? []).map((y) => <option key={y} value={y}>{y}</option>)}
              {!years.data?.length && <option value="">No school years recorded</option>}
            </select>
          )}
          <Segmented name="Period" value={period} onChange={setPeriod} options={PERIODS} />
        </div>
      }
    />
  )

  if (needsYear && years.data && years.data.length === 0) {
    return (
      <div className="space-y-5">
        {head}
        <Card>
          <Empty>
            No event carries a school year yet, so there is nothing to report on by year or semester.
            The weekly and monthly views work from dates and still apply.
          </Empty>
        </Card>
      </div>
    )
  }

  if (q.loading || years.loading || !ready) {
    return (
      <div className="space-y-5">
        {head}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-[10px] border border-line bg-surface" />
          ))}
        </div>
        <Card title="Income and expenses"><Skeleton rows={6} /></Card>
      </div>
    )
  }

  if (q.error || !r) {
    return (
      <div className="space-y-5">
        {head}
        <ErrorNote message={q.error ?? 'Something went wrong.'} onRetry={q.reload} />
      </div>
    )
  }

  const spentPct = r.total_allocated_budget > 0
    ? Math.round((r.total_spent_to_date / r.total_allocated_budget) * 100)
    : 0

  return (
    <div className="space-y-5">
      {head}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Income" value={peso(r.total_income)} hint={incomeHint(r)} tone="ok" />
        <StatTile
          label="Expenses"
          value={peso(r.total_expenses)}
          hint={r.unassigned_expense_total > 0
            ? `${peso(r.unassigned_expense_total)} against no event`
            : 'All against an event'}
        />
        <StatTile
          label="Net balance"
          value={peso(r.net_balance)}
          hint={delta ? `${delta.diff >= 0 ? 'Up' : 'Down'} ${peso(Math.abs(delta.diff))} on the period before` : 'No earlier period to compare'}
          tone={r.net_balance < 0 ? 'bad' : r.net_balance > 0 ? 'ok' : 'neutral'}
        />
        <StatTile
          label="Budget used"
          value={r.total_allocated_budget > 0 ? `${spentPct}%` : '—'}
          hint={r.total_allocated_budget > 0
            ? `${peso(r.total_spent_to_date)} of ${peso(r.total_allocated_budget)}, approved events only`
            : 'No budget allocated'}
          tone={spentPct >= 90 ? 'bad' : spentPct >= 75 ? 'warn' : 'neutral'}
        />
      </div>

      {r.withheld_income_count > 0 && (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-warn-600/20 bg-warn-50 px-4 py-3 text-[13px] text-warn-600">
          <AlertTriangle size={16} className="mt-px shrink-0" />
          <p>
            <strong className="font-semibold">
              {peso(r.withheld_income_total)} across {r.withheld_income_count}{' '}
              {r.withheld_income_count === 1 ? 'record' : 'records'}
            </strong>{' '}
            is withheld pending a receipt decision, and is not counted in the totals above.
          </p>
        </div>
      )}

      <Card title="Income and expenses">
        <TrendChart data={r.trend} />
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Where income came from">
          {r.income_by_source.length === 0 ? (
            <Empty>No income in this period.</Empty>
          ) : (
            <Table head={['Source', 'Type', 'Records', 'Amount']}>
              {[...r.income_by_source].sort((a, b) => b.total_income - a.total_income).map((s) => (
                <TR key={`${s.source_type}-${s.source}`}>
                  <td className="max-w-[180px] truncate py-2.5 pr-4 font-medium" title={s.source}>{s.source}</td>
                  <td className="py-2.5 pr-4 text-muted">{FUND_SOURCE_LABEL[s.source_type]}</td>
                  <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{s.income_count}</td>
                  <td className="tabular whitespace-nowrap py-2.5 text-right font-medium">{peso(s.total_income)}</td>
                </TR>
              ))}
            </Table>
          )}
          {r.general_income_total > 0 && (
            <p className="mt-4 text-xs text-muted">
              Includes {peso(r.general_income_total)} recorded against no event, such as membership dues.
            </p>
          )}
        </Card>

        <Card title="Where it was spent">
          {r.expenses_by_category.length === 0 ? (
            <Empty>No expenses in this period.</Empty>
          ) : (
            <div className="space-y-4">
              {[...r.expenses_by_category].sort((a, b) => b.total_expenses - a.total_expenses).map((c) => (
                <div key={c.category_id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-medium">{c.category_name}</span>
                    <span className="tabular shrink-0 text-xs text-muted">{peso(c.total_expenses)}</span>
                  </div>
                  <Meter used={c.total_expenses} total={r.total_expenses} />
                  <div className="tabular mt-1.5 text-xs text-muted">
                    {c.expense_count} {c.expense_count === 1 ? 'expense' : 'expenses'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title={`Events (${r.events.length})`}>
        {r.events.length === 0 ? (
          <Empty>No events fall in this period.</Empty>
        ) : (
          <Table head={['Event', 'Date', 'Income', 'Expenses', 'Net', 'Status']}>
            {[...r.events].sort((a, b) => a.net_balance - b.net_balance).map((e) => (
              <TR key={e.event_id}>
                <td className="max-w-[240px] py-2.5 pr-4">
                  <span className="block truncate font-medium" title={e.title}>{e.title}</span>
                  {e.allocated_budget > 0 && (
                    <span className="tabular mt-0.5 block text-xs text-muted">
                      {peso(e.spent_to_date)} of {peso(e.allocated_budget)} budget
                    </span>
                  )}
                </td>
                <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(e.event_date)}</td>
                <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{peso(e.total_income)}</td>
                <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{peso(e.total_expenses)}</td>
                <td className={`tabular py-2.5 pr-4 font-medium ${e.net_balance < 0 ? 'text-bad-600' : ''}`}>
                  {peso(e.net_balance)}
                </td>
                <td className="py-2.5 text-right">
                  {e.status
                    ? <StatusPill tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</StatusPill>
                    : <span className="text-xs text-muted">—</span>}
                </td>
              </TR>
            ))}
          </Table>
        )}
      </Card>

      <Card title={`Ledger (${r.ledger.length})`}>
        {r.ledger.length === 0 ? (
          <Empty>Nothing recorded in this period.</Empty>
        ) : (
          <Table head={['Date', 'Description', 'Event', 'Label', 'Amount']}>
            {r.ledger.map((l, i) => (
              <TR key={`${l.occurred_on}-${l.kind}-${i}`}>
                <td className="tabular whitespace-nowrap py-2.5 pr-4 text-muted">{shortDate(l.occurred_on)}</td>
                <td className="max-w-[260px] py-2.5 pr-4">
                  <div className="flex items-center gap-1.5">
                    {l.kind === 'income'
                      ? <ArrowUp size={12} className="shrink-0 text-ok-600" aria-label="Income" />
                      : <ArrowDown size={12} className="shrink-0 text-muted" aria-label="Expense" />}
                    <span className="truncate font-medium" title={l.description}>{l.description}</span>
                    {l.flagged && <AlertTriangle size={12} className="shrink-0 text-bad-600" aria-label="Flagged" />}
                    {!l.counted && (
                      <span title="Withheld pending a receipt decision; not counted in the totals">
                        <StatusPill tone="warn"><Minus size={9} className="mr-0.5" />Not counted</StatusPill>
                      </span>
                    )}
                  </div>
                </td>
                <td className="max-w-[150px] truncate py-2.5 pr-4 text-muted">{l.event_title ?? 'General fund'}</td>
                <td className="max-w-[140px] truncate py-2.5 pr-4 text-muted">
                  {l.source_type ? FUND_SOURCE_LABEL[l.source_type] : l.label}
                </td>
                <td className={`tabular py-2.5 text-right font-medium ${l.counted ? '' : 'text-muted line-through'}`}>
                  {l.kind === 'income' ? '+' : '−'}{peso(l.amount)}
                </td>
              </TR>
            ))}
          </Table>
        )}
      </Card>
    </div>
  )
}

function describe(r: FinancialReport): string {
  const window =
    r.period === 'school_year' ? `School year ${r.school_year}`
    : r.period === 'semester' ? `${r.semester} semester, ${r.school_year}`
    : r.start_date && r.end_date ? `${shortDate(r.start_date)} to ${shortDate(r.end_date)}`
    : r.period === 'weekly' ? 'This week' : 'This month'
  return `${window} · ${r.events.length} ${r.events.length === 1 ? 'event' : 'events'}`
}

function incomeHint(r: FinancialReport): string {
  const n = r.income_by_source.length
  if (!n) return 'Nothing recorded'
  return `From ${n} ${n === 1 ? 'source' : 'sources'}`
}
