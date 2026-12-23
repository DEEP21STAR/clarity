import { addDaysIso, daysBetweenIso, isCombinedPayday } from './logic'

export interface GoalPlan { fortnights: number; date: string }

/** The next fortnightly payday, counting today. */
export function nextFortnightPayday(today: string, anchorDate: string): string {
  for (let i = 0; i < 14; i++) if (isCombinedPayday(addDaysIso(today, i), anchorDate)) return addDaysIso(today, i)
  return today // only when the stored payday is not a real date
}

/** When a goal is reached by putting `amount` in every fortnightly payday. Null when it never would be, or not within 50 years. */
export function planGoal(left: number, amount: number, today: string, anchorDate: string): GoalPlan | null {
  if (left <= 0) return { fortnights: 0, date: today }
  if (!(amount > 0)) return null
  const fortnights = Math.ceil(Math.round((left / amount) * 1e6) / 1e6)
  if (fortnights > 1300) return null
  return { fortnights, date: addDaysIso(nextFortnightPayday(today, anchorDate), (fortnights - 1) * 14) }
}

/** The amount needed each fortnightly payday to be done by `target`. Null when no payday is left before it. */
export function neededPerFortnight(left: number, target: string, today: string, anchorDate: string): number | null {
  if (left <= 0) return 0
  const span = daysBetweenIso(nextFortnightPayday(today, anchorDate), target)
  if (!(span >= 0)) return null
  return Math.ceil((left / (Math.floor(span / 14) + 1)) * 100) / 100
}

/** A slider top that is a round number and leaves room above both today's coin and the amount needed. */
export function sliderTop(left: number, coin: number, needed: number | null): number {
  const want = Math.max(50, Math.min(Math.max(coin * 2.5, (needed ?? 0) * 1.6, left / 26), Math.max(left, coin)))
  const step = want > 2000 ? 500 : want > 400 ? 100 : 50
  return Math.ceil(want / step) * step
}
