import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { useStore } from '@/lib/store'
import { buildHorizon } from '@/lib/horizon'
import { whenBooted } from '@/lib/bootSignal'
import { cn, formatCurrency, prefersReducedMotion, todayIso } from '@/lib/utils'
import { useStatusPulse } from '@/lib/useStatusPulse'
import { CountUp } from './CountUp'
import type { HorizonHandle, HorizonLabel } from './HorizonScene'

const dayName = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' })
const PX_PER_DAY = 46

/**
 * The month ahead as a lake at night. Every crystal is a real bill (its height is its size), every beam is a payday, and the balance shown is
 * the same projection as the Cash-Flow Forecast. Drag, use the slider, or press play to travel. The words and numbers never depend on the picture.
 */
export function MoneyHorizon({ headline, value, note, over }: { headline: string; value: number; note: string; over: boolean }) {
  const { state } = useStore()
  const today = todayIso()
  const days = useMemo(() => buildHorizon(state, today), [state, today])
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null), scene = useRef<HorizonHandle | null>(null), latest = useRef(days)
  latest.current = days
  const pulse = useStatusPulse(over)
  const [day, setDay] = useState(0)
  const [mode, setMode] = useState<'wait' | 'live' | 'still'>('wait')
  const [playing, setPlaying] = useState(false)
  const at = days[Math.min(day, days.length - 1)]
  const low = useMemo(() => days.reduce((m, d, i) => (d.balance < days[m].balance ? i : m), 0), [days])

  useEffect(() => {
    let off = false
    const cancel = whenBooted(() => {
      import('./HorizonScene').then(({ mountHorizon }) => {
        if (off || !host.current || !canvas.current) return
        const place = (list: HorizonLabel[]) => {
          const box = tags.current; if (!box) return
          const show = new Map<string, HorizonLabel>(), W = box.clientWidth, used: [number, number, number, number][] = []
          const top = (host.current?.querySelector('.hz-head') as HTMLElement | null), headBottom = top ? top.offsetTop + top.offsetHeight : 0, headRight = top ? top.offsetLeft + top.offsetWidth : 0
          for (const l of [...list].sort((a, b) => a.near - b.near)) {
            const el = box.querySelector<HTMLElement>(`[data-k="${CSS.escape(l.key)}"]`); if (!el) continue
            const ew = el.offsetWidth, eh = el.offsetHeight, x = Math.max(8, Math.min(W - ew - 8, l.x - ew / 2)), y = l.y - eh - 4
            if (l.x < -20 || l.x > W + 20 || y < 8 || (y < headBottom && x < headRight) || used.some(([a, b, c, d]) => x < a + c + 6 && x + ew + 6 > a && y < b + d + 4 && y + eh + 4 > b) || used.length > 4) continue
            used.push([x, y, ew, eh]); show.set(l.key, l); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.style.opacity = String(l.near < 0.7 ? 1 : Math.max(0.5, 0.92 - l.near * 0.07))
          }
          box.querySelectorAll<HTMLElement>('[data-k]').forEach((el) => { if (!show.has(el.dataset.k!)) el.style.opacity = '0' })
        }
        try { scene.current = mountHorizon(host.current, canvas.current, latest.current, prefersReducedMotion(), place, () => setMode('still')); setMode('live') } catch { setMode('still') }
      }).catch(() => { if (!off) setMode('still') })
    })
    return () => { off = true; cancel(); scene.current?.dispose(); scene.current = null }
  }, [])
  useEffect(() => { scene.current?.set(days) }, [days])
  useEffect(() => { scene.current?.warn(over) }, [over, mode])
  useEffect(() => { scene.current?.go(day) }, [day, mode])
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setDay((d) => { if (d >= latest.current.length - 1) { setPlaying(false); return d } return d + 1 }), 620)
    return () => clearInterval(t)
  }, [playing])

  const hold = useRef<{ id: number; x: number; y: number; from: number; moved: boolean } | null>(null)
  const clamp = (d: number) => Math.max(0, Math.min(days.length - 1, d))
  const play = () => { if (!playing && day >= days.length - 1) setDay(0); setPlaying((p) => !p) }
  const what = at.events.length ? at.events.map((e) => `${e.name} ${e.kind === 'payday' || e.kind === 'in' ? '+' : e.paid ? 'paid ' : '−'}${formatCurrency(e.amount)}`).join(' · ') : 'Nothing due'

  return (
    <section ref={host} className="hz" data-testid="money-horizon" data-mode={mode} data-over={over || undefined} aria-label="The next 31 days">
      <canvas ref={canvas} aria-hidden="true" className={cn('hz-canvas', mode === 'live' && 'is-on')}
        onPointerDown={(e) => { if (e.button) return; hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: day, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); setPlaying(false) }}
        onPointerMove={(e) => { const g = hold.current; if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x; if (Math.abs(dx) > 6) g.moved = true; if (g.moved) setDay(clamp(Math.round(g.from - dx / PX_PER_DAY))) }}
        onPointerUp={(e) => { const g = hold.current; hold.current = null; if (!g || g.moved) return; const b = e.currentTarget.getBoundingClientRect(), d = scene.current?.pick(e.clientX - b.left, e.clientY - b.top); if (d != null) setDay(d) }}
        onPointerCancel={() => { hold.current = null }} />
      <div ref={tags} className="hz-tags" aria-hidden="true">
        {mode === 'live' && days.flatMap((d) => d.events).map((e) => <span key={e.key} data-k={e.key} data-kind={e.kind} data-paid={e.paid || undefined} className="hz-tag"><b>{e.name}</b> {e.kind === 'payday' || e.kind === 'in' ? '+' : ''}{formatCurrency(e.amount)}</span>)}
      </div>
      <div className="hz-head">
        <p className="hz-label">{headline}</p>
        <p className={cn('hz-value tabular-nums', pulse && 'hero-pulse')} data-testid="live-funds" style={{ ['--n' as string]: formatCurrency(value).length }}><CountUp value={value} prefix="$" decimals={2} duration={1.2} /></p>
        <p className="hz-note">{note}</p>
      </div>
      <div className="hz-foot">
        <div className="hz-read">
          <p className="hz-day">{day === 0 ? 'Today' : dayName(at.date)}<span>{what}</span></p>
          <p className="hz-bal" data-neg={at.balance < 0 || undefined}><span>Balance after</span><b className="tabular-nums">{formatCurrency(at.balance)}</b></p>
        </div>
        <div className="hz-ctl">
          <button type="button" onClick={play} aria-label={playing ? 'Pause' : 'Travel through the month'} className="hz-play">{playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>
          <div className="hz-rail" style={{ ['--p' as string]: day / (days.length - 1) }}>
            <div aria-hidden="true" className="hz-ticks">{days.map((d, i) => { const e = d.events[0]; return <i key={d.date} data-kind={e ? (d.events.some((x) => x.kind === 'bill' || x.kind === 'out') ? 'bill' : 'payday') : undefined} data-low={i === low || undefined} style={{ left: `${(i / (days.length - 1)) * 100}%` }} /> })}</div>
            <input type="range" min={0} max={days.length - 1} step={1} value={day} onChange={(e) => { setPlaying(false); setDay(Number(e.target.value)) }} aria-label="Day" aria-valuetext={`${day === 0 ? 'Today' : dayName(at.date)}. ${what}. Balance after ${formatCurrency(at.balance)}`} />
          </div>
        </div>
        <button type="button" className="hz-low" onClick={() => { setPlaying(false); setDay(low) }}>Lowest point: <b className="tabular-nums">{formatCurrency(days[low].balance)}</b> {low === 0 ? 'today' : `on ${dayName(days[low].date)}`}</button>
      </div>
    </section>
  )
}
