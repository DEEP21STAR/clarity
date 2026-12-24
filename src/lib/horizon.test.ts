import { describe, expect, it } from 'vitest'
import { buildHorizon } from './horizon'
import { DEFAULT_STATE, normaliseState } from './store'
import { projectBalanceSeries } from './logic'
import { buildDemoSeed } from './demoSeed'

describe('buildHorizon', () => {
  const s = buildDemoSeed(), today = '2026-12-23', days = buildHorizon(s, today)
  it('matches the Cash-Flow Forecast day for day', () => {
    const start = s.accounts.filter((a) => a.countsTowardLiveFunds).reduce((n, a) => n + a.value, 0)
    expect(days.map((d) => d.balance)).toEqual(projectBalanceSeries(start, today, 31, s.bills, s.periodicBills, s.oneOffEntries, s.incomeAnchor).map((p) => p.balance))
    expect(days[0].date).toBe(today); expect(days).toHaveLength(31)
  })
  it('shows each monthly bill once in 31 days, with unique keys', () => {
    const bills = days.flatMap((d) => d.events).filter((e) => e.kind === 'bill')
    expect(bills).toHaveLength(s.bills.filter((b) => b.active).length)
    const keys = days.flatMap((d) => d.events.map((e) => e.key)); expect(new Set(keys).size).toBe(keys.length)
  })
  it('marks a paid bill, and tells money in from money out', () => {
    const b = s.bills[0], due = days.find((d) => d.events.some((e) => e.key.startsWith(b.id)))!
    const paid = buildHorizon({ ...s, paymentRecords: [{ id: 'p', targetType: 'bill', targetId: b.id, targetLabel: b.name, amount: b.amount, date: today, dueDateIso: due.date, recordedAt: today } as never], oneOffEntries: [{ id: 'o', date: today, description: 'Refund', amount: 40 }, { id: 'q', date: today, description: 'Gift', amount: -25 }] }, today)
    expect(paid.flatMap((d) => d.events).find((e) => e.key === `${b.id}-${due.date}`)?.paid).toBe(true)
    expect(paid[0].events.filter((e) => e.kind === 'in' || e.kind === 'out').map((e) => [e.kind, e.amount])).toEqual([['in', 40], ['out', 25]])
  })
})
describe('shopping list storage', () => {
  it('is empty for data saved before the list existed, and repairs damaged rows', () => {
    expect(normaliseState({}, DEFAULT_STATE).shoppingList).toEqual([])
    const l = normaliseState({ shoppingList: [null, { id: 'a', name: 'Milk', price: 'x', done: true }] as never }, DEFAULT_STATE).shoppingList
    expect(l).toHaveLength(1); expect(Number.isFinite(l[0].price)).toBe(true)
  })
})
