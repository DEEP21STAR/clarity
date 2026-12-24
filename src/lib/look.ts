import { useSyncExternalStore } from 'react'
/** Cinematic is the 3D look; Original is the look before it. Kept outside the saved money data on purpose, so switching looks never touches it. */
export type Look = 'cinema' | 'original'
const KEY = 'clarity-look'
const subs = new Set<() => void>()
const read = (): Look => {
  try {
    const asked = new URLSearchParams(window.location.search).get('look')
    if (asked === 'cinema' || asked === 'original') return asked
    return localStorage.getItem(KEY) === 'original' ? 'original' : 'cinema'
  } catch { return 'cinema' }
}
let look: Look | null = null
const current = () => (look ??= read())
export const applyLook = () => { document.documentElement.dataset.look = current() }
export function setLook(next: Look) {
  look = next
  try { localStorage.setItem(KEY, next) } catch { /* private mode: lasts for this visit */ }
  applyLook(); subs.forEach((f) => f())
}
export const useLook = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, current)
