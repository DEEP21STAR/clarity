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
