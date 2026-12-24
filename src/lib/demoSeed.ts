import { DEFAULT_STATE, type AppState } from '@/lib/store'
import type { RecurringBill, SavingsGoal, Transaction } from '@/lib/types'
import { todayIso } from '@/lib/utils'

/** Separate storage key: the demo never reads or writes the real 'clarity-dashboard-state-v5'. */
export const DEMO_STORAGE_KEY = 'clarity-demo-state-v1'

const iso = (offsetDays: number): string => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export { isDemoSearch as isDemoUrl } from '@/lib/demoStorage'

/**
 * A believable sample household ("Alex & Sam", Aotearoa) built from scratch. Deliberately does NOT spread
 * DEFAULT_STATE's seeded bills/cards, which are the owner's own real placeholders. Dates are relative to today
 * so the demo always looks current: bills are due in the next weeks, goals have dates ahead, transactions are recent.
 */
export function buildDemoSeed(): AppState {
  const mk = (id: string, name: string, amount: number, dueDay: number, category: RecurringBill['category'], pay: 'direct-debit' | 'manual' = 'direct-debit'): RecurringBill => (
    { id, name, amount, frequency: 'monthly', dueDay, dueDayIsEstimate: false, category, active: true, owner: 'shared', paymentMethod: pay }
  )
  const bills: RecurringBill[] = [
    mk('d-rent', 'Rent', 2100, 3, 'housing'),
    mk('d-power', 'Power', 165, 12, 'utilities'),
    mk('d-internet', 'Internet', 85, 18, 'utilities'),
    mk('d-phone', 'Phone plan', 59, 21, 'utilities'),
    mk('d-insure', 'Contents insurance', 48, 9, 'insurance'),
    mk('d-stream', 'Streaming', 24, 15, 'subscription'),
    mk('d-gym', 'Gym', 18, 6, 'subscription', 'manual'),
  ]
  const tx = (n: number, desc: string, amount: number, category: string): Transaction => ({ id: `d-tx-${n}`, date: iso(-n), description: desc, amount, category, mode: 'personal' })
  const transactions: Transaction[] = [
    tx(1, 'Supermarket', -142.8, 'Food'), tx(2, 'Fuel', -78.4, 'Fuel'), tx(3, 'Coffee', -9.5, 'Food'), tx(4, 'Pay', 1850, 'Income'),
    tx(5, 'Takeaways', -46, 'Food'), tx(6, 'Pharmacy', -23.1, 'Personal'), tx(8, 'Supermarket', -118.35, 'Food'), tx(9, 'Fuel', -64, 'Fuel'),
    tx(11, 'Pay', 1850, 'Income'), tx(12, 'Clothing', -89, 'Personal'), tx(14, 'Supermarket', -131.2, 'Food'),
  ]
  const goals: SavingsGoal[] = [
    { id: 'd-goal-holiday', name: 'Rarotonga holiday', targetAmount: 4000, contributedAmount: 1650, fundedThisPeriod: 100, targetDate: iso(150), category: 'holiday' },
    { id: 'd-goal-safety', name: 'Emergency fund', targetAmount: 10000, contributedAmount: 6200, fundedThisPeriod: 75, targetDate: iso(300) },
    { id: 'd-goal-bike', name: 'New e-bike', targetAmount: 1800, contributedAmount: 1800, fundedThisPeriod: 0 },
  ]
  return {
    ...DEFAULT_STATE,
    country: 'NZ',
    bills,
    accounts: [
      { id: 'hsbc', name: 'Everyday account', type: 'liquid', value: 2380, countsTowardLiveFunds: true },
      { id: 'overdraft', name: 'Overdraft', type: 'liquid', value: 0, countsTowardLiveFunds: true },
      { id: 'savings', name: 'Savings', type: 'liquid', value: 7850, countsTowardLiveFunds: false },
      { id: 'asset-car', name: 'Car', type: 'asset', value: 9500, countsTowardLiveFunds: false, note: 'Sample value.' },
      { id: 'asset-home', name: 'Home', type: 'asset', value: 0, countsTowardLiveFunds: false },
      { id: 'asset-other', name: 'Other', type: 'asset', value: 1200, countsTowardLiveFunds: false },
    ],
    creditCards: [],
    deviceRepayments: [],
    periodicBills: [],
    transactions,
    savingsGoals: goals,
    oneOffEntries: [],
    shoppingList: [
      { id: 'demo-shop-1', name: 'Milk', price: 4.5, done: true }, { id: 'demo-shop-2', name: 'Bread', price: 3.8, done: true }, { id: 'demo-shop-3', name: 'Chicken', price: 16, done: true },
      { id: 'demo-shop-4', name: 'Kūmara', price: 6.2, done: false }, { id: 'demo-shop-5', name: 'Coffee', price: 12.5, done: false }, { id: 'demo-shop-6', name: 'Apples', price: 5.4, done: false },
    ],
    netWorthHistory: [],
    healthScoreHistory: [],
    sinkingFunds: [],
    paymentRecords: [],
    savingsGoal: 10000,
    grossAnnualIncome: 96000,
    incomeAnchor: { anchorDate: todayIso(), weeklyAmount: 925, fortnightlyBonusAmount: 0 },
    categoryBudgets: { Food: { monthly: 700 }, Fuel: { monthly: 260 }, Personal: { monthly: 200 } },
    spendTracker: { food: 0, fuel: 0, personal: 0, periodStart: todayIso() },
    streak: { current: 4, best: 9, lastCheckedDate: '', milestonesHit: [] },
    primaryName: 'Alex',
    secondaryName: 'Sam',
    primaryColor: 'neutral',
    secondaryColor: 'neutral',
  }
}
