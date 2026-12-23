import { addDaysIso, incomeOnDate, projectBalanceSeries, recurringBillsDueOnDate, round2 } from './logic'
import type { AppState } from './store'

export type Sky = 'sun' | 'cloud' | 'rain' | 'storm'
export interface WeatherItem { date: string; name: string; amount: number }
export interface WeatherWeek {
  start: string; end: string; sky: Sky
  /** Lowest projected end-of-day balance in the week. */
  low: number; lowDate: string
  close: number; moneyIn: number; moneyOut: number
  items: WeatherItem[]
  /** Money the forecast puts aside for bills that come every month or two. */
  setAside: number
}

/**
 * The next weeks as weather, from the same day-by-day projection as the Cash-Flow Forecast:
 * storm = the balance goes below zero; rain = less than half a usual week's outgoings is left on the lowest day;
 * cloud = more goes out than comes in; sun = everything else.
 */
export function moneyWeather(state: Pick<AppState, 'accounts' | 'bills' | 'periodicBills' | 'oneOffEntries' | 'incomeAnchor'>, today: string, weeks = 6): WeatherWeek[] {
  const open = state.accounts.filter((a) => a.countsTowardLiveFunds).reduce((s, a) => s + a.value, 0)
  const series = projectBalanceSeries(open, today, weeks * 7, state.bills, state.periodicBills, state.oneOffEntries, state.incomeAnchor)
  let before = open
  const out = Array.from({ length: weeks }, (_, w): WeatherWeek => {
    const days = series.slice(w * 7, w * 7 + 7), items: WeatherItem[] = []
    for (const { date } of days) {
      const pay = incomeOnDate(date, state.incomeAnchor)
      if (pay > 0) items.push({ date, name: 'Payday', amount: pay })
      for (const b of recurringBillsDueOnDate(state.bills, date)) items.push({ date, name: b.name, amount: -b.amount })
      for (const e of state.oneOffEntries) if (e.date === date) items.push({ date, name: e.description, amount: e.amount })
    }
    const lowest = days.reduce((a, b) => (b.balance < a.balance ? b : a)), close = days[days.length - 1].balance
    const listed = items.reduce((s, i) => s + i.amount, 0)
    const setAside = Math.max(0, round2(before + listed - close))
    const moneyIn = round2(items.reduce((s, i) => s + Math.max(0, i.amount), 0))
    const moneyOut = round2(items.reduce((s, i) => s + Math.max(0, -i.amount), 0) + setAside)
    before = close
    return { start: addDaysIso(today, w * 7), end: addDaysIso(today, w * 7 + 6), sky: 'sun', low: lowest.balance, lowDate: lowest.date, close, moneyIn, moneyOut, items, setAside }
  })
  const usual = out.reduce((s, w) => s + w.moneyOut, 0) / Math.max(1, weeks)
  for (const w of out) w.sky = w.low < 0 ? 'storm' : w.low < usual / 2 ? 'rain' : w.moneyOut > w.moneyIn ? 'cloud' : 'sun'
  return out
}
