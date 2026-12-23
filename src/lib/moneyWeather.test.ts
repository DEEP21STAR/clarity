import { describe, expect, it } from 'vitest'
import { moneyWeather } from './moneyWeather'
import { projectBalanceSeries } from './logic'
import type { AppState } from './store'

const T = '2026-09-10'
const bill = (over: object) => ({ id: 'b', name: 'Rent', amount: 500, dueDay: 20, frequency: 'monthly', active: true, ...over })
const make = (over: object) => ({ accounts: [{ id: 'a', name: 'A', value: 1000, countsTowardLiveFunds: true }], bills: [], periodicBills: [], oneOffEntries: [], incomeAnchor: { anchorDate: '2026-09-11', weeklyAmount: 600, fortnightlyBonusAmount: 500 }, ...over }) as unknown as AppState

describe('money weather', () => {
  it('each week closes exactly where the cash-flow forecast does', () => {
    const s = make({ bills: [bill({}), bill({ id: 'c', name: 'Phone', amount: 60, dueDay: 31 })], oneOffEntries: [{ id: 'o', date: '2026-09-15', description: 'Tyres', amount: -420 }] })
    const line = projectBalanceSeries(1000, T, 42, s.bills, s.periodicBills, s.oneOffEntries, s.incomeAnchor)
    const weeks = moneyWeather(s, T)
    expect(weeks).toHaveLength(6)
    let bal = 1000
    weeks.forEach((w, i) => {
      expect(w.close).toBe(line[i * 7 + 6].balance)
      expect(bal + w.moneyIn - w.moneyOut).toBeCloseTo(w.close, 2); bal = w.close
      expect(w.low).toBe(Math.min(...line.slice(i * 7, i * 7 + 7).map((p) => p.balance)))
    })
    expect(weeks[0].items.map((x) => x.name)).toEqual(['Payday', 'Tyres'])
  })
  it('uses this account\'s own payday, not the built-in one', () => {
    const s = make({ incomeAnchor: { anchorDate: '2026-09-16', weeklyAmount: 100, fortnightlyBonusAmount: 0 } })
    expect(moneyWeather(s, T)[0].items).toEqual([{ date: '2026-09-16', name: 'Payday', amount: 100 }])
  })
  it('names the sky by the rules', () => {
    const none = { anchorDate: '2026-09-11', weeklyAmount: 0, fortnightlyBonusAmount: 0 }
    expect(moneyWeather(make({}), T).every((w) => w.sky === 'sun')).toBe(true)
    expect(moneyWeather(make({ incomeAnchor: none, bills: [bill({ amount: 1200, dueDay: 12 })] }), T)[0].sky).toBe('storm')
    expect(moneyWeather(make({ incomeAnchor: none, bills: [bill({ amount: 950, dueDay: 12 })] }), T)[0].sky).toBe('rain')
    expect(moneyWeather(make({ incomeAnchor: none, bills: [bill({ amount: 200, dueDay: 12 })] }), T)[0].sky).toBe('cloud')
  })
})
