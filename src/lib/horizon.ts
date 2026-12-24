import { addDaysIso, incomeOnDate, isBillInstancePaid, projectBalanceSeries, recurringBillsDueOnDate, round2 } from './logic'
import type { AppState } from './store'

export interface HorizonEvent { key: string; day: number; name: string; amount: number; kind: 'bill' | 'payday' | 'in' | 'out'; paid: boolean }
export interface HorizonDay { date: string; balance: number; events: HorizonEvent[] }

/** The next days, one by one: what lands, what leaves, and the balance after it. Same day-by-day projection as the Cash-Flow Forecast. */
export function buildHorizon(state: Pick<AppState, 'accounts' | 'bills' | 'periodicBills' | 'oneOffEntries' | 'incomeAnchor' | 'paymentRecords'>, today: string, days = 31): HorizonDay[] {
  const start = round2(state.accounts.filter((a) => a.countsTowardLiveFunds).reduce((s, a) => s + a.value, 0))
  return projectBalanceSeries(start, today, days, state.bills, state.periodicBills, state.oneOffEntries, state.incomeAnchor).map((p, day) => {
    const date = addDaysIso(today, day)
    const pay = incomeOnDate(date, state.incomeAnchor)
    const events: HorizonEvent[] = pay > 0 ? [{ key: `pay-${date}`, day, name: 'Payday', amount: pay, kind: 'payday', paid: false }] : []
    for (const b of recurringBillsDueOnDate(state.bills, date)) events.push({ key: `${b.id}-${date}`, day, name: b.name, amount: b.amount, kind: 'bill', paid: isBillInstancePaid(state.paymentRecords, b.id, date) })
    for (const o of state.oneOffEntries) if (o.date === date && o.amount) events.push({ key: `${o.id}-${date}`, day, name: o.description || 'One-off', amount: Math.abs(o.amount), kind: o.amount > 0 ? 'in' : 'out', paid: false })
    return { date, balance: p.balance, events }
  })
}
