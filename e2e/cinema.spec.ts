import { test, expect } from '@playwright/test'

for (const [w, h] of [[1440, 900], [390, 844]] as const) {
  test.describe(`cinematic look @ ${w}`, () => {
    test.use({ viewport: { width: w, height: h } })
    test('month ahead: slider, play, lowest point and words agree', async ({ page }) => {
      await page.goto('./?demo=1&tab=upcoming')
      const hz = page.getByTestId('money-horizon')
      await expect(hz).toBeVisible()
      const slider = hz.getByRole('slider', { name: 'Day' })
      await slider.focus(); await page.keyboard.press('ArrowRight')
      await expect(slider).toHaveValue('1')
      await hz.getByRole('button', { name: /Lowest point/ }).click()
      const low = (await hz.locator('.hz-low b').innerText()).trim()
      await expect(hz.locator('.hz-bal b')).toHaveText(low)
      expect(await slider.getAttribute('aria-valuetext')).toContain(low)
      await slider.fill('29'); await hz.getByRole('button', { name: 'Travel through the month' }).click()
      await expect(slider).toHaveValue('30'); await expect(hz.getByRole('button', { name: 'Travel through the month' })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    })
    test('shopping: add, tick, pay as food, undo', async ({ page }) => {
      await page.goto('./?demo=1&tab=shopping')
      await page.getByLabel('Item', { exact: true }).fill('Cheese'); await page.getByLabel('Price', { exact: true }).fill('abc'); await page.getByRole('button', { name: 'Add item' }).click()
      await expect(page.getByText("That price isn't a number")).toBeVisible()
      await page.getByLabel('Price', { exact: true }).fill('11.20'); await page.getByRole('button', { name: 'Add item' }).click()
      await page.getByRole('checkbox', { name: /Cheese/ }).click()
      const pay = page.getByRole('button', { name: 'Paid: log $35.50 as food' })
      await pay.click()
      await expect(page.getByRole('checkbox')).toHaveCount(3)
      const food = () => page.evaluate(() => JSON.parse(localStorage.getItem('clarity-demo-state-v1')!).spendTracker.food)
      await expect.poll(food).toBe(35.5)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(page.getByRole('checkbox')).toHaveCount(7); await expect.poll(food).toBe(0)
    })
    test('Original look has no lake', async ({ page }) => {
      await page.goto('./?demo=1&tab=upcoming&look=original')
      await expect(page.getByText('Live Funds Available').first()).toBeVisible(); await expect(page.getByTestId('money-horizon')).toHaveCount(0)
    })
  })
}
