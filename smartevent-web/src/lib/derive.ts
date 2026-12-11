import type { Role } from '../auth/AuthContext'
import type { Category, Expense, EventSummary, EventStatus } from '../api/types'

/* Figures that more than one screen shows. The dashboard and the Money
   section must never disagree about what "spent" means, so the arithmetic
   lives here once instead of in each page. */

export const EVENT_STATUS: Record<EventStatus, { label: string; tone: 'ok' | 'warn' | 'bad' | 'neutral' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'With adviser', tone: 'warn' },
  pending_adviser: { label: 'With adviser', tone: 'warn' },
  pending_admin: { label: 'With Dean', tone: 'warn' },
  pending_institutional_review: { label: 'With SDS', tone: 'warn' },
  approved: { label: 'Approved', tone: 'ok' },
  rejected: { label: 'Rejected', tone: 'bad' },
  completed: { label: 'Completed', tone: 'ok' },
}

/** Statuses still moving through the approval chain — what "in progress"
    means on the dashboard. Approved and completed events are done; drafts
    have not been sent anywhere yet. */
const IN_PROGRESS: EventStatus[] = ['pending', 'pending_adviser', 'pending_admin', 'pending_institutional_review']

export const isInProgress = (s: EventStatus) => IN_PROGRESS.includes(s)

/** Spend comes from remaining_budget, which the backend decrements as
    expenses are approved. Summing expenses here would count pending rows
    the budget has not actually committed to yet. */
export function budgetTotals(categories: Category[]) {
  const allocated = categories.reduce((s, c) => s + c.allocated_budget, 0)
  const remaining = categories.reduce((s, c) => s + c.remaining_budget, 0)
  const spent = allocated - remaining
  return {
    allocated,
    remaining,
    spent,
    pct: allocated > 0 ? Math.round((spent / allocated) * 100) : 0,
  }
}

export const meterTone = (pct: number): 'bad' | 'warn' | 'neutral' =>
  pct >= 90 ? 'bad' : pct >= 75 ? 'warn' : 'neutral'

/** What this person actually has to do, which differs by role:

    - advisers approve events pending their review, and expenses
    - admins (Deans) approve events that have passed the adviser, and expenses
    - officers do not approve anything; their queue is their own work that
      came back to them — drafts not yet sent, and rejections to fix

    Mirrors the role gates in routers/events.py and routers/expenses.py.
    Nobody may review their own submission (assert_not_self_review), so the
    reviewer counts exclude rows this user recorded. */
export function awaitingAction(
  role: Role,
  userId: string,
  events: EventSummary[],
  expenses: Expense[],
): { count: number; hint: string } {
  if (role === 'adviser' || role === 'admin' || role === 'super_admin') {
    const stages: EventStatus[] =
      role === 'admin' ? ['pending_admin'] : role === 'adviser' ? ['pending', 'pending_adviser'] : IN_PROGRESS
    const ev = events.filter((e) => stages.includes(e.status) && e.proposed_by !== userId)
    const ex = expenses.filter((e) => e.status === 'pending' && e.recorded_by !== userId)
    return { count: ev.length + ex.length, hint: queueHint(ev.length, 'proposal', ex.length, 'expense') }
  }

  // The SDS Office proposes nothing, so the officer branch below would
  // always read 0 for it. What waits on the SDS Office is the institutional
  // review stage, which is the only stage it acts on.
  if (role === 'sds_staff') {
    const ev = events.filter((e) => e.status === 'pending_institutional_review')
    return { count: ev.length, hint: queueHint(ev.length, 'proposal', 0, '') }
  }

  const drafts = events.filter((e) => e.status === 'draft' && e.proposed_by === userId)
  const sentBack = events.filter((e) => e.status === 'rejected' && e.proposed_by === userId)
  return { count: drafts.length + sentBack.length, hint: queueHint(drafts.length, 'draft', sentBack.length, 'to revise') }
}

function queueHint(a: number, aWord: string, b: number, bWord: string): string {
  const parts: string[] = []
  if (a) parts.push(`${a} ${aWord}${a === 1 || aWord.startsWith('to ') ? '' : 's'}`)
  if (b) parts.push(`${b} ${bWord}${b === 1 || bWord.startsWith('to ') ? '' : 's'}`)
  return parts.length ? parts.join(', ') : 'Nothing waiting on you'
}
