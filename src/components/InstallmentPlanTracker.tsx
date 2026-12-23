import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { StatCard } from './StatCard'
import { getPlanSeverity, planProgressPercent, requiredMonthlyPayment, planPayoffWithExtra, minPaymentCycleStatus } from '@/lib/logic'
import { cn, formatCurrency, todayIso } from '@/lib/utils'
import type { CreditCardAccount, InstallmentPlan, DeviceRepayment } from '@/lib/types'
import { AlertTriangle, Flame, CheckCircle2, Sliders, Trash2 } from 'lucide-react'
import { BillIcon } from './BillIcons'
import { DueBadge } from './DueBadge'
import { RecordPaymentButton } from './RecordPaymentForm'
import { RadialProgress } from './RadialProgress'
import { useStore } from '@/lib/store'

/** Same three risk-state colours already established across the app (DueBadge/PENDING_BILL severity classes) — the ring communicates status by colour, not just fill. */
const SEVERITY_RING_COLOR: Record<'red' | 'amber' | 'normal', string> = {
  red: '#fb7185',
  amber: '#f59e0b',
  normal: '#34d399',
}

/** One installment plan card — skinned in the app's neon-aurora language, inspired by (not copied from) a card provider's plans UI. */
export function InstallmentPlanCard({ plan, delay = 0, expiredPlanRate = 0 }: { plan: InstallmentPlan; delay?: number; expiredPlanRate?: number }) {
  const severity = getPlanSeverity(plan)
  const progress = planProgressPercent(plan)
  const monthly = requiredMonthlyPayment(plan)
  const ref = useRef<HTMLDivElement>(null)
  const [extra, setExtra] = useState(0)
  const [showWhatIf, setShowWhatIf] = useState(false)
  const payoff = planPayoffWithExtra(plan, extra, plan.expired ? expiredPlanRate : 0)
  const baselinePayoff = planPayoffWithExtra(plan, 0, plan.expired ? expiredPlanRate : 0)

  useEffect(() => {
    if (!ref.current) return
    gsap.fromTo(ref.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, delay, ease: 'power3.out' })
  }, [delay])

  const barGradient =
    severity === 'red' ? 'from-rose-500 to-pink-600' : severity === 'amber' ? 'from-amber-400 to-orange-500' : 'from-cyan-400 to-purple-500'
  const borderClass =
    severity === 'red' ? 'border-rose-500/50' : severity === 'amber' ? 'border-amber-400/40' : 'border-white/10'

  return (
    <div
      ref={ref}
      id={`plan-${plan.id}`}
      className={cn(
        'rounded-xl border bg-black/30 p-4',
        borderClass,
        severity === 'red' && 'plan-expired-alert'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-white/85">{plan.name}</span>
        {severity === 'red' && (
          <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 shrink-0">
            <Flame className="w-3 h-3" /> Active High-Interest
          </span>
        )}
        {severity === 'amber' && (
          <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/40 shrink-0">
            <AlertTriangle className="w-3 h-3" /> Expiry Risk
          </span>
        )}
        {severity === 'normal' && (
          <span className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300/80 border border-emerald-400/20 shrink-0">
            <CheckCircle2 className="w-3 h-3" /> On Track
          </span>
        )}
      </div>

      {/* Real circular progress ring — planProgressPercent() is already "% of plan PAID OFF"
          (same figure the linear bar's width already uses), coloured by the same severity
          this card already computes, growing on every real update (a payment landing), not
          just appearing at its final value. Linear bar kept below too — this is additive eye
          candy, not a replacement for the existing detail. */}
      <div className="mt-3 flex items-center gap-4">
        <RadialProgress
          percent={progress}
          color={SEVERITY_RING_COLOR[severity]}
          size={64}
          strokeWidth={6}
          centerLabel={<span className="text-xs font-bold tabular-nums text-white">{Math.round(progress)}%</span>}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-white/50">
              {formatCurrency(plan.remaining)} <span className="text-white/55">of {formatCurrency(plan.total)}</span>
            </span>
            <span className="text-white/55 text-xs shrink-0">
              {plan.expired ? 'expired' : `${plan.monthsRemaining}/${plan.monthsTotal} mo left`}
            </span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-white/5 overflow-hidden">
            <div className={cn('h-full rounded-full bg-gradient-to-r', barGradient)} style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {plan.remaining > plan.total && (
        <p className="mt-2 text-xs text-rose-300">
          Balance now exceeds the original plan total — interest has already accrued since expiry.
        </p>
      )}

      {!plan.expired && (
        <p className={cn('mt-2 text-xs', severity === 'amber' ? 'text-amber-300' : 'text-white/55')}>
          Needs ~{formatCurrency(monthly)}/mo to clear on schedule.
        </p>
      )}

      <button
        onClick={() => setShowWhatIf((v) => !v)}
        className="mt-2 flex items-center gap-1 text-xs text-cyan-300/80 hover:text-cyan-200"
      >
        <Sliders className="w-3 h-3" /> {showWhatIf ? 'Hide' : 'What if I paid extra?'}
      </button>

      {showWhatIf && (
        <div className="mt-2 rounded-lg border border-cyan-400/20 bg-cyan-500/5 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/50">Extra per month</span>
            <span className="text-cyan-300 font-semibold tabular-nums">{formatCurrency(extra)}</span>
          </div>
          <input
            type="range" min={0} max={500} step={10} aria-label="Extra monthly payment" value={extra}
            onChange={(e) => setExtra(Number(e.target.value))}
            className="w-full mt-2 accent-cyan-400"
          />
          <p className="mt-2 text-xs text-white/60">
            {Number.isFinite(payoff.months)
              ? <>Payoff in <strong className="text-white">{payoff.months} mo</strong> (was {baselinePayoff.months} mo){plan.expired && <> · interest paid ~{formatCurrency(payoff.totalInterest)}</>}</>
              : 'Add a payment amount to see a payoff estimate.'}
          </p>
          {plan.expired && <p className="mt-1 text-xs text-white/55">Expired-plan estimate assumes a baseline payment of max($25, 2% of balance) plus your extra — the card provider doesn't expose a real per-plan minimum once expired.</p>}
        </div>
      )}
    </div>
  )
}

const DEALT_SESSION_KEY = 'clarity-plans-dealt'

/** Full card account panel — balance/available/min-payment header plus a grid of its plans. First render each session, plan cards "deal" in like being dealt a hand of cards. */
export function CreditCardAccountPanel({ card, delay = 0 }: { card: CreditCardAccount; delay?: number }) {
  const { state } = useStore()
  const [dealt] = useState(() => {
    try {
      const already = sessionStorage.getItem(DEALT_SESSION_KEY) === '1'
      if (!already) sessionStorage.setItem(DEALT_SESSION_KEY, '1')
      return !already
    } catch {
      return false
    }
  })

  // Coordinator follow-up, real gap Deep found: recording a real $250 payment against this
  // card correctly dropped its balance, but "Min Payment" showed the same static figure —
  // nothing was tracking payments made THIS cycle against the minimum. A minimum payment is a
  // per-cycle requirement, satisfied once enough has been paid, not a number to literally
  // subtract from — see minPaymentCycleStatus()'s doc comment in logic.ts for the full cycle
  // boundary logic (since the last due date, approximated as one real calendar month back).
  const minStatus = minPaymentCycleStatus(card, state.paymentRecords, todayIso())
  const minPercent = card.minPayment > 0 ? Math.min(100, (minStatus.cycleToDatePayments / card.minPayment) * 100) : 100

  return (
    <StatCard label={card.name} glow="purple" delay={delay}>
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div>
          <div className="text-xs text-white/55 uppercase tracking-wide">Balance</div>
          <div className="text-lg font-bold tabular-nums text-white">{formatCurrency(card.balance)}</div>
        </div>
        <div>
          <div className="text-xs text-white/55 uppercase tracking-wide">Available</div>
          <div className="text-lg font-bold tabular-nums text-cyan-300">{formatCurrency(card.availableToSpend)}</div>
        </div>
        <div>
          <div className="text-xs text-white/55 uppercase tracking-wide">Min Payment</div>
          {card.minPayment > 0 ? (
            <div className="flex items-center gap-2 mt-1">
              <RadialProgress
                percent={minPercent}
                color={minStatus.met ? '#34d399' : '#f59e0b'}
                size={44}
                strokeWidth={5}
                centerLabel={minStatus.met ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : undefined}
              />
              <div>
                {minStatus.met ? (
                  <div className="text-sm font-bold text-emerald-300">✓ Minimum payment met</div>
                ) : (
                  <>
                    <div className="text-lg font-bold tabular-nums text-amber-300">{formatCurrency(minStatus.remaining)}</div>
                    <div className="text-xs text-white/55">of {formatCurrency(card.minPayment)} still owed this cycle</div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="text-lg font-bold tabular-nums text-amber-300">None due</div>
          )}
          {card.minPaymentDueDate && (
            <div className="mt-1">
              <DueBadge dueDateIso={card.minPaymentDueDate} />
            </div>
          )}
        </div>
        <div>
          <div className="text-xs text-white/55 uppercase tracking-wide">Expired Plan Rate</div>
          <div className="text-lg font-bold tabular-nums text-rose-300">{(card.rates.expiredPlanRate * 100).toFixed(2)}% p.a.</div>
        </div>
      </div>

      {/* #8 expanded — a real payment here reduces card.balance / increases availableToSpend.
          Reduces the CARD's overall balance, not each plan individually — Rewards Card doesn't
          publish how it allocates a payment across concurrent plans, so this app doesn't guess. */}
      <div className="mt-3">
        <RecordPaymentButton targetType="creditCard" targetId={card.id} targetLabel={card.name} defaultAmount={card.minPayment > 0 ? card.minPayment : undefined} />
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
        {card.plans.map((plan, i) => (
          <div key={plan.id} className={dealt ? 'card-deal-in' : undefined} style={dealt ? { animationDelay: `${0.08 * i}s` } : undefined}>
            <InstallmentPlanCard plan={plan} delay={dealt ? 0 : 0.05 * i} expiredPlanRate={card.rates.expiredPlanRate} />
          </div>
        ))}
      </div>
    </StatCard>
  )
}

/**
 * Plain device repayment card — deliberately neutral, no risk overlay (it's a straight
 * repayment, not interest-bearing). Round 21: added `onRemove` — this card had no way to
 * be cleared before, so a device that finished paying off (0 payments remaining) or was
 * added by mistake just sat here permanently.
 */
export function DeviceRepaymentCard({
  device,
  delay = 0,
  onRemove,
  onUpdate,
}: {
  device: DeviceRepayment
  delay?: number
  onRemove?: () => void
  onUpdate?: (patch: Partial<DeviceRepayment>) => void
}) {
  const progress = device.paymentsTotal > 0 ? ((device.paymentsTotal - device.paymentsRemaining) / device.paymentsTotal) * 100 : 0
  const paidOff = device.paymentsRemaining <= 0
  return (
    <StatCard label={device.name || 'Device Repayment'} glow={paidOff ? 'success' : 'cyan'} delay={delay} tilt={!onUpdate}>
      {onUpdate && (
        <input
          aria-label="Device name" value={device.name}
          onChange={(e) => onUpdate({ name: e.target.value })}
          placeholder="Device name"
          className="mt-3 bg-transparent outline-none text-sm font-medium text-white/80 border-b border-white/10 focus:border-cyan-400/50 w-full"
        />
      )}
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-2 text-2xl font-bold tabular-nums text-cyan-200">
          <BillIcon name={device.name} className="w-5 h-5" />
          {onUpdate ? (
            <input
              type="number"
              step="0.01"
              aria-label={`${device.name} monthly amount`} value={device.monthlyAmount}
              onChange={(e) => onUpdate({ monthlyAmount: parseFloat(e.target.value) || 0 })}
              className="bg-transparent outline-none border-b border-transparent focus:border-cyan-400/50 w-20 tabular-nums"
            />
          ) : (
            formatCurrency(device.monthlyAmount)
          )}
          <span className="text-sm text-white/55">/mo</span>
        </span>
        <span className="text-white/55 text-xs flex flex-wrap items-center gap-1">
          {paidOff ? (
            <span className="text-emerald-300 font-medium">Paid off</span>
          ) : onUpdate ? (
            <>
              <input
                type="number"
                min={0}
                aria-label={`${device.name} payments remaining`} value={device.paymentsRemaining}
                onChange={(e) => onUpdate({ paymentsRemaining: Math.max(0, Number(e.target.value) || 0) })}
                className="bg-transparent outline-none border-b border-transparent focus:border-cyan-400/50 w-10 tabular-nums text-right"
              />
              /
              <input
                type="number"
                min={1}
                aria-label={`${device.name} total payments`} value={device.paymentsTotal}
                onChange={(e) => onUpdate({ paymentsTotal: Math.max(1, Number(e.target.value) || 1) })}
                className="bg-transparent outline-none border-b border-transparent focus:border-cyan-400/50 w-10 tabular-nums text-right"
              />
              {' '}left
            </>
          ) : (
            `${device.paymentsRemaining}/${device.paymentsTotal} payments left`
          )}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <RadialProgress
          percent={progress}
          color={paidOff ? '#34d399' : '#22d3ee'}
          size={56}
          strokeWidth={5}
          centerLabel={<span className="text-xs font-bold tabular-nums text-white">{Math.round(progress)}%</span>}
        />
        <div className="flex-1 min-w-0">
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-xs text-white/55">{formatCurrency(device.remaining)} remaining — plain repayment, no interest.</p>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <RecordPaymentButton targetType="deviceRepayment" targetId={device.id} targetLabel={device.name} defaultAmount={device.monthlyAmount} />
        {onRemove && (
          <button onClick={onRemove} title="Remove this device repayment" className="text-white/55 hover:text-rose-400 shrink-0">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </StatCard>
  )
}
