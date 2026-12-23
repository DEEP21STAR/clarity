import { useMemo, useRef, useState } from 'react'
import { StatCard } from './StatCard'
import { useStore } from '@/lib/store'
import { haptic } from '@/lib/haptics'
import { moneyWeather, type Sky } from '@/lib/moneyWeather'
import { formatCurrency, formatShortDate, todayIso } from '@/lib/utils'

const NAME: Record<Sky, string> = { sun: 'Clear', cloud: 'Cloudy', rain: 'Rain', storm: 'Storm' }
const WHY: Record<Sky, string> = {
  sun: 'More comes in than goes out, with room to spare.',
  cloud: 'More goes out than comes in this week.',
  rain: 'It gets tight: less than half a usual week\u2019s bills left on the lowest day.',
  storm: 'The balance goes below zero.',
}
const CLOUD = 'M22 52a17 17 0 0 1 2-34 25 25 0 0 1 47-5 19 19 0 0 1 26 17 12 12 0 0 1-1 22z'

function SkyIcon({ sky }: { sky: Sky }) {
  return (
    <svg viewBox="0 0 32 28" aria-hidden="true" className="h-7 w-8">
      {(sky === 'sun' || sky === 'cloud') && <circle cx={sky === 'sun' ? 16 : 21} cy={sky === 'sun' ? 13 : 10} r={sky === 'sun' ? 7 : 6} fill="#fbbf24" />}
      {sky !== 'sun' && <path d={CLOUD} transform="translate(2 4) scale(.26)" fill={sky === 'cloud' ? '#cbd5e1' : sky === 'rain' ? '#94a3b8' : '#64748b'} />}
      {sky === 'rain' && <path d="M10 21l-2 5M17 21l-2 5M24 21l-2 5" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />}
      {sky === 'storm' && <path d="M17 17l-5 6h4l-2 5 6-7h-4z" fill="#fb7185" />}
    </svg>
  )
}

/** The next six weeks of money as weather. Slide along the sky, or pick a week, to see what is behind it. */
export function MoneyWeather() {
  const { state } = useStore()
  const today = todayIso()
  const weeks = useMemo(() => moneyWeather(state, today), [state, today])
  const [at, setAt] = useState(0)
  const drag = useRef<number | null>(null)
  const go = (i: number) => { const n = Math.max(0, Math.min(weeks.length - 1, i)); if (n !== at) { setAt(n); haptic('tap') } }
  const w = weeks[at]
  if (weeks.every((x) => x.items.length === 0 && x.setAside === 0)) return null
  const slide = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); go(Math.floor(((e.clientX - b.left) / b.width) * weeks.length)) }
  const when = (i: number) => (i === 0 ? 'This week' : i === 1 ? 'Next week' : `In ${i} weeks`)

  return (
    <StatCard label="Money Weather" glow={w.sky === 'storm' ? 'danger' : w.sky === 'rain' ? 'amber' : 'cyan'} tilt={false} tooltip="The Cash-Flow Forecast below, one week at a time: same paydays, bills and set-asides.">
      <div className="mw-sky mt-5" data-sky={w.sky} data-testid="money-sky" style={{ '--at': at / (weeks.length - 1) } as React.CSSProperties}
        onPointerDown={(e) => { if (e.button) return; drag.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); slide(e) }}
        onPointerMove={(e) => { if (drag.current === e.pointerId) slide(e) }}
        onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <div className="mw-scene" aria-hidden="true">
        <i className="mw-sun" />
        {[0, 1, 2].map((i) => <svg key={i} className={`mw-cloud mw-cloud-${i}`} viewBox="0 0 120 60" aria-hidden="true"><path d={CLOUD} /></svg>)}
        <div className="mw-rain" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-((i * 0.173) % 0.9)}s`, animationDuration: `${0.7 + ((i * 7) % 5) * 0.07}s` }} />)}</div>
        <i className="mw-flash" />
        </div>
        <div className="mw-words">
          <p className="text-sm font-medium">{when(at)}, {formatShortDate(w.start)} to {formatShortDate(w.end)}</p>
          <p className="mt-0.5 text-3xl font-bold">{NAME[w.sky]}</p>
          <p className="mt-1 text-sm">Lowest point <b className="tabular-nums">{formatCurrency(w.low)}</b> on {formatShortDate(w.lowDate)}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-6 gap-1" role="group" aria-label="Pick a week">
        {weeks.map((x, i) => (
          <button key={x.start} type="button" aria-pressed={i === at} aria-label={`${formatShortDate(x.start)}, ${when(i).toLowerCase()}: ${NAME[x.sky]}, lowest ${formatCurrency(x.low)}`} onClick={() => go(i)}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 py-1.5 text-xs transition-colors ${i === at ? 'border-cyan-300/60 bg-cyan-300/10 text-white' : 'border-transparent text-white/60 hover:bg-white/5'}`}>
            <SkyIcon sky={x.sky} /><span className="text-sm font-semibold leading-tight">{Number(x.start.slice(8))}</span>{' '}<span className="leading-tight">{formatShortDate(x.start).split(' ')[1]}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-white/75" aria-live="polite">{WHY[w.sky]}</p>
      <dl className="mt-3 text-sm">
        {w.items.map((it, i) => (
          <div key={i} className="flex justify-between gap-3 border-b border-white/10 py-2"><dt className="min-w-0 truncate text-white/75">{formatShortDate(it.date)} · {it.name}</dt><dd className={`shrink-0 tabular-nums ${it.amount > 0 ? 'text-emerald-300' : 'text-white/85'}`}>{it.amount > 0 ? '+' : ''}{formatCurrency(it.amount)}</dd></div>
        ))}
        {w.setAside > 0 && <div className="flex justify-between gap-3 border-b border-white/10 py-2"><dt className="text-white/75">Set aside for periodic bills</dt><dd className="tabular-nums text-white/85">{formatCurrency(-w.setAside)}</dd></div>}
        {w.items.length === 0 && w.setAside === 0 && <div className="py-2"><dt className="text-white/65">Nothing due and no payday.</dt></div>}
        <div className="flex justify-between gap-3 py-2 font-semibold"><dt className="text-white/85">Balance at the end of the week</dt><dd className={`tabular-nums ${w.close < 0 ? 'text-rose-300' : 'text-white'}`}>{formatCurrency(w.close)}</dd></div>
      </dl>
    </StatCard>
  )
}
