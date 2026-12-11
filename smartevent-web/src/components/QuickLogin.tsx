import { useState } from 'react'
import { Loader2, Zap } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../api/client'

/* The demo accounts, behind a hold on the wordmark — the same gesture the
   Flutter sign-in screen hides demo mode behind, for the same reason: it
   should be there when you want it and invisible when you do not.

   The Flutter screen draws a line worth keeping. Its offline review demo
   "talks to nothing and signs nobody in, so it is safe anywhere" and ships
   in every build; its quick logins "stay in debug". This is the second
   kind — it signs in for real, against the real API, as a real account —
   so the hold is only half of it. Three things keep it from being a back
   door:

   · It renders only when import.meta.env.DEV. A production build folds
     that constant to false and drops the component and these strings.
   · It holds no passwords. They come from .env.local, which git ignores
     (`.env.*`) and which only exists where somebody ran the seed script.
     No file, no buttons.
   · It signs in through the ordinary /auth/login, exactly as the form
     does. There is no bypass: the account must exist, the password must
     be right, and the backend treats the request like any other.

   The passwords change every time the seed or --show runs. Reading them
   from the file the script writes is what keeps this working instead of
   rotting the first time anybody reseeds. */

type Demo = { role: string; label: string; email: string; password: string | undefined }

const DOMAIN = 'demo.smartevent.date'

const ACCOUNTS: Demo[] = [
  { role: 'officer',   label: 'Officer', email: `demo.officer@${DOMAIN}`,   password: import.meta.env.VITE_DEMO_OFFICER },
  { role: 'adviser',   label: 'Adviser', email: `demo.adviser@${DOMAIN}`,   password: import.meta.env.VITE_DEMO_ADVISER },
  { role: 'admin',     label: 'Dean',    email: `demo.admin@${DOMAIN}`,     password: import.meta.env.VITE_DEMO_ADMIN },
  { role: 'sds_staff', label: 'SDS',     email: `demo.sds_staff@${DOMAIN}`, password: import.meta.env.VITE_DEMO_SDS_STAFF },
]

export default function QuickLogin({ open }: { open: boolean }) {
  const { signIn } = useAuth()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!import.meta.env.DEV || !open) return null

  const available = ACCOUNTS.filter((a) => a.password)

  async function go(account: Demo) {
    setError(null)
    setBusy(account.role)
    try {
      await signIn(account.email, account.password!)
    } catch (err) {
      // Almost always a stale file: --show reissues every password, so the
      // one on disk stops working the moment anybody runs it again.
      setError(
        err instanceof ApiError && err.status === 401
          ? `${account.label} password is out of date — reseed to refresh it.`
          : err instanceof ApiError ? err.message : 'Something went wrong.',
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-4 rounded-[10px] border border-dashed border-line bg-surface/60 p-4">
      <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
        <Zap size={12} strokeWidth={2.2} />
        Demo accounts · development only
      </div>

      {error && (
        <p role="alert" className="mb-2.5 text-[12px] text-bad-600">{error}</p>
      )}

      <div className="grid grid-cols-4 gap-1.5">
        {available.map((a) => (
          <button
            key={a.role}
            type="button"
            onClick={() => { void go(a) }}
            disabled={busy !== null}
            title={a.email}
            className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-line text-[12px] font-medium transition-colors hover:border-navy-500 hover:text-navy-600 disabled:opacity-50"
          >
            {busy === a.role ? <Loader2 size={12} className="animate-spin" /> : a.label}
          </button>
        ))}
      </div>

      {available.length === 0 && (
        <p className="text-[12px] text-muted">
          No demo passwords on this machine. Run{' '}
          <code className="rounded bg-canvas px-1">python -m scripts.seed_demo_org</code> to write them.
        </p>
      )}
      {available.length > 0 && available.length < ACCOUNTS.length && (
        <p className="mt-2 text-[11px] text-muted">
          {ACCOUNTS.length - available.length} missing from .env.local — reseed to add them.
        </p>
      )}
    </div>
  )
}
