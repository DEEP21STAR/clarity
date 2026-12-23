import { finishDateIso, goalPace, milestone, validIsoDate } from '@/lib/goalPace'
import { useState } from 'react'
import { MoneyField } from '@/components/MoneyField'
import { StatCard } from './StatCard'
import { useStore } from '@/lib/store'
import { formatCurrency, formatLongDate, formatShortDate, todayIso } from '@/lib/utils'
import type { SavingsGoal } from '@/lib/types'
import { Plus, Trash2, PiggyBank, X, CircleDot, Rows3, Plane } from 'lucide-react'
import { useUndoableDelete } from '@/lib/useUndoableDelete'
import { fireSavingsConfetti } from '@/lib/confetti'
import { DateField } from './DateField'
import { GoalJar } from './GoalJar'
import { GoalWhatIf } from './GoalWhatIf'
import { SegmentedControl } from './SegmentedControl'

type GoalView = 'jars' | 'classic'
const VIEW_KEY = 'clarity-goal-view'
function loadView(): GoalView {
  try { return localStorage.getItem(VIEW_KEY) === 'classic' ? 'classic' : 'jars' } catch { return 'jars' }
}

/** Savings goals — target/target-date, a per-period funding amount that deducts from Live Funds Available, and a "log contribution" action that banks it. */
export function SavingsGoalsSection() {
  const { state, addSavingsGoal, updateSavingsGoal, removeSavingsGoal, logGoalContribution } = useStore()
  const withUndo = useUndoableDelete()
  const [showAdd, setShowAdd] = useState(false)
  const [view, setView] = useState<GoalView>(loadView)
  const pickView = (v: GoalView) => { setView(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* storage blocked: lasts until reload */ } }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-lg font-semibold text-white/85">Savings Goals</h3>
        {state.savingsGoals.length > 0 && <div className="ml-auto"><SegmentedControl<GoalView> size="sm" value={view} onChange={pickView} options={[{ value: 'jars', label: 'Jars' }, { value: 'classic', label: 'Classic' }]} /></div>}
        {!showAdd && (
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200">
            <Plus className="w-3 h-3" /> Add goal
          </button>
        )}
      </div>

      {showAdd && (
        <div className="mb-4">
          <GoalForm
            onCancel={() => setShowAdd(false)}
            onSave={(v) => {
              addSavingsGoal({ id: `goal-${Date.now()}`, contributedAmount: 0, ...v })
              setShowAdd(false)
            }}
          />
        </div>
      )}

      {state.savingsGoals.length === 0 && !showAdd && (
        <StatCard label="No Goals Yet" glow="purple">
          {/* 2026-09-23 round 8 — "illustrated empty states" (Deep, via the ideation table). Was
              plain hint text with no visual anchor — a real gap since this is the very first
              thing a new user (or one who's cleared their goals) sees on this section. */}
          <div className="mt-4 flex flex-col items-center text-center py-4">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-purple-400/20 blur-xl animate-pulse" />
              <PiggyBank className="relative w-12 h-12 text-purple-300" strokeWidth={1.5} />
            </div>
            <p className="mt-4 text-sm text-white/60 max-w-xs">
              Nothing saved yet — a house deposit, a holiday, an emergency fund. Give it a name and a target.
            </p>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="mt-4 flex items-center gap-1.5 text-sm font-semibold rounded-lg px-4 py-2 bg-gradient-to-r from-purple-400 to-pink-500 text-black hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" /> Add your first goal
            </button>
          </div>
        </StatCard>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.savingsGoals.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            jars={view === 'jars'}
            onCoin={() => withUndo(`${formatCurrency(goal.fundedThisPeriod)} added to ${goal.name}`, () => { logGoalContribution(goal.id); fireSavingsConfetti() })}
            onUpdate={(patch) => updateSavingsGoal(goal.id, patch)}
            onRemove={() => withUndo(`${goal.name} goal removed`, () => removeSavingsGoal(goal.id))}
            onLogContribution={() => { logGoalContribution(goal.id); fireSavingsConfetti() }}
          />
        ))}
      </div>
    </div>
  )
}

function GoalCard({ goal, jars, onCoin, onUpdate, onRemove, onLogContribution }: {
  goal: SavingsGoal
  jars: boolean
  onCoin: () => void
  onUpdate: (patch: Partial<SavingsGoal>) => void
  onRemove: () => void
  onLogContribution: () => void
}) {
  const progress = goal.targetAmount > 0 ? Math.min(100, (goal.contributedAmount / goal.targetAmount) * 100) : 0
  const [ringView, setRingView] = useState(false)
  const [whatIf, setWhatIf] = useState('')
  const [tried, setTried] = useState<number | null>(null)
  const RADIUS = 22
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  if (jars) {
    const left = Math.max(0, goal.targetAmount - goal.contributedAmount)
    // tilt off: the card must hold still while a coin is being dragged across it
    return (
      <StatCard label={goal.name} glow="success" tilt={false}>
        <button onClick={onRemove} className="absolute top-3 right-3 z-20 text-white/55 hover:text-rose-400" aria-label={`Remove ${goal.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
        <div className="mt-4 flex items-start gap-4">
          <GoalJar name={goal.name} saved={goal.contributedAmount} target={goal.targetAmount} coin={goal.fundedThisPeriod} onDrop={onCoin}
            ghost={tried !== null && goal.targetAmount > 0 ? (goal.contributedAmount + tried * 6) / goal.targetAmount : null} />
          <div className="min-w-0 flex-1 pt-2">
            <p className="text-4xl font-bold tabular-nums text-white">{progress.toFixed(0)}%</p>
            <p className="mt-1 text-sm text-white/80 tabular-nums">{formatCurrency(goal.contributedAmount)} of {formatCurrency(goal.targetAmount)}</p>
            <p className="mt-1 text-sm text-white/60 tabular-nums">{left > 0 ? `${formatCurrency(left)} to go` : 'Goal reached'}</p>
            {validIsoDate(goal.targetDate) && goal.targetDate && <p className="mt-1 text-sm text-white/60">By {formatLongDate(goal.targetDate)}</p>}
            <p className="mt-4 text-sm text-white/60" aria-hidden="true">Coin size</p>
            <div className="mt-1 flex w-fit items-center gap-1 rounded-lg border border-white/10 bg-black/30 px-3 py-2">
              <span className="text-white/60">$</span>
              <MoneyField label={`${goal.name} funded this period`} value={goal.fundedThisPeriod} onChange={(v) => onUpdate({ fundedThisPeriod: v })} className="w-20 bg-transparent outline-none tabular-nums" />
            </div>
            <p className="mt-2 text-xs text-white/60">{goal.fundedThisPeriod > 0 ? 'Drag the coin into the jar, or tap it.' : 'Set an amount to get a coin.'}</p>
          </div>
        </div>
        {tried !== null && left > 0 && <p className="mt-3 flex items-center gap-2 text-sm text-white/65"><span aria-hidden="true" className="w-5 border-t-2 border-dashed border-amber-300" />In the jar after 6 fortnights: {formatCurrency(Math.min(goal.targetAmount, goal.contributedAmount + tried * 6))}</p>}
        <GoalWhatIf goal={validIsoDate(goal.targetDate) ? goal : { ...goal, targetDate: undefined }} onTry={setTried} onUse={(v) => onUpdate({ fundedThisPeriod: v })} />
      </StatCard>
    )
  }
  return (
    <StatCard label={goal.name} glow="success">
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        {/* #26 — circular progress-ring as an alternate view, not a replacement for the bar. */}
        <button onClick={() => setRingView((v) => !v)} title={ringView ? 'Switch to bar view' : 'Switch to ring view'} className="text-white/55 hover:text-emerald-300">
          {ringView ? <Rows3 className="w-3.5 h-3.5" /> : <CircleDot className="w-3.5 h-3.5" />}
        </button>
        <button onClick={onRemove} className="text-white/55 hover:text-rose-400" aria-label={`Remove ${goal.name}`}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="mt-4 flex items-center gap-3">
        {ringView ? (
          <div className="relative shrink-0" style={{ width: 56, height: 56 }}>
            <svg width={56} height={56} viewBox="0 0 56 56" className="-rotate-90">
              <circle cx={28} cy={28} r={RADIUS} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5} />
              <circle
                cx={28} cy={28} r={RADIUS} fill="none" stroke="url(#goalRingGradient)" strokeWidth={5} strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - progress / 100)}
                style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.22,1,0.36,1)' }}
              />
              <defs>
                <linearGradient id="goalRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">{progress.toFixed(0)}%</div>
          </div>
        ) : goal.category === 'holiday' ? (
          <Plane className="w-6 h-6 text-cyan-300 shrink-0" />
        ) : (
          <PiggyBank className="w-6 h-6 text-emerald-300 shrink-0" />
        )}
        <div className="flex-1 pr-14">
          <div className="flex justify-between gap-2 text-sm">
            <span className="min-w-0 break-words text-white/60">{formatCurrency(goal.contributedAmount)} of {formatCurrency(goal.targetAmount)}</span>
            <span className="shrink-0 text-white/55">{progress.toFixed(0)}%</span>
          </div>
          {!ringView && (
            <div className="mt-2 h-2 rounded-full bg-white/5 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400" style={{ width: `${progress}%`, transition: 'width 0.8s cubic-bezier(0.22,1,0.36,1)' }} />
            </div>
          )}
        </div>
      </div>
      {goal.targetDate && validIsoDate(goal.targetDate) && <p className="mt-2 text-xs text-white/55">Target date: {formatLongDate(goal.targetDate)}</p>}
      {(() => {
        const pace = goalPace(goal, todayIso())
        const ms = milestone(Math.round(progress))
        return (
          <>
            {pace.state === 'running' && !pace.short && (
              <p className="mt-1 text-xs text-emerald-200/90" data-testid="goal-pace">
                {formatCurrency(pace.perWeek)} a week for {pace.daysLeft} {pace.daysLeft === 1 ? 'day' : 'days'} gets you there.
              </p>
            )}
            {pace.state === 'running' && pace.short && (
              <p className="mt-1 text-xs text-emerald-200/90" data-testid="goal-pace">{formatCurrency(pace.remaining)} still to go in {pace.daysLeft} {pace.daysLeft === 1 ? 'day' : 'days'}.</p>
            )}
            {pace.state === 'due-today' && <p className="mt-1 text-xs text-amber-300" data-testid="goal-pace">Due today. {formatCurrency(pace.remaining)} still to go.</p>}
            {pace.state === 'overdue' && <p className="mt-1 text-xs text-amber-300" data-testid="goal-pace">Target date has passed. {formatCurrency(pace.remaining)} still to go; pick a new date to get a weekly figure.</p>}
            {pace.state !== 'done' && pace.remaining > 0 && (
              <label className="mt-2 flex min-h-11 flex-wrap items-center gap-2 text-xs text-white/60">
                If I save
                <span className="text-white/55">$</span>
                <input
                  type="number" inputMode="decimal" min="0" step="1" value={whatIf} placeholder="0"
                  aria-label={`${goal.name}: weekly amount to try`}
                  onChange={(e) => setWhatIf(e.target.value)}
                  className="min-h-11 w-24 border-b border-white/10 bg-transparent text-sm tabular-nums outline-none focus:border-emerald-400/50"
                />
                a week
                <span aria-live="polite" data-testid="goal-whatif-live" className="text-emerald-200">
                  {(() => {
                    const fin = finishDateIso(pace.remaining, parseFloat(whatIf), todayIso())
                    if (!fin) return null
                    const yr = fin.slice(0, 4) !== todayIso().slice(0, 4) ? ` ${fin.slice(0, 4)}` : ''
                    return <span data-testid="goal-whatif">I finish {formatShortDate(fin)}{yr}.</span>
                  })()}
                </span>
              </label>
            )}
            {pace.state === 'done' && <p className="mt-1 text-xs text-emerald-300" data-testid="goal-pace">Goal reached. Well done.</p>}
            {ms > 0 && pace.state !== 'done' && <span className="mt-1 inline-block rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[11px] text-emerald-200" data-testid="goal-milestone">{ms}% of the way</span>}
          </>
        )
      })()}
      <div className="mt-3 flex items-center gap-2">
        <label className="text-xs text-white/50">Funded this period</label>
        <span className="text-white/55">$</span>
        <input
          type="number"
          step="0.01"
          aria-label={`${goal.name} funded this period`} value={goal.fundedThisPeriod}
          onChange={(e) => onUpdate({ fundedThisPeriod: parseFloat(e.target.value) || 0 })}
          className="bg-transparent outline-none border-b border-white/10 focus:border-emerald-400/50 w-20 tabular-nums text-sm"
        />
      </div>
      <button
        onClick={onLogContribution}
        disabled={goal.fundedThisPeriod <= 0}
        className="mt-3 px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-black text-xs font-semibold hover:opacity-90 disabled:opacity-30"
      >
        Log this period's {formatCurrency(goal.fundedThisPeriod)} contribution
      </button>
    </StatCard>
  )
}

function GoalForm({ onCancel, onSave }: { onCancel: () => void; onSave: (v: { name: string; targetAmount: number; targetDate?: string; fundedThisPeriod: number; category?: 'holiday' }) => void }) {
  const [name, setName] = useState('')
  const [targetAmount, setTargetAmount] = useState(0)
  const [targetDate, setTargetDate] = useState('')
  const [fundedThisPeriod, setFundedThisPeriod] = useState(0)
  const [isHoliday, setIsHoliday] = useState(false)

  // tilt off: 4-field form — rotating under the cursor mid-type is a real regression.
  return (
    <StatCard label="Add Savings Goal" glow="success" tilt={false}>
      <div className="mt-4 space-y-3">
        <div className="flex justify-end">
          <button onClick={onCancel} className="text-white/55 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div>
          <label className="text-xs text-white/50">Goal name</label>
          <input aria-label="Goal name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Christmas" className="mt-1 w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 outline-none focus:border-emerald-400/50" />
        </div>
        <label className="flex items-center gap-2 text-xs text-white/50 cursor-pointer w-fit">
          <input type="checkbox" aria-label="Holiday goal" checked={isHoliday} onChange={(e) => setIsHoliday(e.target.checked)} className="accent-cyan-400 w-3.5 h-3.5" />
          <Plane className="w-3.5 h-3.5 text-cyan-300" /> This is a holiday savings goal
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-white/50">Target amount</label>
            <div className="mt-1 flex items-center gap-1 bg-black/30 border border-white/10 rounded-lg px-3 py-2">
              <span className="text-white/55">$</span>
              <MoneyField label="Target amount" value={targetAmount} onChange={setTargetAmount} className="w-full bg-transparent outline-none tabular-nums" />
            </div>
          </div>
          <div>
            <label className="text-xs text-white/50">Target date (optional)</label>
            <DateField
              ariaLabel="Target date" value={targetDate}
              onChange={setTargetDate}
              wrapperClassName="mt-1"
              inputClassName="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 outline-none focus:border-emerald-400/50"
              overlayClassName="px-3"
              placeholder="optional"
            />
          </div>
        </div>
        <div>
          <label className="text-xs text-white/50">Funded this period</label>
          <div className="mt-1 flex items-center gap-1 bg-black/30 border border-white/10 rounded-lg px-3 py-2">
            <span className="text-white/55">$</span>
            <MoneyField label="Funded this period" value={fundedThisPeriod} onChange={setFundedThisPeriod} className="w-full bg-transparent outline-none tabular-nums" />
          </div>
        </div>
        <button
          onClick={() => name.trim() && onSave({ name: name.trim(), targetAmount, targetDate: targetDate || undefined, fundedThisPeriod, category: isHoliday ? 'holiday' : undefined })}
          className="px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-black text-sm font-semibold hover:opacity-90"
        >
          Add goal
        </button>
      </div>
    </StatCard>
  )
}
