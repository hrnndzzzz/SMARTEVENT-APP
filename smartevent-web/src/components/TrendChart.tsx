import { useState } from 'react'
import type { TrendPoint } from '../api/types'
import { peso } from './ui'

/* Income against expenses per period. Grouped bars rather than two lines:
   the question people ask of this chart is "did we take more than we spent
   in that month", which is a comparison within a bucket, and paired bars
   put the two values side by side where a line chart makes you trace.

   Both series share one axis -- never a second y-scale, which would let any
   two series be drawn to look however you like.

   The series colors are a validated pair: #3b50b8 and #f47a20 clear the
   lightness band, the chroma floor and colorblind separation (worst
   adjacent delta-E 31.9 under protanopia) against a white surface. The
   orange sits below 3:1 contrast with the surface, so identity is never
   carried by color alone here -- there is a legend, every bar has a text
   label on hover, and Reports shows the same figures as a ledger table. */

const INCOME = '#3b50b8'
const EXPENSE = '#f47a20'

const W = 720
const H = 210
const PAD = { top: 14, right: 8, bottom: 26, left: 56 }

/** Rounded top corners only: the data-end is rounded, the baseline end stays
    square so the bar reads as sitting on the axis. */
function barPath(x: number, y: number, w: number, h: number, r = 4) {
  const radius = Math.min(r, w / 2, h)
  if (h <= 0) return ''
  return `M${x},${y + h} L${x},${y + radius} Q${x},${y} ${x + radius},${y} L${x + w - radius},${y} Q${x + w},${y} ${x + w},${y + radius} L${x + w},${y + h} Z`
}

/** A round number at or above the peak, so gridlines land on readable values. */
function niceMax(v: number) {
  if (v <= 0) return 1
  const mag = 10 ** Math.floor(Math.log10(v))
  return Math.ceil(v / mag) * mag
}

const compact = (n: number) =>
  Math.abs(n) >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : Math.abs(n) >= 1_000 ? `${Math.round(n / 1_000)}k`
  : String(Math.round(n))

export default function TrendChart({ data }: { data: TrendPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)

  if (data.length === 0) {
    return <p className="py-8 text-center text-[13px] text-muted">No activity in this period.</p>
  }

  const max = niceMax(Math.max(...data.flatMap((d) => [d.total_income, d.total_expenses]), 0))
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const groupW = plotW / data.length
  // Two bars per bucket with a 2px surface gap between them, and the group
  // inset so adjacent buckets never touch.
  const barW = Math.max(3, Math.min(18, (groupW - 10) / 2 - 1))
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH
  const groupCenter = (i: number) => PAD.left + groupW * i + groupW / 2

  const ticks = [...new Set([0, 0.5, 1].map((f) => f * max).map((t) => compact(t)))]
    .map((text) => ({ text, value: [0, 0.5, 1].map((f) => f * max).find((t) => compact(t) === text)! }))
  const active = hover === null ? null : data[hover]

  return (
    <div>
      <div className="mb-3 flex items-center gap-4">
        {[
          { c: INCOME, label: 'Income' },
          { c: EXPENSE, label: 'Expenses' },
        ].map((s) => (
          <span key={s.label} className="flex items-center gap-1.5 text-xs text-muted">
            <span aria-hidden className="h-2 w-2 rounded-sm" style={{ background: s.c }} />
            {s.label}
          </span>
        ))}
        <span className="tabular ml-auto h-4 text-xs text-muted">
          {active && (
            <>
              <strong className="font-semibold text-ink">{label(active.bucket)}</strong>
              {' · '}in {peso(active.total_income)} · out {peso(active.total_expenses)}
            </>
          )}
        </span>
      </div>

      {/* Scrolls below its natural width instead of scaling down with the
          container. The viewBox scales the type along with everything else,
          so on a phone an 11px axis label was rendering at about five and
          the dates under a month of daily buckets were unreadable. Same
          answer the tables give: keep the size, move sideways. */}
      <div className="relative -mx-1 overflow-x-auto px-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[520px]"
          role="img"
          aria-label={`Income and expenses across ${data.length} periods`}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t.text}>
              <line
                x1={PAD.left} x2={W - PAD.right} y1={y(t.value)} y2={y(t.value)}
                stroke="var(--color-line)" strokeWidth={1}
              />
              <text
                x={PAD.left - 8} y={y(t.value) + 4} textAnchor="end"
                className="fill-[var(--color-muted)] text-[11px]"
              >
                {t.text}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const cx = groupCenter(i)
            return (
              <g key={`${d.bucket}-${i}`}>
                {/* A full-height hit target: the bars themselves are too thin
                    to hover reliably. */}
                <rect
                  x={PAD.left + groupW * i} y={PAD.top} width={groupW} height={plotH}
                  fill={hover === i ? 'var(--color-canvas)' : 'transparent'}
                  onMouseEnter={() => setHover(i)}
                />
                <path d={barPath(cx - barW - 1, y(d.total_income), barW, plotH + PAD.top - y(d.total_income))} fill={INCOME}>
                  <title>{`${label(d.bucket)} — income ${peso(d.total_income)}`}</title>
                </path>
                <path d={barPath(cx + 1, y(d.total_expenses), barW, plotH + PAD.top - y(d.total_expenses))} fill={EXPENSE}>
                  <title>{`${label(d.bucket)} — expenses ${peso(d.total_expenses)}`}</title>
                </path>
                {(data.length <= 8 || i % 2 === 0) && (
                  <text
                    x={cx} y={H - 8} textAnchor="middle"
                    className="fill-[var(--color-muted)] text-[11px]"
                  >
                    {label(d.bucket)}
                  </text>
                )}
              </g>
            )
          })}

          <line
            x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)}
            stroke="var(--color-line)" strokeWidth={1.5}
          />
        </svg>
      </div>
    </div>
  )
}

/** Weekly and monthly periods both bucket by DAY and arrive as YYYY-MM-DD;
    academic periods bucket by month and arrive as YYYY-MM. The shape of the
    string is therefore the whole answer -- labelling a monthly report by its
    month collapses every day in it to the same label. */
function label(bucket: string) {
  const [yy, mm, dd] = bucket.split('-')
  const month = new Date(Number(yy), Number(mm) - 1, 1).toLocaleDateString('en-PH', { month: 'short' })
  return dd ? `${Number(dd)} ${month}` : `${month} ${yy.slice(2)}`
}
