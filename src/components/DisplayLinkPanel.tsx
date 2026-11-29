import { useEffect, useMemo, useRef, useState } from 'react'
import { MonitorSmartphone } from 'lucide-react'
import { StatCard } from './StatCard'
import { useStore } from '@/lib/store'
import { computeLiveFunds } from '@/lib/liveFunds'
import { computeSafeToSpend } from '@/lib/safeToSpend'
import { todayIso } from '@/lib/utils'
import { isDemoSearch } from '@/lib/demoStorage'
import { buildAppTiles, buildSafePayload, isLocalFeedUrl, loadDisplayLink, clearSafeToSpend, pushAppTiles, pushSafeToSpend, saveDisplayLink, type DisplayLink } from '@/lib/displayLink'

/** The numbers the desk display shows: the same Live Funds and per-day allowance that Home and Upcoming already show. */
function useSafePayload() {
  const { state } = useStore()
  const today = todayIso()
  return useMemo(() => {
    const lf = computeLiveFunds(state, today, 'week', state.householdView)
    const s = computeSafeToSpend(state, today, state.householdView)
    return buildSafePayload(lf.liveFundsAvailable, s.dailyAllowance, s.daysToPayday)
  }, [state, today])
}

function useAppTiles() {
  const { state } = useStore()
  const today = todayIso()
  return useMemo(() => buildAppTiles(state.bills ?? [], state.periodicBills ?? [], state.savingsGoals ?? [], today), [state, today])
}

/** Background pusher: runs whenever Clarity is open and the link is on. Never runs in demo mode (those numbers are sample data). */
export function DisplayPush() {
  const payload = useSafePayload()
  const tiles = useAppTiles()
  const ref = useRef(payload)
  ref.current = payload
  const tref = useRef(tiles)
  tref.current = tiles
  useEffect(() => {
    if (isDemoSearch(window.location.search)) return
    const send = () => { const l = loadDisplayLink(); if (l.enabled && ref.current) void pushSafeToSpend(l.url, ref.current); if (l.enabled) void pushAppTiles(l.url, tref.current) }
    const first = window.setTimeout(send, 1500)
    const every = window.setInterval(send, 60_000)
    const onVis = () => { if (!document.hidden) send() }
    document.addEventListener('visibilitychange', onVis)
    return () => { window.clearTimeout(first); window.clearInterval(every); document.removeEventListener('visibilitychange', onVis) }
  }, [])
  // also push right after the numbers change
  const key = payload ? `${payload.safe}|${payload.perDay}|${payload.days}` : ''
  useEffect(() => {
    if (isDemoSearch(window.location.search) || !payload) return
    const l = loadDisplayLink()
    if (l.enabled) { void pushSafeToSpend(l.url, payload); void pushAppTiles(l.url, tiles) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export function DisplayLinkPanel() {
  const payload = useSafePayload()
  const appTiles = useAppTiles()
  const [link, setLink] = useState<DisplayLink>(loadDisplayLink)
  const [msg, setMsg] = useState('')
  const update = (p: Partial<DisplayLink>) => {
    const n = { ...link, ...p }; setLink(n); saveDisplayLink(n)
    if (p.enabled && payload) { void pushSafeToSpend(n.url, payload); void pushAppTiles(n.url, appTiles) } // send once straight away when switched on
    if (p.enabled === false) { void pushAppTiles(link.url, []); void clearSafeToSpend(link.url) } // switching off clears the bill and goal tiles on the display
  }
  const test = async () => {
    if (!payload) { setMsg('Nothing to send yet.'); return }
    if (!isLocalFeedUrl(link.url)) { setMsg('That address is not on this computer or your home network, so nothing was sent. Use an address like http://127.0.0.1:8780.'); return }
    setMsg('Sending...')
    const ok = await pushSafeToSpend(link.url, payload)
    void pushAppTiles(link.url, appTiles)
    setMsg(ok ? 'Sent. The display will show it within a few seconds.' : 'Could not reach the display feed. Is it running on this computer? Your browser may also have asked to allow local network access: choose Allow.')
  }
  return (
    <StatCard label="Desk display" glow="cyan" tooltip="Optional. Sends your free-to-spend numbers, your next bill and your top savings goal to a small display on your own computer or home network.">
      <p className="mt-4 text-xs text-white/55">
        Show what is safe to spend on a small desk display. Only three numbers (free to spend, per day, days to payday), your next bill's name, amount and days away, and your top goal's name and progress go to a feed
        on this computer or your home network (other addresses are refused). Your browser will ask to allow local network access once: choose Allow. On this computer use http://127.0.0.1:8780. Nothing goes to the internet. Off unless you switch it on.
      </p>
      <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={link.enabled} onChange={(e) => update({ enabled: e.target.checked })} className="h-5 w-5 accent-cyan-400" />
        <MonitorSmartphone className="h-4 w-4 text-cyan-300" aria-hidden="true" />
        Show my money on my desk display
      </label>
      {link.enabled && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="text-xs text-white/55" htmlFor="display-feed-url">Feed address</label>
          <input id="display-feed-url" value={link.url} onChange={(e) => update({ url: e.target.value })} className="min-h-11 min-w-0 flex-1 basis-56 rounded-lg border border-white/10 bg-transparent px-2 text-sm" inputMode="url" />
          <button type="button" onClick={test} className="min-h-11 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 text-sm font-semibold text-cyan-200">Send a test</button>
        </div>
      )}
      <p className="mt-2 min-h-5 text-xs text-white/60" aria-live="polite" data-testid="display-link-msg">{msg}</p>
    </StatCard>
  )
}
