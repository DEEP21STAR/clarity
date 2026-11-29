import { test, expect } from '@playwright/test'
import { VIEWPORTS, openApp } from './support/app'

// ?demo=1: sample household in a private "clarity-demo:" storage namespace. No real key is read or written, no PIN, banner visible.
test.use({ reducedMotion: 'reduce' })
const REAL = JSON.stringify({ primaryName: 'REALPERSON' })
for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  test.describe(`demo mode @ ${vpName}`, () => {
    test.use({ viewport: vp })
    test('loads sample data, never touches real storage, reset works, banner stays compact', async ({ page, context }) => {
      await page.addInitScript((real) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('clarity-dashboard-state-v5', real); localStorage.setItem('clarity-last-visit', '2026-11-20'); sessionStorage.setItem('seeded', '1') } } catch { /* ignore */ } }, REAL)
      await page.goto('./?demo=1&tab=upcoming')
      const banner = page.getByTestId('demo-banner')
      await expect(banner).toBeVisible()
      expect((await banner.boundingBox())!.height).toBeLessThan(vp.width < 500 ? 70 : 90)
      await expect(page.getByText('Rarotonga holiday').first()).toBeVisible()
      await expect(page.getByText('REALPERSON')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      // a normal (non-demo) page on the same origin: snapshot storage at document start, before the real app can re-save anything
      const real = await context.newPage()
      await real.addInitScript(() => { (window as unknown as { __snap: unknown }).__snap = { state: localStorage.getItem('clarity-dashboard-state-v5'), visit: localStorage.getItem('clarity-last-visit'), demoState: localStorage.getItem('clarity-demo-state-v1'), prefixed: localStorage.getItem('clarity-demo:clarity-demo-state-v1') !== null } })
      await real.goto('./?tab=upcoming', { waitUntil: 'domcontentloaded' })
      const keys = await real.evaluate(() => (window as unknown as { __snap: { state: string | null; visit: string | null; demoState: string | null; prefixed: boolean } }).__snap)
      await real.close()
      expect(keys.state).toBe(REAL)
      expect(keys.visit).toBe('2026-11-20')
      expect(keys.demoState).toBeNull()
      expect(keys.prefixed).toBe(true)
      await page.getByRole('button', { name: 'Reset demo data', exact: true }).click()
      await expect(banner).toBeVisible()
    })
  })
}

test('desk display panel: off by default, shows address when on, never pushes from demo', async ({ page }) => {
  const pushes: string[] = []
  const clears: string[] = []
  await page.route('**/push/clarity', (r) => { pushes.push(r.request().url()); clears.push(r.request().postData() ?? ''); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
  await page.route('**/push/app', (r) => { pushes.push(r.request().url()); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }) })
  await openApp(page, 'tools')
  const box = page.getByLabel('Show my money on my desk display')
  await expect(box).not.toBeChecked()
  await box.check()
  await expect(page.getByLabel('Feed address')).toHaveValue('http://127.0.0.1:8780')
  await page.getByRole('button', { name: 'Send a test' }).click()
  await expect(page.getByTestId('display-link-msg')).toContainText('Sent')
  expect(pushes.length).toBeGreaterThan(0)
  // switching off clears the bill and goal tiles
  const n0 = pushes.length
  await box.uncheck()
  await expect.poll(() => pushes.length).toBeGreaterThan(n0)
  expect(clears.some((b) => b.includes('"clear":true'))).toBe(true) // the money numbers are cleared too
  // demo mode never pushes sample numbers
  pushes.length = 0
  await page.goto('./?demo=1&tab=upcoming')
  await page.waitForTimeout(2500)
  expect(pushes).toHaveLength(0)
})
