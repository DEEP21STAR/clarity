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
