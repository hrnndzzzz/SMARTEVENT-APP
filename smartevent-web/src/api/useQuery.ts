import { useCallback, useEffect, useState } from 'react'
import { ApiError } from './client'

/* A deliberately small replacement for TanStack Query. The app reads a
   handful of endpoints that return whole collections, so caching,
   invalidation and background refetching would be weight without benefit.
   If the data model ever grows pagination, swap this out rather than
   growing it. */

export interface QueryState<T> {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
}

export function useQuery<T>(fetcher: () => Promise<T>, deps: unknown[] = []): QueryState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [nonce, setNonce] = useState(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fetcher, deps)

  useEffect(() => {
    let live = true
    setLoading(true)
    setError(null)
    run()
      .then((d) => { if (live) setData(d) })
      .catch((e) => {
        if (!live) return
        // A 403 is a real answer, not a failure: the signed-in role may not
        // reach this data. Say so in those words rather than "went wrong".
        if (e instanceof ApiError && e.status === 403) {
          setError('Your role does not have access to this data.')
        } else {
          setError(e instanceof ApiError ? e.message : 'Something went wrong.')
        }
      })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [run, nonce])

  return { data, error, loading, reload: () => setNonce((n) => n + 1) }
}
