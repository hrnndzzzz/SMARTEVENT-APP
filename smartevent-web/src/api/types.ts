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
  /** Named by the API, because only admins may read /organizations. Null
      only when the event belongs to no organization. */
  organization_name: string | null
  department_id: string | null
  /** Who proposed it. Needed to exclude a reviewer's own submissions from
      their queue — the backend refuses self-review. */
  proposed_by: string
  school_year: string | null
  semester: '1st' | '2nd' | 'summer' | null
  event_scope: 'departmental' | 'organizational' | null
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

export type Semester = '1st' | '2nd' | 'summer'
export type EventScope = 'departmental' | 'organizational'

export interface InventoryItem {
  id: string
  department_id: string | null
  organization_id: string | null
  event_id: string | null
  item_name: string
  description: string | null
  quantity: number
  unit: string
  low_stock_threshold: number
  location: string | null
  /** Created by a receipt scan and not yet confirmed by a person. */
  is_draft: boolean
  created_at: string
  updated_at: string
}

export interface ProposalLetter {
  id: string
  event_id: string
  title: string
  document_url: string
  submitted_by: string
  created_at: string
}

/* ---- /reports/financial ---- */

export type ReportPeriod = 'weekly' | 'monthly' | 'school_year' | 'semester'

export interface FinancialEventSummary {
  event_id: string
  title: string
  school_year: string | null
  semester: Semester | null
  event_scope: EventScope | null
  income_count: number
  expense_count: number
  total_income: number
  total_expenses: number
  net_balance: number
  withheld_income_total: number
  withheld_income_count: number
  status: EventStatus | null
  event_date: string | null
  allocated_budget: number
  spent_to_date: number
}

export interface CategorySpend {
  category_id: string
  category_name: string
  expense_count: number
  total_expenses: number
}

export interface IncomeSourceSummary {
  source_type: FundSource
  source: string
  income_count: number
  total_income: number
}

export interface TrendPoint {
  /** YYYY-MM-DD for weekly and monthly, YYYY-MM for academic periods. */
  bucket: string
  total_income: number
  total_expenses: number
}

export interface LedgerEntry {
  occurred_on: string
  kind: 'income' | 'expense'
  event_id: string | null
  event_title: string | null
  label: string
  source_type: FundSource | null
  description: string
  amount: number
  /** False for income withheld pending a receipt decision — shown, but not
      counted in the totals. */
  counted: boolean
  flagged: boolean
}

export interface PeriodTotals {
  start_date: string | null
  end_date: string | null
  school_year: string | null
  semester: Semester | null
  total_income: number
  total_expenses: number
  net_balance: number
}

export interface FinancialReport {
  period: ReportPeriod
  start_date: string | null
  end_date: string | null
  school_year: string | null
  semester: Semester | null
  event_scope: EventScope | null
  total_income: number
  total_expenses: number
  unassigned_expense_total: number
  net_balance: number
  events: FinancialEventSummary[]
  income_by_source: IncomeSourceSummary[]
  withheld_income_total: number
  withheld_income_count: number
  general_income_total: number
  total_allocated_budget: number
  total_spent_to_date: number
  expenses_by_category: CategorySpend[]
  trend: TrendPoint[]
  ledger: LedgerEntry[]
  previous: PeriodTotals | null
}
