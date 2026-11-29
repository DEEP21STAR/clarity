/** "Show safe-to-spend on my desk display": posts three numbers to a feed on THIS computer. Off by default; nothing else leaves the browser. */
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

export interface SafePayload { safe: number; perDay: number; days: number }
/** Round for the wire: whole cents, finite numbers only, days 0..31. Returns null if anything is unusable. */
export function buildSafePayload(liveFunds: number, perDay: number, days: number): SafePayload | null {
  if (![liveFunds, perDay, days].every((n) => Number.isFinite(n))) return null
  return { safe: Math.round(liveFunds * 100) / 100, perDay: Math.round(Math.max(0, perDay) * 100) / 100, days: Math.min(31, Math.max(0, Math.round(days))) }
}

/** Posts the numbers; every failure is swallowed (the display just keeps its last value for up to 20 minutes). */
export async function pushSafeToSpend(baseUrl: string, p: SafePayload): Promise<boolean> {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000)
    const r = await fetch(baseUrl.replace(/\/+$/, '') + '/push/clarity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p), signal: ctl.signal })
    clearTimeout(t)
    return r.ok
  } catch { return false }
}
