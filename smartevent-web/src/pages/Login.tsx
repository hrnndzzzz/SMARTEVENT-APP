import { useCallback, useState, type FormEvent } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../api/client'
import QuickLogin from '../components/QuickLogin'
import { useHold } from '../lib/useHold'

/* Follows the SMARTEVENT Admin Figma: a single centred column on a plain
   canvas, the wordmark above the form, one primary action. The reveal
   toggle is carried over from the mobile app, where it was added for the
   same reason — people mistype long passwords and the backend locks the
   account after five attempts. */

export default function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /* Hold the wordmark to reveal the demo accounts, the way the Flutter
     sign-in screen hides demo mode behind a hold on its heading. Nothing
     marks it: somebody who does not know it is there should not find it
     by looking, and somebody who does needs no label. */
  const [demoOpen, setDemoOpen] = useState(false)
  const hold = useHold(useCallback(() => { setDemoOpen(true) }, []))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-[380px]">
        <div className="mb-7 text-center">
          <div
            {...hold.bind}
            className={`mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-navy-600 text-base font-bold text-white transition-transform ${
              hold.holding ? 'scale-95' : ''
            }`}
          >
            SE
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            Smart<span className="text-accent-500">Event</span>
          </h1>
          <p className="mt-1 text-sm text-muted">Sign in to your account</p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-[10px] border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-bad-600/20 bg-bad-50 px-3 py-2.5 text-[13px] text-bad-600"
            >
              {error}
            </div>
          )}

          <label className="mb-1.5 block text-[13px] font-medium" htmlFor="email">
            School email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="yourname@lcup.edu.ph"
            className="mb-4 h-10 w-full rounded-md border border-line px-3 text-sm outline-none placeholder:text-muted focus:border-navy-500"
          />

          <label className="mb-1.5 block text-[13px] font-medium" htmlFor="password">
            Password
          </label>
          <div className="relative mb-5">
            <input
              id="password"
              type={reveal ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-md border border-line pl-3 pr-10 text-sm outline-none focus:border-navy-500"
            />
            <button
              type="button"
              onClick={() => setReveal((v) => !v)}
              title={reveal ? 'Hide password' : 'Show password'}
              aria-label={reveal ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded text-muted hover:bg-canvas"
            >
              {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-navy-600 text-sm font-medium text-white transition-colors hover:bg-navy-700 disabled:opacity-60"
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <QuickLogin open={demoOpen} />

        <p className="mt-5 text-center text-xs text-muted">
          2026 SMARTEVENT · College of Information Technology and Engineering
        </p>
      </div>
    </div>
  )
}
