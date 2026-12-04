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
