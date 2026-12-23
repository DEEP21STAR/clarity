import { describe, expect, it } from 'vitest'
import { neededPerFortnight, nextFortnightPayday, planGoal, sliderTop } from './goalPlan'
const A = '2026-09-11' // a fortnightly payday, a Friday

describe('goal plan', () => {
  it('finds the next fortnightly payday, counting today', () => {
    expect(nextFortnightPayday('2026-09-11', A)).toBe('2026-09-11')
    expect(nextFortnightPayday('2026-09-12', A)).toBe('2026-09-25')
    expect(nextFortnightPayday('2026-09-18', A)).toBe('2026-09-25') // the weekly-only Friday is skipped
  })
  it('counts fortnights and lands on a payday', () => {
    expect(planGoal(1000, 250, '2026-09-12', A)).toEqual({ fortnights: 4, date: '2026-11-06' })
    expect(planGoal(1001, 250, '2026-09-12', A)?.fortnights).toBe(5)
    expect(planGoal(0.3, 0.1, '2026-09-12', A)?.fortnights).toBe(3) // no rounding slip into a fourth
  })
  it('says never rather than guessing', () => {
    expect(planGoal(1000, 0, '2026-09-12', A)).toBeNull()
    expect(planGoal(1e6, 1, '2026-09-12', A)).toBeNull()
    expect(planGoal(0, 0, '2026-09-12', A)).toEqual({ fortnights: 0, date: '2026-09-12' })
  })
  it('the needed amount really does make the date', () => {
    for (const target of ['2026-09-25', '2026-10-01', '2027-11-01']) {
      const need = neededPerFortnight(21800, target, '2026-09-12', A)!
      expect(planGoal(21800, need, '2026-09-12', A)!.date <= target).toBe(true)
      expect(planGoal(21800, need - 0.02, '2026-09-12', A)!.date > target).toBe(true)
    }
    expect(neededPerFortnight(500, '2026-09-20', '2026-09-12', A)).toBeNull()
  })
  it('slider reaches past the coin and the needed amount', () => {
    for (const [l, c, n] of [[21800, 650, 900], [5100, 1500, null], [30, 10, 5], [100, 0, null]] as const) {
      const t = sliderTop(l, c, n); expect(t % 50).toBe(0); expect(t).toBeGreaterThanOrEqual(Math.min(l, Math.max(c, n ?? 0)))
    }
  })
})
