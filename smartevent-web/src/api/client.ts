/* The one place that talks to FastAPI.

   Base URL is /api in development, which Vite proxies to 127.0.0.1:8000 so
   the browser stays on one origin and no CORS entry is needed. A deployed
   build sets VITE_API_BASE_URL to https://api.smartevent.date — which will
   need that origin added to ALLOWED_ORIGINS on Render before it works. */

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

const ACCESS = 'se.access'
const REFRESH = 'se.refresh'

export const tokens = {
  get access() { return localStorage.getItem(ACCESS) },
  get refresh() { return localStorage.getItem(REFRESH) },
  set(access: string, refresh: string | null) {
    localStorage.setItem(ACCESS, access)
    if (refresh) localStorage.setItem(REFRESH, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS)
    localStorage.removeItem(REFRESH)
  },
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** FastAPI puts the human-readable reason in `detail`. Validation errors
    arrive as a list of objects instead, so fall back to something sane
    rather than rendering "[object Object]" at the user. */
async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json()
    const detail = body?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg)
  } catch { /* no JSON body */ }
  return res.status >= 500
    ? 'The server is unavailable. Try again in a moment.'
    : 'Something went wrong.'
}

let refreshing: Promise<boolean> | null = null

/** One refresh at a time — several 401s landing together should not fire
    several refresh calls and invalidate each other's tokens. */
async function refreshAccess(): Promise<boolean> {
  if (refreshing) return refreshing
  refreshing = (async () => {
    const refresh_token = tokens.refresh
    if (!refresh_token) return false
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token }),
    })
    if (!res.ok) { tokens.clear(); return false }
    const t = await res.json()
    tokens.set(t.access_token, t.refresh_token ?? refresh_token)
    return true
  })().finally(() => { refreshing = null })
  return refreshing
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers)
  const access = tokens.access
  if (access) headers.set('Authorization', `Bearer ${access}`)

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.')
  }

  if (res.status === 401 && retry && tokens.refresh) {
    if (await refreshAccess()) return request<T>(path, init, false)
  }
  if (!res.ok) throw new ApiError(res.status, await readError(res))
  return res.status === 204 ? (undefined as T) : res.json()
}

/* Two small maps, neither of them a cache.

   `pending` makes identical GETs that are in flight at the same moment
   share one request. In development StrictMode mounts every effect twice,
   so each screen was firing its queries twice and the two identical
   queries then queued behind each other on the same pooled connection --
   measured at 730ms for the first set and up to 1990ms for the duplicate.

   `prefetched` holds a response fetched before the UI asked for it. The
   first caller to ask for that path gets it and the entry is dropped, so
   there is no TTL to reason about, nothing goes stale, and a later
   navigation or a reload() always goes to the network. */
const pending = new Map<string, Promise<unknown>>()
const prefetched = new Map<string, Promise<unknown>>()

function get<T>(path: string): Promise<T> {
  const ready = prefetched.get(path)
  if (ready) {
    prefetched.delete(path)
    return ready as Promise<T>
  }

  const live = pending.get(path)
  if (live) return live as Promise<T>

  const p = request<T>(path)
  pending.set(path, p)
  const done = () => { if (pending.get(path) === p) pending.delete(path) }
  p.then(done, done)
  return p
}

/** Start a request now and keep its result for whoever asks first.

    The sign-in gate holds rendering until /auth/me answers -- about 580ms
    in which nothing else was being fetched, because no screen had mounted
    to ask. These run in that gap instead. A rejection is held too and
    reaches the caller normally; the extra `catch` only stops Node and the
    browser reporting it as unhandled while it sits here unclaimed. */
export function prefetch(paths: string[]) {
  for (const path of paths) {
    if (prefetched.has(path) || pending.has(path)) continue
    const p = get<unknown>(path)
    prefetched.set(path, p)
    p.catch(() => {})
  }
}

export const api = {
  get,
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
}

/** Login is the one endpoint that is not JSON: FastAPI's
    OAuth2PasswordRequestForm wants form encoding, with the email in a
    field called `username`. */
export async function login(email: string, password: string) {
  const form = new URLSearchParams({ username: email.trim(), password })
  let res: Response
  try {
    res = await fetch(`${BASE}/auth/login`, { method: 'POST', body: form })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.')
  }
  if (!res.ok) throw new ApiError(res.status, await readError(res))
  const t = await res.json()
  tokens.set(t.access_token, t.refresh_token ?? null)
  return t as { access_token: string; must_change_password: boolean; refresh_token: string | null }
}

export async function logout() {
  try { await api.post('/auth/logout') } catch { /* leaving anyway */ }
  tokens.clear()
}
