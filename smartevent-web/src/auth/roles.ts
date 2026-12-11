import type { Role } from './AuthContext'

/* Role predicates live outside AuthContext.tsx so that file exports only a
   component and a hook, which is what react-refresh needs to hot-replace it
   cleanly. A plain const export alongside them breaks that boundary. */

/** Roles that may see the operational sections at all. Letter-only roles
    land on a narrower app — mirrors hasOperationalAccess in the Flutter
    app so the two clients cannot drift apart on who sees what. */
export const hasOperationalAccess = (role: Role) => role !== 'sds_staff'

/** Roles that may read budgets, expenses and income. Mirrors
    FINANCIAL_ROLES plus the read-only reviewers in app/dependencies.py. */
export const hasFinancialAccess = (role: Role) => role !== 'sds_staff'

/** Roles whose /events covers the chain from the first draft onward.

    scope_event_query gives the SDS Office only events whose SAP proposal
    has reached it, so the earlier stages are not missing from its data --
    they were never in it. A funnel over that set reads "100% of drafts
    reached the Dean", which is not a finding about the approvals, only
    about what the role is allowed to see. */
export const seesWholeApprovalChain = (role: Role) => role !== 'sds_staff'
