import { useEffect, useRef, useState } from 'react'
import { haptic } from '@/lib/haptics'
import { COLS, isStill, newLiquid, splash, step } from '@/lib/liquid'
import { formatCurrency } from '@/lib/utils'

const W = 120, H = 150, TOP = 34, FLOOR = 140
const LAND = 520 // ms from letting go to the coin meeting the surface

function jar(g: CanvasRenderingContext2D) {
  g.beginPath(); g.moveTo(34, 12); g.lineTo(34, 21); g.quadraticCurveTo(13, 26, 13, 44); g.lineTo(13, 126); g.quadraticCurveTo(13, 143, 30, 143)
  g.lineTo(90, 143); g.quadraticCurveTo(107, 143, 107, 126); g.lineTo(107, 44); g.quadraticCurveTo(107, 26, 86, 21); g.lineTo(86, 12)
}

/**
 * A savings goal as a jar. Drag the coin in, or tap it, to bank this period's money. The jar's level is always the real balance:
 * it only rises once the money has been logged. The numbers and the button beside it do the same job without the picture.
 */
export function GoalJar({ name, saved, target, coin, onDrop, ghost = null }: { name: string; saved: number; target: number; coin: number; onDrop: () => void; /** a dashed "where you would be" line, 0 to 1 */ ghost?: number | null }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const hint = useRef<number | null>(ghost)
  const token = useRef<HTMLButtonElement>(null)
  const share = target > 0 ? Math.max(0, Math.min(1, saved / target)) : 0
  const level = useRef(share)
  const wake = useRef<() => void>(() => {})
  const falling = useRef<(x: number, y: number) => void>(() => {})
  const [busy, setBusy] = useState(false)
  const timer = useRef(0)
  useEffect(() => { hint.current = ghost; wake.current() }, [ghost])
  useEffect(() => { level.current = share; wake.current() }, [share])
  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    const el = canvas.current, g = el?.getContext('2d')
    if (!el || !g) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const q = newLiquid(calm ? level.current : 0)
    let raf = 0, last = 0, left = 0, tilt = 0, grab: { id: number; x: number } | null = null
    let coins: { x: number; y: number; v: number; wet: boolean; life: number }[] = []
    const surface = (x: number) => {
      const f = Math.max(0, Math.min(COLS - 1.001, ((x - 13) / 94) * (COLS - 1))), i = Math.floor(f)
      return FLOOR + 3 - (FLOOR + 3 - TOP) * q.level + Math.tan(q.angle) * (x - 60) * Math.min(1, q.level * 5) - (q.h[i] + (q.h[i + 1] - q.h[i]) * (f - i)) * Math.min(1, q.level * 7)
    }
    const paintCoin = (x: number, y: number, a: number) => {
      g.globalAlpha = a; g.fillStyle = '#b7791f'; g.beginPath(); g.ellipse(x, y + 2, 11, 10, 0, 0, 7); g.fill()
      const c = g.createRadialGradient(x - 4, y - 5, 0, x, y, 12); c.addColorStop(0, '#fff6cf'); c.addColorStop(0.5, '#fbbf24'); c.addColorStop(1, '#d08a12')
      g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 11, 10, 0, 0, 7); g.fill(); g.globalAlpha = 1
    }
    const draw = (now: number) => {
      const dpr = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr)
      if (!w || !h) return
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
      g.setTransform(w / W, 0, 0, h / H, 0, 0); g.clearRect(0, 0, W, H)
      jar(g); g.fillStyle = 'rgba(160,240,255,.07)'; g.fill()
      g.save(); jar(g); g.clip()
      if (q.level > 0.003) {
        const wave = (dx: number, dy: number) => { g.beginPath(); g.moveTo(8, H); for (let x = 8; x <= 112; x += 2) g.lineTo(x, surface(x + dx) + dy); g.lineTo(112, H); g.closePath() }
        wave(-14, -2.4); g.fillStyle = '#0b7f74'; g.fill()
        const y = FLOOR - (FLOOR - TOP) * q.level, body = g.createLinearGradient(0, y - 6, 0, FLOOR)
        body.addColorStop(0, '#9af7df'); body.addColorStop(0.14, '#34d399'); body.addColorStop(1, '#0c8fae')
        wave(0, 0); g.fillStyle = body; g.fill()
        g.save(); wave(0, 0); g.clip(); g.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 3; i++) { const x = 34 + i * 24 + Math.sin(now / 1000 + i * 2) * 6; g.fillStyle = 'rgba(200,255,240,.06)'; g.beginPath(); g.moveTo(x - 6, 0); g.lineTo(x + 6, 0); g.lineTo(x - 2, H); g.lineTo(x - 16, H); g.fill() }
        g.restore()
      }
      for (const c of coins) paintCoin(c.x, c.y, Math.min(1, c.life))
      if (q.level > 0.003) { g.beginPath(); for (let x = 8; x <= 112; x += 2) g.lineTo(x, surface(x)); g.strokeStyle = 'rgba(236,255,249,.9)'; g.lineWidth = 1.5; g.stroke() }
      if (hint.current !== null && hint.current > level.current) {
        const y = FLOOR + 3 - (FLOOR + 3 - TOP) * Math.min(1, hint.current)
        g.setLineDash([5, 4]); g.strokeStyle = '#fcd34d'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, y); g.lineTo(106, y); g.stroke(); g.setLineDash([])
        g.fillStyle = 'rgba(252,211,77,.1)'; g.fillRect(8, y, 104, H)
      }
      g.restore()
      const rim = g.createLinearGradient(12, 0, 108, H); rim.addColorStop(0, '#e6fffb'); rim.addColorStop(0.5, '#7fd8e6'); rim.addColorStop(1, '#4fb6d0')
      g.strokeStyle = rim; g.lineWidth = 2.4; g.lineJoin = g.lineCap = 'round'; jar(g); g.stroke()
      g.beginPath(); g.ellipse(60, 12, 26, 5, 0, 0, 7); g.stroke()
      g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(22, 48); g.lineTo(22, 112); g.stroke()
    }
    const frame = (now: number) => {
      const dt = Math.min(last ? (now - last) / 1000 : 0.016, 0.05); last = now
      for (left += dt; left > 0; left -= 1 / 120) step(q, tilt, level.current)
      for (const c of coins) {
        c.v += (c.wet ? 60 : 620) * dt; if (c.wet) { c.v *= 0.94; c.life -= dt * 1.5 }
        c.y = Math.min(FLOOR - 9, c.y + c.v * dt)
        if (!c.wet && c.y >= Math.min(FLOOR - 10, surface(c.x))) { c.wet = true; c.v *= 0.25; splash(q, (c.x - 13) / 94, -150) }
      }
      coins = coins.filter((c) => c.life > 0)
      draw(now)
      if (!grab && !coins.length && isStill(q, tilt, level.current)) { raf = 0; last = 0; return }
      raf = requestAnimationFrame(frame)
    }
    wake.current = () => { if (calm) { q.level = level.current; draw(0) } else if (!raf) raf = requestAnimationFrame(frame) }
    falling.current = (x, y) => { if (!calm) { coins.push({ x: Math.max(44, Math.min(76, x)), y, v: 60, wet: false, life: 1 }); wake.current() } }
    const down = (e: PointerEvent) => { if (calm || e.button) return; grab = { id: e.pointerId, x: e.clientX }; el.setPointerCapture(e.pointerId); wake.current() }
    const move = (e: PointerEvent) => { if (grab?.id === e.pointerId) tilt = Math.max(-0.45, Math.min(0.45, (e.clientX - grab.x) * 0.009)) }
    const up = () => { grab = null; tilt = 0 }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    const size = new ResizeObserver(() => { if (!raf) draw(0) }); size.observe(el)
    wake.current()
    return () => { cancelAnimationFrame(raf); size.disconnect(); wake.current = () => {}; falling.current = () => {}; el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }
  }, [])

  const bank = (x: number) => {
    if (busy) return
    setBusy(true); falling.current(x, 6); haptic('tap')
    timer.current = window.setTimeout(() => { setBusy(false); haptic('success'); onDrop() }, LAND)
  }
  const hold = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const place = (x: number, y: number, held: boolean) => { const t = token.current; if (t) { t.style.transition = held ? 'none' : ''; t.style.transform = x || y ? `translate(${x}px,${y}px) scale(1.12)` : '' } }
  const skipClick = useRef(false)
  const release = (e: React.PointerEvent, cancelled = false) => {
    const h = hold.current
    if (!h || h.id !== e.pointerId) return
    hold.current = null; skipClick.current = h.moved; place(0, 0, false)
    const b = canvas.current?.getBoundingClientRect()
    if (!cancelled && h.moved && b && e.clientX > b.left - 8 && e.clientX < b.right + 8 && e.clientY > b.top - 60 && e.clientY < b.bottom) bank(((e.clientX - b.left) / b.width) * W)
  }

  return (
    <div className="relative flex shrink-0 flex-col items-center gap-1" data-testid="goal-jar">
      <canvas ref={canvas} aria-hidden="true" className="h-[150px] w-[120px] cursor-grab touch-pan-y active:cursor-grabbing" />
      {coin > 0 && (
        <button ref={token} type="button" disabled={busy} aria-label={`Put ${formatCurrency(coin)} into ${name}`} title="Drag me into the jar, or tap"
          onClick={() => { if (skipClick.current) { skipClick.current = false; return } bank(60) }}
          onPointerDown={(e) => { if (e.button) return; hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { const h = hold.current; if (!h || h.id !== e.pointerId) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; if (Math.hypot(dx, dy) > 6) h.moved = true; if (h.moved) place(dx, dy, true) }}
          onPointerUp={(e) => release(e)} onPointerCancel={(e) => release(e, true)}
          className="relative z-30 grid h-14 min-w-14 cursor-grab touch-none place-items-center rounded-full px-3 text-xs font-bold tabular-nums text-[#3b2400] transition-[transform,opacity] duration-300 active:cursor-grabbing disabled:opacity-0"
          style={{ background: 'radial-gradient(circle at 34% 26%, #fff6cf, #fbbf24 48%, #d08a12)', boxShadow: 'inset 0 0 0 3px rgb(255 240 190 / .55), 0 5px 0 #a8690c, 0 12px 26px rgb(251 191 36 / .32)' }}>
          {coin >= 1000 ? `$${(coin / 1000).toLocaleString('en-NZ', { maximumFractionDigits: 1 })}k` : `$${coin.toLocaleString('en-NZ', { maximumFractionDigits: 2 })}`}
        </button>
      )}
    </div>
  )
}
