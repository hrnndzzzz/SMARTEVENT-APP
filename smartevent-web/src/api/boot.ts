import { prefetch, tokens } from './client'

/* What each screen asks for the moment it mounts.

   The sign-in gate deliberately holds rendering until /auth/me answers, so
   the app never flashes and then bounces to the login page. The cost was
   that nothing else was being fetched during that wait -- no screen had
   mounted to ask for anything. Starting the first screen's requests here
   fills the gap without giving up the gate.

   This does duplicate what each page requests, and the two can drift: a
   path changed in a page but not here simply stops being prefetched, which
   costs speed and never correctness. The strings must match the pages
   exactly, query string included, or the prefetch is silently wasted. */
const BY_ROUTE: Record<string, string[]> = {
  '/': ['/categories', '/expenses', '/events', '/organizations'],
  '/events': ['/events'],
  '/money': ['/categories', '/expenses', '/incomes?include_general=true', '/events'],
  '/inventory': ['/inventory', '/events'],
  '/reports': ['/events/school-years', '/reports/financial?period=monthly'],
  '/flagged': ['/analytics/threats', '/categories', '/events'],
  '/letters': ['/proposal-letters', '/events'],
}

export function prefetchForCurrentRoute() {
  // Only with an access token in hand. Without one the gate is going to
  // land on the login screen anyway, and firing requests that are certain
  // to 401 would just make a refresh round trip race the sign-in.
  if (!tokens.access) return
  const paths = BY_ROUTE[window.location.pathname]
  if (paths) prefetch(paths)
}
