import { useEffect, useRef, type ReactNode } from 'react'

/* Shared surfaces. Everything in the app sits on one of these so screens
   stop inventing their own padding, borders and shadows — the same reason
   AppLayout exists in the mobile app. */

export function Card({
  title, action, children, className = '',
}: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    /* min-w-0 is load-bearing. A grid or flex item is min-width:auto by
       default, so a card holding a wide table is sized by the table and
       the Table's own overflow-x-auto never engages -- the card grows past
       the page instead of scrolling inside it. Only shows up narrow. */
    <section className={`min-w-0 rounded-[10px] border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
      {/* Title and control stack on a phone. Side by side they left the
          control a hundred-odd pixels, which clipped it against the card
          edge rather than shrinking it. */}
      {title && (
        <header className="flex flex-col gap-2.5 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <h2 className="shrink-0 text-[13px] font-semibold tracking-tight">{title}</h2>
          {action && <div className="min-w-0 max-w-full">{action}</div>}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function StatTile({
  label, value, hint, tone = 'neutral',
}: {
  label: string
  value: string
  hint?: string
  tone?: 'neutral' | 'ok' | 'warn' | 'bad'
}) {
  const valueTone = {
    neutral: 'text-ink',
    ok: 'text-ok-600',
    warn: 'text-warn-600',
    bad: 'text-bad-600',
  }[tone]

  return (
    <div className="rounded-[10px] border border-line bg-surface px-4 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:px-5">
      <div className="text-[12px] text-muted sm:text-[13px]">{label}</div>
      {/* Peso amounts run long — ₱103,000.00 overflowed a two-up card at
          26px. Scaled by width rather than truncated: a clipped figure on a
          money screen is worse than a smaller one. The 18px step is for the
          two-up phone column, which is narrower again. */}
      <div className={`tabular mt-1.5 text-[18px] leading-none font-semibold tracking-tight sm:text-[21px] xl:text-[25px] ${valueTone}`}>
        {value}
      </div>
      {hint && <div className="mt-1.5 text-xs text-muted">{hint}</div>}
    </div>
  )
}

/** A tile in the dashboard's top strip: narrow, many across, one line of
    figure. Distinct from StatTile, which is the wider two-or-four-up card
    the other screens use — this one trades room for breadth, so the whole
    picture fits above the fold.

    `highlight` is for the single figure the screen is actually about. One
    per strip; a second one and neither reads as the answer. */
export function MiniStat({
  label, value, hint, highlight = false,
}: { label: string; value: string; hint?: string; highlight?: boolean }) {
  return (
    <div
      className={[
        'min-w-0 rounded-[10px] border px-3.5 py-3',
        highlight ? 'border-accent-400/40 bg-accent-50' : 'border-line bg-surface',
      ].join(' ')}
    >
      <div className="truncate text-[11px] leading-tight text-muted">{label}</div>
      {/* Steps down on a phone for the same reason StatTile does: two-up on
          a 375px screen leaves about 130px, and ₱103,000.00 at 22px wants
          145. truncate stays as the backstop, but a budget figure reading
          "₱103,000…" is the failure, not the guard against it. */}
      <div
        className={`tabular mt-2 truncate text-[18px] leading-none font-semibold tracking-tight sm:text-[22px] ${
          highlight ? 'text-accent-600' : 'text-ink'
        }`}
      >
        {value}
      </div>
      {hint && <div className="mt-1.5 truncate text-[11px] leading-tight text-muted">{hint}</div>}
    </div>
  )
}

const PILL = {
  ok:      'bg-ok-50 text-ok-600',
  warn:    'bg-warn-50 text-warn-600',
  bad:     'bg-bad-50 text-bad-600',
  neutral: 'bg-navy-50 text-navy-600',
} as const

export function StatusPill({ tone = 'neutral', children }: { tone?: keyof typeof PILL; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium ${PILL[tone]}`}>
      {children}
    </span>
  )
}

/** A budget / usage bar. Turns amber past 75% and red past 90% — the bar
    carries the same meaning as the pills, so a glance is enough. */
export function Meter({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0
  const tone = pct >= 90 ? 'bg-bad-600' : pct >= 75 ? 'bg-warn-600' : 'bg-navy-600'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={Math.round(pct)}>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export const peso = (n: number) =>
  '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* The three states a screen reading live data must handle. Having them here
   means no screen quietly renders an empty table when the real answer was
   "the request failed" — the mistake the mobile app made on slow networks. */

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 animate-pulse rounded bg-canvas" />
      ))}
    </div>
  )
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-md border border-bad-600/20 bg-bad-50 px-3.5 py-3 text-[13px] text-bad-600">
      <p>{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-2 text-xs font-semibold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-[13px] text-muted">{children}</p>
}

/** Short, unambiguous dates. "9 Oct 2026" cannot be misread the way
    09/10/2026 can, which matters on a page about money. */
export const shortDate = (iso: string | null) =>
  iso
    ? new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-PH', {
        day: 'numeric', month: 'short', year: 'numeric',
      })
    : '—'

/** The filter control used across Events, Inventory and Reports. Rendered
    as real radios so arrow keys and screen readers work, which a row of
    buttons does not give you. */
export function Segmented<T extends string>({
  value, onChange, options, name,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; count?: number }[]
  name: string
}) {
  /* Keep the chosen option in view. Once the row scrolls, the selected
     one can sit off the right edge, and a filter bar that does not show
     what it is filtering by is worse than one that wraps. 'nearest' moves
     nothing when it is already visible, so this is inert on a wide
     screen. */
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    row.current
      ?.querySelector('[aria-checked="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [value])

  return (
    /* Scrolls rather than wraps when the options outrun the width: six
       filters do not fit a phone, and a wrapped segmented control stops
       reading as one control. */
    <div
      ref={row}
      role="radiogroup"
      aria-label={name}
      className="flex items-center gap-0.5 overflow-x-auto rounded-md bg-canvas p-0.5"
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              on ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(16,24,40,0.06)]' : 'text-muted hover:text-ink'
            }`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`tabular text-[11px] ${on ? 'text-muted' : 'text-muted/70'}`}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** The line under the page's name, plus whatever control the page owns.

    No heading of its own: the shell's top bar carries the page name now,
    and a second <h1> saying the same word is a duplicate on screen and the
    wrong document outline for anything reading the page aloud. */
export function PageHead({ hint, action }: { hint?: string; action?: ReactNode }) {
  if (!hint && !action) return null
  return (
    <div className="-mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <p className="text-[13px] text-muted">{hint ?? ''}</p>
      {action && <div className="min-w-0 max-w-full">{action}</div>}
    </div>
  )
}

/** Table scaffolding, so every screen's columns line up and scroll the
    same way on a narrow window. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            {head.map((h, i) => (
              <th key={h} className={`pb-2 font-medium ${i === head.length - 1 ? 'text-right' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export const TR = ({ children }: { children: ReactNode }) => (
  <tr className="border-b border-line last:border-0">{children}</tr>
)
