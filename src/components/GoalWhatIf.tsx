import { useState } from 'react'
import { useStore } from '@/lib/store'
import { neededPerFortnight, planGoal, sliderTop } from '@/lib/goalPlan'
import { formatCurrency, formatLongDate, todayIso } from '@/lib/utils'
import type { SavingsGoal } from '@/lib/types'

/** Slide an amount and see the finish date move. Nothing is saved until "Make this my coin". */
export function GoalWhatIf({ goal, onUse, onTry }: { goal: SavingsGoal; onUse: (amount: number) => void; onTry: (amount: number | null) => void }) {
  const { state } = useStore()
  const today = todayIso(), anchor = state.incomeAnchor.anchorDate
  const left = Math.max(0, goal.targetAmount - goal.contributedAmount)
  const need = goal.targetDate ? neededPerFortnight(left, goal.targetDate, today, anchor) : null
  const [tried, setTried] = useState<number | null>(null)
  const amount = tried ?? goal.fundedThisPeriod
  const top = sliderTop(left, goal.fundedThisPeriod, need)
  if (left <= 0) return null
  const plan = planGoal(left, amount, today, anchor)
  const late = !!(goal.targetDate && plan && plan.date > goal.targetDate)
  const mark = need !== null && need > 0 && need <= top ? (need / top) * 100 : null
  const pick = (v: number | null) => { setTried(v); onTry(v) }

  return (
    <div className="mt-4 border-t border-white/10 pt-4" data-testid="goal-what-if">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-sm text-white/75">If you put in <b className="tabular-nums text-white">{formatCurrency(amount)}</b> a fortnight</p>
        {tried !== null && tried !== goal.fundedThisPeriod && <button type="button" onClick={() => pick(null)} className="-my-2 py-2 text-sm text-cyan-300 hover:text-cyan-200">Reset</button>}
      </div>
      <div className="relative mt-1">
        {mark !== null && <span aria-hidden="true" className="pointer-events-none absolute top-1/2 h-5 w-0.5 -translate-y-1/2 rounded bg-amber-300" style={{ left: `calc(12px + (100% - 24px) * ${mark / 100})` }} />}
        <input type="range" className="goal-range" min={0} max={top} step={top > 1000 ? 10 : 5} value={Math.min(top, amount)} aria-label={`What if: amount a fortnight for ${goal.name}`}
          aria-valuetext={`${formatCurrency(amount)} a fortnight, ${plan ? `done by ${formatLongDate(plan.date)}` : 'never finishes'}`}
          style={{ '--fill': `${(Math.min(top, amount) / top) * 100}%` } as React.CSSProperties} onChange={(e) => pick(Number(e.target.value))} />
      </div>
      <p className="mt-1 text-lg font-semibold text-white" data-testid="goal-finish">{plan ? `Done by ${formatLongDate(plan.date)}` : amount > 0 ? 'More than 50 years away' : 'Slide to see a finish date'}</p>
      <p className={`text-sm ${late ? 'text-amber-300' : 'text-white/65'}`}>
        {plan && `${plan.fortnights} ${plan.fortnights === 1 ? 'fortnight' : 'fortnights'}. `}
        {goal.targetDate && (goal.targetDate < today ? 'Your target date has passed.' : need === null ? 'No fortnightly payday is left before your date.' : late || !plan ? `Your date needs ${formatCurrency(need)} a fortnight.` : 'In time for your date.')}
      </p>
      {tried !== null && tried > 0 && tried !== goal.fundedThisPeriod && (
        <button type="button" onClick={() => { onUse(tried); pick(null) }} className="mt-3 min-h-11 rounded-xl border border-amber-300/50 bg-amber-300/10 px-4 text-sm font-semibold text-amber-200 hover:bg-amber-300/20">Make {formatCurrency(tried)} my coin</button>
      )}
    </div>
  )
}
