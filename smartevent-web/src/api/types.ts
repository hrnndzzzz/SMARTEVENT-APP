/* Response shapes, transcribed from app/schemas.py. Kept in one file so a
   backend change has exactly one place to land on this side.

   Money arrives as a float, not a string — the backend coerces its Decimal
   columns on the way out, so no parsing is needed here. Everything else is
   either an ISO date string or a UUID string. */

export type ExpenseStatus = 'pending' | 'approved' | 'rejected'

export type EventStatus =
  | 'draft' | 'pending' | 'pending_adviser' | 'pending_admin'
  | 'pending_institutional_review' | 'approved' | 'rejected' | 'completed'

export type FundSource =
  | 'registration_fees' | 'sponsorship' | 'donation'
  | 'membership_dues' | 'fundraising' | 'other'

export interface Category {
  id: string
  department_id: string | null
  organization_id: string | null
  name: string
  allocated_budget: number
  /** Maintained by the backend as expenses are approved — authoritative.
      Do not recompute it by summing expenses on this side. */
  remaining_budget: number
  low_balance_threshold: number | null
  created_at: string
  updated_at: string
}

export interface Expense {
  id: string
  department_id: string | null
  organization_id: string | null
  event_id: string | null
  category_id: string
  description: string
  amount: number
  expense_date: string
  receipt_url: string | null
  is_flagged: boolean
  flag_reason: string | null
  status: ExpenseStatus
  recorded_by: string
  paid_on: string | null
  purchase_vendor: string | null
  purchase_completed_at: string | null
  created_at: string
  updated_at: string
}

export interface Income {
  id: string
  event_id: string | null
  school_year: string | null
  semester: '1st' | '2nd' | 'summer' | null
  source: string
  source_type: FundSource
  receipt_review_status: 'clear' | 'pending' | 'cleared' | 'rejected'
  purpose: string
  amount: number
  received_on: string
  created_at: string
}

/** Only the fields Money needs: enough to put a name against an expense and
    show the event's own budget line. */
export interface EventSummary {
  id: string
  title: string
  status: EventStatus
  category_id: string | null
  organization_id: string | null
  department_id: string | null
  /** Who proposed it. Needed to exclude a reviewer's own submissions from
      their queue — the backend refuses self-review. */
  proposed_by: string
  school_year: string | null
  semester: '1st' | '2nd' | 'summer' | null
  event_date: string | null
  estimated_cost: number
  allocated_budget: number
  remaining_budget: number
  created_at: string
}

export interface Organization {
  id: string
  code: string
  name: string
  department_id: string | null
}

export const FUND_SOURCE_LABEL: Record<FundSource, string> = {
  registration_fees: 'Registration fees',
  sponsorship: 'Sponsorship',
  donation: 'Donation',
  membership_dues: 'Membership dues',
  fundraising: 'Fundraising',
  other: 'Other',
}
