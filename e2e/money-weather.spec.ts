import { test, expect, type Page } from '@playwright/test'

const KEY = 'clarity-dashboard-state-v5'
async function open(page: Page, tab = 'upcoming', width = 390) {
  await page.setViewportSize({ width, height: 844 })
  await page.clock.install({ time: new Date('2026-12-23T10:00:00+13:00') }) // starts then and keeps ticking: a frozen clock would hold the launch screen up
  await page.addInitScript((k) => {
    const bill = (id: string, name: string, amount: number, dueDay: number) => ({ id, name, amount, dueDay, frequency: 'monthly', active: true, category: 'home' })
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({
      accounts: [{ id: 'a', name: 'Everyday', type: 'cash', value: 500, countsTowardLiveFunds: true }], periodicBills: [], oneOffEntries: [],
      incomeAnchor: { anchorDate: '2026-12-30', weeklyAmount: 200, fortnightlyBonusAmount: 300 }, // a Wednesday: not the built-in Friday
      bills: [bill('l', 'Car loan', 640, 24), bill('r', 'Rent', 1500, 8)],
      savingsGoals: [{ id: 'g', name: 'Japan trip', targetAmount: 6000, contributedAmount: 900, fundedThisPeriod: 300, targetDate: '2027-06-30' }],
    }))
    sessionStorage.setItem('clarity-pin-unlocked', '1'); localStorage.setItem('clarity-last-boot', String(Date.now() - 60_000))
  }, KEY)
  await page.goto(`./?tab=${tab}`)
}
const goal = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}').savingsGoals[0], KEY)

test('the sky follows the chosen week by tap, by sliding and by keyboard', async ({ page }) => {
  await open(page)
  const sky = page.getByTestId('money-sky'), weeks = page.getByRole('group', { name: 'Pick a week' }).getByRole('button')
  await expect(sky).toHaveAttribute('data-sky', 'rain') // 500 + 200 pay today - 640 car loan
  await expect(sky).toContainText('$60.00')
  await expect(weeks).toHaveCount(6)
  await weeks.nth(2).click()
  await expect(sky).toHaveAttribute('data-sky', 'storm') // rent lands before enough paydays
  await expect(page.getByText('8 Jan · Rent')).toBeVisible()
  await sky.scrollIntoViewIfNeeded()
  const b = (await sky.boundingBox())!
  await page.mouse.move(b.x + b.width * 0.42, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.25, b.y + 60, { steps: 4 }); await page.mouse.up()
  await expect(weeks.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await weeks.nth(0).focus(); await page.keyboard.press('Enter')
  await expect(weeks.nth(0)).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('sliding the what-if moves the date but saves nothing until it is made the coin', async ({ page }) => {
  await open(page, 'upcoming', 320)
  const box = page.getByTestId('goal-what-if'), slider = box.getByRole('slider')
  await slider.scrollIntoViewIfNeeded()
  const before = await page.getByTestId('goal-finish').textContent()
  await slider.focus(); await page.keyboard.press('End')
  await expect(page.getByTestId('goal-finish')).not.toHaveText(before!)
  expect((await goal(page)).fundedThisPeriod).toBe(300)
  await box.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByTestId('goal-finish')).toHaveText(before!)
  await slider.focus(); await page.keyboard.press('End')
  const top = Number(await slider.inputValue())
  await box.getByRole('button', { name: /my coin/ }).click()
  await expect.poll(async () => (await goal(page)).fundedThisPeriod).toBe(top)
  expect((await goal(page)).contributedAmount).toBe(900)
})

test('the Dashboard 14-day forecast uses this account\'s own payday', async ({ page }) => {
  await open(page, 'dashboard', 1280)
  // 200 today + 500 on Wednesday 30 December - 640 car loan
  await expect(page.getByText('+$60.00 over 14 days')).toBeVisible()
})
