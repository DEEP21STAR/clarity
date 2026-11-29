import { test, expect } from '@playwright/test'
import { VIEWPORTS } from './support/app'

// ?demo=1: sample household in its own storage key. Never touches the real key, no PIN, banner always visible.
test.use({ reducedMotion: 'reduce' })
for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  test.describe(`demo mode @ ${vpName}`, () => {
    test.use({ viewport: vp })
    test('loads sample data, isolated from real data, reset works', async ({ page }) => {
      await page.addInitScript(() => { try { localStorage.setItem('clarity-dashboard-state-v5', JSON.stringify({ primaryName: 'REALPERSON' })) } catch { /* ignore */ } })
      await page.goto('./?demo=1&tab=upcoming')
      await expect(page.getByTestId('demo-banner')).toBeVisible()
      await expect(page.getByText('Rarotonga holiday').first()).toBeVisible()
      await expect(page.getByText('REALPERSON')).toHaveCount(0)
      const keys = await page.evaluate(() => ({ real: localStorage.getItem('clarity-dashboard-state-v5'), demo: !!localStorage.getItem('clarity-demo-state-v1') }))
      expect(keys.real).toBe(JSON.stringify({ primaryName: 'REALPERSON' })) // untouched
      expect(keys.demo).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      await page.getByRole('button', { name: 'Reset demo' }).click()
      await expect(page.getByTestId('demo-banner')).toBeVisible()
    })
  })
}
