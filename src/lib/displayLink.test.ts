import { describe, expect, it } from 'vitest'
import { buildSafePayload } from '@/lib/displayLink'

describe('buildSafePayload', () => {
  it('rounds to cents and clamps days', () => {
    expect(buildSafePayload(412.349, 58.906, 7)).toEqual({ safe: 412.35, perDay: 58.91, days: 7 })
    expect(buildSafePayload(-40, -3, 99)).toEqual({ safe: -40, perDay: 0, days: 31 })
  })
  it('refuses unusable numbers', () => {
    expect(buildSafePayload(NaN, 1, 1)).toBeNull()
    expect(buildSafePayload(1, Infinity, 1)).toBeNull()
  })
})

describe('isLocalFeedUrl', () => {
  it('allows this computer and home networks only', async () => {
    const { isLocalFeedUrl } = await import('./displayLink')
    for (const u of ['http://127.0.0.1:8780', 'http://localhost:8780', 'http://192.168.0.8:8780', 'http://10.1.2.3', 'http://172.20.0.5', 'http://zenith.local:8780']) expect(isLocalFeedUrl(u)).toBe(true)
    for (const u of ['https://example.com/feed', 'http://8.8.8.8', 'http://172.32.0.1', 'ftp://127.0.0.1', 'nonsense', 'http://127.0.0.1.evil.com']) expect(isLocalFeedUrl(u)).toBe(false)
  })
})

describe('buildAppTiles', () => {
  it('shows the nearest bill and the goal closest to done', async () => {
    const { buildAppTiles } = await import('./displayLink')
    const bills = [{ id: 'a', name: 'Rent', amount: 400, frequency: 'monthly', dueDay: 20, active: true }, { id: 'b', name: 'Power', amount: 120.4, frequency: 'monthly', dueDay: 3, active: true }, { id: 'c', name: 'Old', amount: 5, frequency: 'monthly', dueDay: 1, active: false }]
    const goals = [{ id: 'g1', name: 'Holiday', targetAmount: 1000, contributedAmount: 250 }, { id: 'g2', name: 'Car', targetAmount: 2000, contributedAmount: 1500 }, { id: 'g3', name: 'Done', targetAmount: 10, contributedAmount: 10 }]
    const t = buildAppTiles(bills as never, [], goals as never, '2026-11-29')
    expect(t.map((x) => x.id)).toEqual(['bill', 'goal'])
    expect(t[0]).toMatchObject({ label: 'Next bill', value: '4d', l2: 'Power $120' })
    expect(t[1]).toMatchObject({ label: 'Car', value: '75%', fill: 0.75 })
    expect(buildAppTiles([], [], [], '2026-11-29')).toEqual([])
  })
})

describe('buildAppTiles edge cases', () => {
  it('keeps the amount when the name is long and flags an overdue periodic bill', async () => {
    const { buildAppTiles } = await import('./displayLink')
    const long = [{ id: 'a', name: 'Contents insurance premium annual extra', amount: 1234, frequency: 'monthly', dueDay: 30, active: true }]
    const t = buildAppTiles(long as never, [], [], '2026-11-29')
    expect(t[0].l2.endsWith('$1234')).toBe(true)
    expect(t[0].l2.length).toBeLessThanOrEqual(24)
    const periodic = [{ id: 'p', name: 'Water', pendingBill: { amount: 80, dueDate: '2026-11-27' } }]
    const o = buildAppTiles([], periodic as never, [], '2026-11-29')
    expect(o[0]).toMatchObject({ label: 'Bill overdue', value: 'Late', rgb: 'fb7185' })
  })
})
