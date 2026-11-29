/**
 * Demo isolation. When the page is opened with ?demo=1, localStorage is replaced by a view of the real storage with every
 * key under a private "clarity-demo:" prefix, so a demo visit can neither read nor write any real Clarity key (state,
 * last-visit baseline, celebration markers, dismissals, support-nudge memory...). This file must be the FIRST import in
 * main.tsx so it runs before any module touches localStorage.
 */
const PREFIX = 'clarity-demo:'

export function isDemoSearch(search: string): boolean {
  try { return new URLSearchParams(search).get('demo') === '1' } catch { return false }
}

if (typeof window !== 'undefined' && isDemoSearch(window.location.search)) {
  try {
    const real = window.localStorage
    const view = {
      get length() { let n = 0; for (let i = 0; i < real.length; i++) if (real.key(i)?.startsWith(PREFIX)) n++; return n },
      key(i: number) { const ks: string[] = []; for (let j = 0; j < real.length; j++) { const k = real.key(j); if (k?.startsWith(PREFIX)) ks.push(k.slice(PREFIX.length)) } return ks[i] ?? null },
      getItem(k: string) { return real.getItem(PREFIX + k) },
      setItem(k: string, v: string) { real.setItem(PREFIX + k, String(v)) },
      removeItem(k: string) { real.removeItem(PREFIX + k) },
      clear() { const ks: string[] = []; for (let j = 0; j < real.length; j++) { const k = real.key(j); if (k?.startsWith(PREFIX)) ks.push(k) } ks.forEach((k) => real.removeItem(k)) },
    }
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => view as unknown as Storage })
  } catch { /* if the browser refuses, the demo falls back to its own key only */ }
}
