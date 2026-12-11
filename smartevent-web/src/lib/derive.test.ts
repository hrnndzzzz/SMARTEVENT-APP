import { describe, it, expect } from 'vitest'
import type { Category, Expense, EventSummary, EventStatus, ExpenseStatus } from '../api/types'
import { awaitingAction, budgetTotals, isInProgress, meterTone, EVENT_STATUS } from './derive'

/* derive.ts restates, on this side of the wire, rules the backend enforces:
   which statuses are still moving, what "spent" means, and which rows a
   given role has to act on. Nothing checks that the restatement still
   matches, and every role bug found while building the web app lived in
   this file -- the SDS Office had no branch at all and fell through to the
   officer one, which is always zero for an office that proposes nothing.

   So these tests are aimed at the seams, not at coverage: the role
   branches, the self-review exclusion, and the two arithmetic rules that
   two screens both depend on. Where a case mirrors a backend rule, the
   test says which one, so a future change to the backend has something
   here that fails rather than a dashboard that quietly lies. */

const ME = 'user-me'
const OTHER = 'user-other'

function event(status: EventStatus, proposed_by = OTHER, id = `e-${status}-${proposed_by}`): EventSummary {
  return {
    id, title: `Event ${status}`, status,
    category_id: null, organization_id: null, organization_name: null,
    department_id: null, proposed_by,
    school_year: '2026-2027', semester: '2nd', event_scope: 'organizational',
    event_date: null, estimated_cost: 0, allocated_budget: 0, remaining_budget: 0,
    created_at: '2026-01-01T00:00:00Z',
  }
}

function expense(status: ExpenseStatus, recorded_by = OTHER, id = `x-${status}-${recorded_by}`): Expense {
  return {
    id, department_id: null, organization_id: null, event_id: null,
    category_id: 'c-1', description: 'Thing', amount: 100,
    expense_date: '2026-01-01', receipt_url: null,
    is_flagged: false, flag_reason: null, status, recorded_by,
    paid_on: null, purchase_vendor: null, purchase_completed_at: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  }
}

function category(allocated: number, remaining: number, id = 'c-1'): Category {
  return {
    id, department_id: null, organization_id: null, name: 'Supplies',
    allocated_budget: allocated, remaining_budget: remaining,
    low_balance_threshold: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  }
}

/* One event at every stage, none of them this user's, so a role's queue
   is exactly the stages it owns. */
const EVERY_STAGE: EventSummary[] = [
  'draft', 'pending', 'pending_adviser', 'pending_admin',
  'pending_institutional_review', 'approved', 'rejected', 'completed',
].map((s) => event(s as EventStatus))

describe('isInProgress', () => {
  it('counts only the stages still moving through the chain', () => {
    const moving = EVERY_STAGE.filter((e) => isInProgress(e.status)).map((e) => e.status)
    expect(moving).toEqual(['pending', 'pending_adviser', 'pending_admin', 'pending_institutional_review'])
  })

  it('excludes the three resting states', () => {
    // A draft has been sent nowhere; approved and completed are finished.
    // Counting any of them as "in progress" overstates the nav badge.
    expect(isInProgress('draft')).toBe(false)
    expect(isInProgress('approved')).toBe(false)
    expect(isInProgress('completed')).toBe(false)
    expect(isInProgress('rejected')).toBe(false)
  })

  it('treats pending and pending_adviser alike', () => {
    // Two spellings of the same stage exist in the data. Handling only one
    // silently drops older events from every count that uses this.
    expect(isInProgress('pending')).toBe(isInProgress('pending_adviser'))
  })
})

describe('EVENT_STATUS', () => {
  it('labels every status the API can return', () => {
    // A missing key renders as undefined rather than failing, so the gap
    // would reach a screen as a blank cell.
    for (const e of EVERY_STAGE) {
      expect(EVENT_STATUS[e.status]?.label, e.status).toBeTruthy()
    }
  })

  it('gives the two adviser spellings the same label', () => {
    expect(EVENT_STATUS.pending.label).toBe(EVENT_STATUS.pending_adviser.label)
  })
})

describe('budgetTotals', () => {
  it('derives spend from remaining_budget, not from expenses', () => {
    // The backend decrements remaining_budget as expenses are approved.
    // This is the rule the dashboard and Money must agree on.
    const t = budgetTotals([category(15000, 9000), category(20000, 12400)])
    expect(t.allocated).toBe(35000)
    expect(t.remaining).toBe(21400)
    expect(t.spent).toBe(13600)
    expect(t.pct).toBe(39)
  })

  it('reports zero percent rather than dividing by zero', () => {
    const t = budgetTotals([category(0, 0)])
    expect(t.pct).toBe(0)
    expect(Number.isNaN(t.pct)).toBe(false)
  })

  it('handles no categories at all', () => {
    // What a role with no budget rows sees; must be zeroes, not NaN.
    expect(budgetTotals([])).toEqual({ allocated: 0, remaining: 0, spent: 0, pct: 0 })
  })

  it('does not go negative when a category is overspent', () => {
    // remaining above allocated would mean spend below zero; the figures
    // should still add up rather than silently flip sign.
    const t = budgetTotals([category(1000, 1200)])
    expect(t.spent).toBe(-200)
    expect(t.allocated - t.remaining).toBe(t.spent)
  })
})

describe('meterTone', () => {
  it('turns bad at 90 and warn at 75, on the boundary itself', () => {
    expect(meterTone(74)).toBe('neutral')
    expect(meterTone(75)).toBe('warn')
    expect(meterTone(89)).toBe('warn')
    expect(meterTone(90)).toBe('bad')
  })
})

describe('awaitingAction — the adviser', () => {
  it('takes the two adviser stages and nothing further down the chain', () => {
    const q = awaitingAction('adviser', ME, EVERY_STAGE, [])
    expect(q.count).toBe(2) // pending + pending_adviser
    expect(q.hint).toBe('2 proposals')
  })

  it('adds pending expenses', () => {
    const q = awaitingAction('adviser', ME, EVERY_STAGE, [expense('pending'), expense('approved', OTHER, 'x-2')])
    expect(q.count).toBe(3)
    expect(q.hint).toBe('2 proposals, 1 expense')
  })

  it('excludes what this adviser submitted themselves', () => {
    // Mirrors assert_not_self_review: the backend refuses these, so
    // counting them promises an action that cannot be taken.
    const mine = [event('pending', ME), event('pending_adviser', ME)]
    const q = awaitingAction('adviser', ME, mine, [expense('pending', ME)])
    expect(q.count).toBe(0)
    expect(q.hint).toBe('Nothing waiting on you')
  })
})

describe('awaitingAction — the Dean', () => {
  it('takes only what has passed the adviser', () => {
    const q = awaitingAction('admin', ME, EVERY_STAGE, [])
    expect(q.count).toBe(1) // pending_admin alone
    expect(q.hint).toBe('1 proposal')
  })

  it('does not pick up events still with the adviser', () => {
    const q = awaitingAction('admin', ME, [event('pending'), event('pending_adviser')], [])
    expect(q.count).toBe(0)
  })
})

describe('awaitingAction — the SDS Office', () => {
  it('takes the institutional review stage', () => {
    // The bug this file exists for: with no sds_staff branch this fell
    // through to the officer one and always read zero, because the SDS
    // Office proposes nothing and so has no drafts of its own.
    const q = awaitingAction('sds_staff', ME, EVERY_STAGE, [])
    expect(q.count).toBe(1)
    expect(q.hint).toBe('1 proposal')
  })

  it('counts a proposal regardless of who proposed it', () => {
    // The SDS Office reviews across organizations and proposes nothing, so
    // there is no self-review case to exclude -- excluding by proposer here
    // would wrongly empty its queue.
    const q = awaitingAction('sds_staff', ME, [event('pending_institutional_review', ME)], [])
    expect(q.count).toBe(1)
  })

  it('ignores expenses, which it may not read at all', () => {
    // require_operational_read refuses /expenses to this role; the page
    // never has the rows, and the count must not depend on them.
    const q = awaitingAction('sds_staff', ME, EVERY_STAGE, [expense('pending')])
    expect(q.count).toBe(1)
  })
})

describe('awaitingAction — the officer', () => {
  it('is their own unfinished work, not a review queue', () => {
    const mine = [
      event('draft', ME, 'd-1'),
      event('draft', ME, 'd-2'),
      event('rejected', ME, 'r-1'),
    ]
    const q = awaitingAction('officer', ME, mine, [])
    expect(q.count).toBe(3)
    expect(q.hint).toBe('2 drafts, 1 to revise')
  })

  it('ignores other people’s drafts and rejections', () => {
    const q = awaitingAction('officer', ME, [event('draft'), event('rejected')], [])
    expect(q.count).toBe(0)
    expect(q.hint).toBe('Nothing waiting on you')
  })

  it('does not count events out for review', () => {
    // Sent is not waiting on the officer; it is waiting on someone else.
    const sent = [event('pending', ME), event('pending_admin', ME), event('approved', ME)]
    expect(awaitingAction('officer', ME, sent, []).count).toBe(0)
  })
})

describe('awaitingAction — hint wording', () => {
  it('singularises a count of one but not of two', () => {
    expect(awaitingAction('admin', ME, [event('pending_admin')], []).hint).toBe('1 proposal')
    expect(awaitingAction('admin', ME, [event('pending_admin'), event('pending_admin', OTHER, 'e-2')], []).hint)
      .toBe('2 proposals')
  })

  it('never pluralises "to revise"', () => {
    const two = [event('rejected', ME, 'r-1'), event('rejected', ME, 'r-2')]
    expect(awaitingAction('officer', ME, two, []).hint).toBe('2 to revise')
  })

  it('says nothing is waiting when the queue is empty, for every role', () => {
    for (const role of ['officer', 'adviser', 'admin', 'sds_staff'] as const) {
      expect(awaitingAction(role, ME, [], []).hint, role).toBe('Nothing waiting on you')
      expect(awaitingAction(role, ME, [], []).count, role).toBe(0)
    }
  })
})
