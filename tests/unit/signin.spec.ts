import { beforeEach, describe, expect, it } from 'vitest'
import { canSignToday, signToday } from '@/utils/signin'
import type { SignState } from '@/utils/signin'

// node 测试环境无 localStorage：注入最小内存 stub
const storage = new Map<string, string>()
beforeEach(() => {
  storage.clear()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    },
    configurable: true,
  })
})

describe('签到纯函数：跨天与连续天数', () => {
  let state: SignState

  beforeEach(() => {
    state = { lastSignDate: null, streak: 0 }
  })

  it('首次签到：连续天数 1', () => {
    expect(canSignToday(state, '2026-12-14')).toBe(true)
    const next = signToday(state, '2026-12-14')
    expect(next).toEqual({ lastSignDate: '2026-12-14', streak: 1 })
  })

  it('连续签到：昨天签过 → +1', () => {
    state = { lastSignDate: '2026-12-13', streak: 3 }
    const next = signToday(state, '2026-12-14')
    expect(next.streak).toBe(4)
  })

  it('断签重置：隔天签到 → 重置为 1', () => {
    state = { lastSignDate: '2026-12-10', streak: 7 }
    const next = signToday(state, '2026-12-14')
    expect(next.streak).toBe(1)
  })

  it('当日重复签到：幂等返回原状态', () => {
    state = { lastSignDate: '2026-12-14', streak: 2 }
    expect(canSignToday(state, '2026-12-14')).toBe(false)
    expect(signToday(state, '2026-12-14')).toEqual(state)
  })
})
