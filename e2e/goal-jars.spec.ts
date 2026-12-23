import { test, expect, type Page } from '@playwright/test'

const KEY = 'clarity-dashboard-state-v5'
async function open(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.addInitScript((k) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ savingsGoals: [{ id: 'g', name: 'Japan trip', targetAmount: 6000, contributedAmount: 900, fundedThisPeriod: 1500, category: 'holiday', targetDate: '2027-11-01' }] }))
    sessionStorage.setItem('clarity-pin-unlocked', '1')
    localStorage.setItem('clarity-last-boot', String(Date.now() - 60_000))
  }, KEY)
  await page.goto('./?tab=upcoming')
  await page.getByText('Savings Goals', { exact: true }).scrollIntoViewIfNeeded()
}
const banked = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}').savingsGoals[0].contributedAmount as number, KEY)

for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 860 }]) {
  test(`dragging the coin into the jar banks it once, elsewhere does nothing, and Undo restores it (${size.width}px)`, async ({ page }) => {
    await open(page, size)
    const jar = page.getByTestId('goal-jar'), coin = jar.getByRole('button')
    await coin.scrollIntoViewIfNeeded()
    const drag = async (dx: number, dy: number) => {
      const c = (await coin.boundingBox())!
      await page.mouse.move(c.x + 25, c.y + 25); await page.mouse.down(); await page.mouse.move(c.x + 25 + dx, c.y + 25 + dy, { steps: 6 }); await page.mouse.up()
    }
    await drag(140, 30)
    await page.waitForTimeout(900)
    expect(await banked(page)).toBe(900)
    await drag(10, -110)
    await expect.poll(() => banked(page)).toBe(2400)
    await page.waitForTimeout(700)
    expect(await banked(page)).toBe(2400)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => banked(page)).toBe(900)
  })
}

test('keyboard banks the coin, and Classic is remembered', async ({ page }) => {
  await open(page, { width: 390, height: 844 })
  await expect(page.getByText('By 1 Nov 2027')).toBeVisible()
  await page.getByRole('button', { name: /Put \$1,500.00 into Japan trip/ }).focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => banked(page)).toBe(2400)
  await page.getByText('Classic', { exact: true }).click()
  await expect(page.getByTestId('goal-jar')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/Log this period's/)).toBeVisible()
})

test('a jar with a past target date says so, and a broken date is ignored', async ({ page }) => {
  await page.addInitScript(() => {
    const goal = { targetAmount: 1000, contributedAmount: 100, fundedThisPeriod: 50 }
    localStorage.setItem('clarity-dashboard-state-v5', JSON.stringify({ savingsGoals: [{ ...goal, id: 'o', name: 'Old trip', targetDate: '2020-01-05' }, { ...goal, id: 'b', name: 'Broken', targetDate: 'soon' }] }))
    sessionStorage.setItem('clarity-pin-unlocked', '1')
    localStorage.setItem('clarity-last-boot', String(Date.now() - 60_000))
  })
  await page.goto('./?tab=upcoming')
  const plans = page.getByTestId('goal-what-if')
  await expect(plans).toHaveCount(2)
  await expect(plans.nth(0)).toContainText('Your target date has passed.')
  await expect(plans.nth(1)).toContainText('Done by')
  await expect(page.locator('body')).not.toContainText('Invalid Date')
})
