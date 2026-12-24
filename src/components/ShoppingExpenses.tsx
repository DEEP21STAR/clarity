import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Check, Plus, ShoppingCart, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import { applyQuickEntry, computeLiveFunds, undoQuickEntry, type QuickEntry } from '@/lib/liveFunds'
import { parseMoney } from '@/lib/moneyInput'
import { haptic } from '@/lib/haptics'
import { cn, formatCurrency, todayIso } from '@/lib/utils'
import type { ShoppingItem } from '@/lib/types'
import { StatCard } from './StatCard'
import { CountUp } from './CountUp'
import { useToast } from './Toast'

const COLS = 5
const HUES = [168, 190, 32, 268, 145, 12, 210]
const hueOf = (name: string) => HUES[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7) % HUES.length]

/** Packs what is in the trolley into columns, dearer things as taller blocks, each one landing on the shortest pile. */
function pack(items: ShoppingItem[]) {
  const tops = Array<number>(COLS).fill(0)
  const biggest = Math.max(1, ...items.map((i) => i.price))
  const placed = items.map((item) => {
    const h = 34 + Math.round(46 * Math.sqrt(Math.max(0, item.price) / biggest)), col = tops.indexOf(Math.min(...tops)), y = tops[col]
    tops[col] += h + 4
    return { item, h, col, y }
  })
  return { placed, height: Math.max(...tops) }
}

/** A real shopping list. Tick something and it drops into the trolley; "Paid" logs the trolley as food spending, the same way the Add button does. */
export function ShoppingExpenses() {
  const { state, setState } = useStore()
  const { showToast } = useToast()
  const [name, setName] = useState(''), [price, setPrice] = useState(''), [bad, setBad] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const list = state.shoppingList, today = todayIso()
  const inTrolley = useMemo(() => list.filter((i) => i.done), [list])
  const total = Math.round(inTrolley.reduce((s, i) => s + i.price, 0) * 100) / 100
  const all = Math.round(list.reduce((s, i) => s + i.price, 0) * 100) / 100
  const free = useMemo(() => computeLiveFunds(state, today, 'week', state.householdView).liveFundsAvailable, [state, today])
  const { placed, height } = useMemo(() => pack(inTrolley), [inTrolley])
  const squash = Math.min(1, 218 / Math.max(1, height))
  const change = (next: (l: ShoppingItem[]) => ShoppingItem[]) => setState((s) => ({ ...s, shoppingList: next(s.shoppingList) }))

  const add = (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim(), p = parseMoney(price)
    if (!n) { box.current?.focus(); return }
    if (price.trim() && !/^\$?\s*\d[\d,\s]*(\.\d*)?$|^\$?\.\d+$/.test(price.trim())) { setBad(true); return }
    change((l) => [...l, { id: crypto.randomUUID(), name: n.slice(0, 60), price: Math.round(p * 100) / 100, done: false }])
    setName(''); setPrice(''); setBad(false); box.current?.focus()
  }
  const pay = () => {
    if (total <= 0) return
    const id = crypto.randomUUID(), gone = inTrolley
    const entry: QuickEntry = { kind: 'expense', amount: total, description: `Shopping (${gone.length} item${gone.length === 1 ? '' : 's'})`, date: today, category: 'food' }
    setState((s) => ({ ...applyQuickEntry(s, entry, today, id), shoppingList: s.shoppingList.filter((i) => !gone.some((g) => g.id === i.id)) }))
    haptic('success')
    showToast(`${formatCurrency(total)} logged as food shopping`, { tone: 'success', actionLabel: 'Undo', onAction: () => setState((s) => ({ ...undoQuickEntry(s, entry, today, id), shoppingList: [...gone, ...s.shoppingList] })) })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="gradient-heading text-2xl font-bold tracking-tight">Shopping & Expenses</h2>
        <p className="text-sm text-white/60 mt-1">Tick things off as you shop and see what it does to your money before you pay.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <StatCard label="Shopping list" glow="amber" tilt={false}>
          <form onSubmit={add} className="mt-4 flex flex-wrap gap-2">
            <input ref={box} value={name} onChange={(e) => setName(e.target.value)} placeholder="Add an item" aria-label="Item" maxLength={60} className="min-h-12 min-w-0 flex-[1_1_9rem] rounded-xl border border-white/15 bg-white/5 px-4 text-base text-white placeholder:text-white/55" />
            <input value={price} onChange={(e) => { setPrice(e.target.value); setBad(false) }} placeholder="$ price" aria-label="Price" aria-invalid={bad || undefined} inputMode="decimal" className="min-h-12 w-28 rounded-xl border border-white/15 bg-white/5 px-4 text-base tabular-nums text-white placeholder:text-white/55" />
            <button type="submit" aria-label="Add item" className="flex min-h-12 items-center gap-1.5 rounded-xl bg-cyan-300 px-5 text-base font-bold text-black"><Plus className="h-5 w-5" /> Add</button>
          </form>
          {bad && <p role="alert" className="mt-2 text-sm text-rose-300">That price isn't a number. Try something like 4.50, or leave it empty.</p>}
          {list.length === 0 ? (
            <p className="py-10 text-center text-base text-white/70">Nothing on the list yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {list.map((i) => (
                <li key={i.id} className="flex items-center gap-1">
                  <button type="button" role="checkbox" aria-checked={i.done} onClick={() => { haptic('tap'); change((l) => l.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x))) }} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left">
                    <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full border-2', i.done ? 'border-emerald-300 bg-emerald-300 text-black' : 'border-white/40')}>{i.done && <Check className="h-4 w-4" strokeWidth={3.5} />}</span>
                    <span className={cn('min-w-0 flex-1 truncate text-lg', i.done ? 'text-white/60 line-through' : 'text-white')}>{i.name}</span>
                    <span className="text-base tabular-nums text-white/80">{i.price > 0 ? formatCurrency(i.price) : 'no price'}</span>
                  </button>
                  <button type="button" aria-label={`Remove ${i.name}`} onClick={() => change((l) => l.filter((x) => x.id !== i.id))} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-white/60 hover:text-white"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </StatCard>

        <StatCard label="In the trolley" glow="success" tilt={false}>
          <div className="trolley mt-4" aria-hidden="true">
            <div className="trolley-in" style={{ transform: `scale(${squash})` }}>
              {placed.map(({ item, h, col, y }) => (
                <span key={item.id} className="trolley-block" style={{ left: `${col * (100 / COLS)}%`, width: `calc(${100 / COLS}% - 5px)`, height: h, bottom: y, ['--h' as string]: hueOf(item.name) }}><span>{item.name}</span></span>
              ))}
            </div>
            {placed.length === 0 && <ShoppingCart className="trolley-empty" />}
          </div>
          <p className="mt-5 text-5xl font-extrabold tracking-tight text-emerald-300 tabular-nums"><CountUp value={total} prefix="$" decimals={2} duration={0.5} /></p>
          <p className="mt-2 text-base text-white/75">{inTrolley.length} of {list.length} item{list.length === 1 ? '' : 's'}. The whole list comes to {formatCurrency(all)}.</p>
          <p className={cn('mt-1 text-base font-semibold', free - total < 0 ? 'text-rose-300' : 'text-white')}>{free - total < 0 ? `That is ${formatCurrency(total - free)} more than you have free this week.` : `Leaves ${formatCurrency(free - total)} free this week.`}</p>
          <button type="button" onClick={pay} disabled={total <= 0} className="mt-5 min-h-14 w-full rounded-2xl bg-emerald-300 text-lg font-bold text-black disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/60">{total > 0 ? `Paid: log ${formatCurrency(total)} as food` : 'Tick something with a price first'}</button>
        </StatCard>
      </div>
    </div>
  )
}
