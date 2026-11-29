/** "Show my money on my desk display": posts three numbers to a feed on THIS computer. Off by default; nothing else leaves the browser. */
export interface DisplayLink { enabled: boolean; url: string }
export const DISPLAY_LINK_KEY = 'clarity-display-link-v1'
export const DEFAULT_FEED = 'http://127.0.0.1:8780'

export function loadDisplayLink(): DisplayLink {
  try {
    const raw = JSON.parse(localStorage.getItem(DISPLAY_LINK_KEY) ?? 'null')
    if (raw && typeof raw === 'object') return { enabled: raw.enabled === true, url: typeof raw.url === 'string' && /^https?:\/\//.test(raw.url) ? raw.url.slice(0, 200) : DEFAULT_FEED }
  } catch { /* fall through */ }
  return { enabled: false, url: DEFAULT_FEED }
}
export function saveDisplayLink(l: DisplayLink): void {
  try { localStorage.setItem(DISPLAY_LINK_KEY, JSON.stringify(l)) } catch { /* private window: it simply resets */ }
}

import type { PeriodicBill, RecurringBill, SavingsGoal } from './types'
import { daysBetweenIso, nextMonthlyDueDate } from './logic'

export interface AppTile { id: string; label: string; l2: string; value: string; fill: number; rgb: string }

/** Next bill due (monthly bills and pending periodic ones) and the top savings goal, as the round display's tiles. Pure. */
export function buildAppTiles(bills: readonly RecurringBill[], periodic: readonly PeriodicBill[], goals: readonly SavingsGoal[], todayIso: string): AppTile[] {
  const tiles: AppTile[] = []
  const due: { name: string; amount: number; days: number }[] = []
  for (const b of bills) {
    if (!b.active || b.frequency !== 'monthly') continue
    try { due.push({ name: b.name, amount: b.amount, days: daysBetweenIso(todayIso, nextMonthlyDueDate(b.dueDay, todayIso)) }) } catch { /* skip a bill with bad data */ }
  }
  for (const pb of periodic) {
    if (!pb.pendingBill) continue
    const days = daysBetweenIso(todayIso, pb.pendingBill.dueDate)
    if (Number.isFinite(days)) due.push({ name: pb.name, amount: pb.pendingBill.amount, days })
  }
  due.sort((a, b) => a.days - b.days)
  const next = due.find((d) => Number.isFinite(d.days))
  if (next) {
    const overdue = next.days < 0
    const value = overdue ? 'Late' : next.days === 0 ? 'Today' : next.days === 1 ? 'Tmrw' : `${next.days}d`
    const amt = ` $${Math.round(next.amount)}`
    const l2 = (next.name.slice(0, Math.max(3, 24 - amt.length)).trimEnd() + amt).slice(0, 24) // cut the name, never the amount
    tiles.push({ id: 'bill', label: overdue ? 'Bill overdue' : 'Next bill', l2, value, fill: overdue ? 1 : Math.max(0, Math.min(1, 1 - next.days / 30)), rgb: overdue || next.days <= 1 ? 'fb7185' : 'fbbf24' })
  }
  const open = goals.filter((g) => g.targetAmount > 0 && g.contributedAmount < g.targetAmount)
  const top = [...open].sort((a, b) => b.contributedAmount / b.targetAmount - a.contributedAmount / a.targetAmount)[0]
  if (top) {
    const pct = Math.max(0, Math.min(1, top.contributedAmount / top.targetAmount))
    tiles.push({ id: 'goal', label: top.name.slice(0, 26), l2: `$${Math.round(top.contributedAmount)} of $${Math.round(top.targetAmount)}`.slice(0, 24), value: `${Math.round(pct * 100)}%`, fill: pct, rgb: 'a78bfa' })
  }
  return tiles
}

export interface SafePayload { safe: number; perDay: number; days: number }
/** Round for the wire: whole cents, finite numbers only, days 0..31. Returns null if anything is unusable. */
export function buildSafePayload(liveFunds: number, perDay: number, days: number): SafePayload | null {
  if (![liveFunds, perDay, days].every((n) => Number.isFinite(n))) return null
  return { safe: Math.round(liveFunds * 100) / 100, perDay: Math.round(Math.max(0, perDay) * 100) / 100, days: Math.min(31, Math.max(0, Math.round(days))) }
}

/** Only addresses on this computer or your home network are allowed, so the numbers can never be sent to the internet. */
export function isLocalFeedUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
    const h = u.hostname.replace(/^\[|\]$/g, '').toLowerCase()
    if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h === '::1') return true
    const m = h.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/)
    if (!m) return false
    const a = Number(m[1]), b = Number(m[2])
    return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
  } catch { return false }
}

/** Posts the bill and goal tiles through the feed's app route. Same local-only rule and silent failure as the safe-to-spend push. */
export async function pushAppTiles(baseUrl: string, tiles: AppTile[]): Promise<boolean> {
  if (!isLocalFeedUrl(baseUrl)) return false // an empty list is sent on purpose: it clears stale tiles on the display
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000)
    const r = await fetch(baseUrl.replace(/\/+$/, '') + '/push/app', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'clarity', tiles }), signal: ctl.signal })
    clearTimeout(t)
    return r.ok
  } catch { return false }
}

/** Tells the feed to forget the money numbers (used when the link is switched off). */
export async function clearSafeToSpend(baseUrl: string): Promise<boolean> {
  if (!isLocalFeedUrl(baseUrl)) return false
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000)
    const r = await fetch(baseUrl.replace(/\/+$/, '') + '/push/clarity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clear: true }), signal: ctl.signal })
    clearTimeout(t)
    return r.ok
  } catch { return false }
}

/** Posts the numbers; every failure is swallowed (the display just keeps its last value for up to 20 minutes). */
export async function pushSafeToSpend(baseUrl: string, p: SafePayload): Promise<boolean> {
  if (!isLocalFeedUrl(baseUrl)) return false
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000)
    const r = await fetch(baseUrl.replace(/\/+$/, '') + '/push/clarity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p), signal: ctl.signal })
    clearTimeout(t)
    return r.ok
  } catch { return false }
}
