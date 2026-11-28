import { describe, expect, it } from 'vitest'
import { isNewer } from '@/lib/versao'

describe('nova versão', () => {
  it('só avisa quando as duas versões são conhecidas e diferentes', () => {
    expect(isNewer('abc123', 'def456')).toBe(true)
    expect(isNewer('abc123', 'abc123')).toBe(false)
    expect(isNewer('', 'def456')).toBe(false)
    expect(isNewer('abc123', '')).toBe(false)
    expect(isNewer('abc123', null)).toBe(false)
  })
})
