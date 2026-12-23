import type { RecurringBill, TaxBracket, IncomeAnchor, CreditCardAccount, DeviceRepayment, PeriodicBill, Account } from './types'

/**
 * NZ income tax brackets — 2026-27 tax year (1 Apr 2026 - 31 Mar 2027).
 * Verified live via WebSearch 2026-09-10 (IRD schedule effective since the
 * bottom-three-bracket lift of 31 Jul 2024; unchanged into 2026-27).
 * Sources checked: salaries.co.nz, taxaccountants.co.nz, nztax.tools, aba.org.nz.
 */
export const NZ_TAX_BRACKETS: TaxBracket[] = [
  { upTo: 15600, rate: 0.105 },
  { upTo: 53500, rate: 0.175 },
  { upTo: 78100, rate: 0.30 },
  { upTo: 180000, rate: 0.33 },
  { upTo: null, rate: 0.39 },
]

/** NZ ACC Earner's Levy — 2026-27 rate, verified live 2026-09-10. */
export const NZ_ACC_LEVY_RATE = 0.0175
export const NZ_ACC_LEVY_CAP = 156641

/**
 * AU resident income tax brackets — 2026-27 income year (1 Jul 2026 - 30 Jun 2027).
 * Verified live via WebSearch 2026-09-10: new bottom rate cut from 16% to 15%
 * effective 1 Jul 2026. Sources checked: superguide.com.au, austax.tools, ozcalc.com.au.
 */
export const AU_TAX_BRACKETS: TaxBracket[] = [
  { upTo: 18200, rate: 0 },
  { upTo: 45000, rate: 0.15 },
  { upTo: 135000, rate: 0.30 },
  { upTo: 190000, rate: 0.37 },
  { upTo: null, rate: 0.45 },
]

/** AU Medicare levy — verified live 2026-09-10. */
export const AU_MEDICARE_LEVY_RATE = 0.02
export const AU_MEDICARE_LEVY_LOW_THRESHOLD = 28011 // single, 2026-27, phase-in

/** AU Low Income Tax Offset — verified live 2026-09-10 (2026-27 year). */
export const AU_LITO_MAX = 700
export const AU_LITO_FULL_THRESHOLD = 37500
export const AU_LITO_ZERO_THRESHOLD = 66667
// LITO phases out in two stages between the thresholds above.
export const AU_LITO_TAPER_STAGE1_END = 45000
export const AU_LITO_TAPER_RATE_1 = 0.05 // 5c per $1 from 37,500 to 45,000
export const AU_LITO_TAPER_RATE_2 = 0.015 // 1.5c per $1 from 45,000 to 66,667

/** GST rates */
export const NZ_GST_RATE = 0.15
export const AU_GST_RATE = 0.10

/**
 * Example recurring bills. Every figure in this file is invented: this code is public, so real
 * household figures must never be added here. Gas and Electricity are usage-metered periodic
 * bills (see SEED_PERIODIC_BILLS). Card rows exist only so the minimum payment counts as an
 * outflow in Upcoming Payments. Ids are kept stable because saved data is matched by bill id.
 */
export const SEED_BILLS: RecurringBill[] = [
  { id: 'bill-rent', name: 'Rent', amount: 1800, frequency: 'monthly', dueDay: 1, dueDayIsEstimate: true, category: 'housing', active: true, owner: 'shared', paymentMethod: 'manual' },
  {
    id: 'bill-internet-mobile', name: 'Internet & Mobile', amount: 89, frequency: 'monthly', dueDay: 1, dueDayIsEstimate: true, category: 'utilities', active: true,
    note: 'Varies a little from month to month.',
    owner: 'shared', paymentMethod: 'manual',
  },
  { id: 'bill-water', name: 'Water', amount: 45, frequency: 'monthly', dueDay: 1, dueDayIsEstimate: true, category: 'utilities', active: true, owner: 'shared', paymentMethod: 'manual' },
  { id: 'bill-spotify', name: 'Spotify', amount: 15, frequency: 'monthly', dueDay: 2, dueDayIsEstimate: false, category: 'subscription', active: true, owner: 'shared', paymentMethod: 'direct-debit' },
  { id: 'bill-google-one', name: 'Google One', amount: 4, frequency: 'monthly', dueDay: 12, dueDayIsEstimate: false, category: 'subscription', active: true, owner: 'shared', paymentMethod: 'direct-debit' },
  { id: 'bill-car-insurance', name: 'Car Insurance', amount: 110, frequency: 'monthly', dueDay: 1, dueDayIsEstimate: true, category: 'insurance', active: true, owner: 'shared', paymentMethod: 'direct-debit' },
  { id: 'bill-contents-home-insurance', name: 'Contents Home Insurance', amount: 40, frequency: 'monthly', dueDay: 1, dueDayIsEstimate: true, category: 'insurance', active: true, owner: 'shared', paymentMethod: 'direct-debit' },
  {
    id: 'bill-sample-a', name: 'Rewards Card A', amount: 180.33, frequency: 'monthly', dueDay: 17, dueDayIsEstimate: false, category: 'debt', active: true,
    note: 'Example minimum payment. Full card + plan breakdown is in the Installment Plans section below.',
    owner: 'deep', paymentMethod: 'manual',
  },
  {
    id: 'bill-sample-b', name: 'Rewards Card B', amount: 0, frequency: 'monthly', dueDay: 1, dueDayIsEstimate: true, category: 'debt', active: true,
    note: 'No minimum payment currently required on this card. Two plans on it are already expired and accruing 29.99% p.a. — see Installment Plans below.',
    owner: 'mimi', paymentMethod: 'manual',
  },
  { id: 'bill-gym', name: 'Gym', amount: 30, frequency: 'fortnightly', dueDay: 1, dueDayIsEstimate: true, category: 'subscription', active: true, owner: 'shared' },
  {
    id: 'bill-app-subscription', name: 'App subscription', amount: 20, frequency: 'monthly', dueDay: 24, dueDayIsEstimate: false, category: 'subscription', active: true,
    owner: 'deep',
  },
]

/**
 * Household ownership is a judgment call for every bill except the two GEM
 * VISA rows (unambiguous — each card is explicitly Deep's or Mimi's). Every
 * other bill defaults to 'shared' at a 50/50 split as a
 * correctable default (see
 * `sharedSplitDeepPercent` on each bill, editable per-bill in the UI).
 */

/**
 * Judgment call, not Deep's own number: a plan is flagged "Expiry Risk" (amber)
 * when its required-monthly-payment (remaining ÷ months remaining) is at or
 * above this figure. In the examples, the $4,800 plan over 4 months ($1,200/mo) flags and the $750 plan
 * over 3 months ($250/mo) does not.
 */
export const INSTALLMENT_AMBER_RISK_THRESHOLD_PER_MONTH = 1000

/** Example cards, invented. They cover normal, high-risk and expired plans. */
export const SEED_CREDIT_CARDS: CreditCardAccount[] = [
  {
    id: 'card-sample-a',
    name: 'Rewards Card A',
    balance: 6400.25,
    availableToSpend: 599.75,
    minPayment: 180.33,
    minPaymentDueDate: '2026-09-17',
    rates: { purchase: 0.2899, cashAdvance: 0.2999, interestFreePlan: 0, expiredPlanRate: 0.2999 },
    plans: [
      { id: 'plan-deep-1', name: 'Purchases May–Jun 2026', total: 900.00, remaining: 750.00, monthsTotal: 6, monthsRemaining: 3, expired: false },
      { id: 'plan-deep-2', name: 'Purchases Jun–Jul 2026', total: 4800.00, remaining: 4800.00, monthsTotal: 6, monthsRemaining: 4, expired: false },
      { id: 'plan-deep-3', name: 'Appliance store', total: 2400.00, remaining: 1200.00, monthsTotal: 50, monthsRemaining: 25, expired: false },
      { id: 'plan-deep-4', name: 'Furniture store', total: 1000.00, remaining: 580.00, monthsTotal: 50, monthsRemaining: 29, expired: false },
    ],
    owner: 'deep',
  },
  {
    id: 'card-sample-b',
    name: 'Rewards Card B',
    balance: 2150.50,
    creditLimit: 4000,
    availableToSpend: 1849.50,
    minPayment: 0,
    rates: { purchase: 0.2899, cashAdvance: 0.2999, interestFreePlan: 0, expiredPlanRate: 0.2999 },
    plans: [
      { id: 'plan-mimi-1', name: 'Interest free plan #1', total: 250.00, remaining: 160.00, monthsTotal: 0, monthsRemaining: 0, expired: true },
      // Remaining ($495) is HIGHER than total ($400) — interest has already
      // accrued onto the balance since expiry. Shown honestly, never clamped to plan total.
      { id: 'plan-mimi-2', name: 'Interest free plan #2', total: 400.00, remaining: 495.00, monthsTotal: 0, monthsRemaining: 0, expired: true },
    ],
    owner: 'mimi',
  },
]

/** Example device repayment, invented. No interest, no risk styling. */
export const SEED_DEVICE_REPAYMENTS: DeviceRepayment[] = [
  { id: 'device-phone', name: 'Phone', monthlyAmount: 35.00, remaining: 770.00, paymentsTotal: 36, paymentsRemaining: 22, owner: 'shared' },
]

/**
 * Example Gas and Electricity bills, invented. The smoothed fortnightly amount feeds Upcoming
 * Payments' Live Funds Available, not these lump figures (avoids double-counting).
 */
export const SEED_PERIODIC_BILLS: PeriodicBill[] = [
  {
    id: 'periodic-gas',
    name: 'Gas',
    pendingBill: { amount: 210.20, dueDate: '2026-09-17', periodStart: '2026-07-04', periodEnd: '2026-08-28' },
    gaugePeriodStart: '2026-08-29',
    gaugePeriodEnd: '2026-10-28',
    projectedCharge: 245.50,
    inCredit: false,
    creditAmount: 0,
    smoothingEnabled: true,
    owner: 'shared',
  },
  {
    id: 'periodic-electricity',
    name: 'Electricity',
    gaugePeriodStart: '2026-07-21',
    gaugePeriodEnd: '2026-10-20',
    projectedCharge: 260.40,
    inCredit: true,
    creditAmount: 40.40,
    smoothingEnabled: true,
    owner: 'shared',
  },
]

/**
 * Accounts — replaces the old flat HSBC/Overdraft/Savings balance list.
 * HSBC + Overdraft count toward Live Funds Available (the spendable buffer);
 * Savings and the three non-liquid assets do NOT (they're not meant to be
 * spent day-to-day) but all five count toward net worth. Car/Home/Other are
 * manually-maintained — there is no live market API wired in, by design;
 * Deep edits these himself and the UI says so.
 */
export const SEED_ACCOUNTS: Account[] = [
  { id: 'hsbc', name: 'HSBC', type: 'liquid', value: 0, countsTowardLiveFunds: true },
  { id: 'overdraft', name: 'Overdraft', type: 'liquid', value: 0, countsTowardLiveFunds: true },
  { id: 'savings', name: 'Savings', type: 'liquid', value: 0, countsTowardLiveFunds: false },
  { id: 'asset-car', name: 'Car', type: 'asset', value: 0, countsTowardLiveFunds: false, note: 'Manually maintained — no live market valuation.' },
  { id: 'asset-home', name: 'Home', type: 'asset', value: 0, countsTowardLiveFunds: false, note: 'Manually maintained — no live market valuation.' },
  { id: 'asset-other', name: 'Other', type: 'asset', value: 0, countsTowardLiveFunds: false, note: 'Manually maintained — no live market valuation.' },
]

/** Judgment call: the spend-pace alert flags a category once its spend-pace outruns elapsed-time-pace by more than this margin (10 percentage points). */
export const SPEND_PACE_ALERT_BUFFER = 0.10

/**
 * Judgment-call thresholds for the shared traffic-light due-date colour
 * system (`dueDateSeverity()` in logic.ts) — used by every bill/plan/due-date
 * UI element (Recurring Bills, Periodic Bill gauges, Rewards Card minimum
 * payments, Bill Calendar) so red/amber/green never drifts between
 * components. NOT Deep's own numbers — one constant each to retune.
 */
export const DUE_DATE_DANGER_WITHIN_DAYS = 2 // overdue, or due within this many days -> red
export const DUE_DATE_WARN_WITHIN_DAYS = 5 // due within this many days (outside the red window) -> amber

/** Financial health score component weights — see calcFinancialHealthScore() in logic.ts for the full documented formula. */
export const HEALTH_SCORE_WEIGHTS = {
  savingsRate: 0.30,
  debtToIncome: 0.25,
  billCoverage: 0.25,
  emergencyFund: 0.20,
}

export const CLARITY_PIN = '6304'

/**
 * Example income, invented: the anchor Friday is a combined payday ($500 weekly + $300
 * fortnightly). Every other Friday is combined, the ones between are weekly only.
 */
export const INCOME_ANCHOR: IncomeAnchor = {
  anchorDate: '2026-09-11',
  weeklyAmount: 500,
  fortnightlyBonusAmount: 300,
}

export const TODAY_OVERRIDE = '2026-09-10' // used only as a fallback reference
