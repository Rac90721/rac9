import { describe, expect, it } from 'vitest'
import { primaryActionOf, riderActionTextOf, riderStatusTextOf } from '@/utils/rider'

describe('primaryActionOf：任务状态 → 主按钮动作', () => {
  it('ASSIGNED→接单 / ACCEPTED→取餐 / PICKED_UP→送达', () => {
    expect(primaryActionOf('ASSIGNED')).toBe('ACCEPT')
    expect(primaryActionOf('ACCEPTED')).toBe('PICKUP')
    expect(primaryActionOf('PICKED_UP')).toBe('DELIVER')
  })

  it('终态无动作', () => {
    expect(primaryActionOf('DELIVERED')).toBeNull()
    expect(primaryActionOf('CANCELLED')).toBeNull()
  })
})

describe('riderStatusTextOf / riderActionTextOf：文案', () => {
  it('四态文案', () => {
    expect(riderStatusTextOf('ASSIGNED')).toBe('待接单')
    expect(riderStatusTextOf('ACCEPTED')).toBe('前往取餐')
    expect(riderStatusTextOf('PICKED_UP')).toBe('配送中')
    expect(riderStatusTextOf('DELIVERED')).toBe('已送达')
  })

  it('动作文案', () => {
    expect(riderActionTextOf('ACCEPT')).toBe('接单')
    expect(riderActionTextOf('PICKUP')).toBe('我已取餐')
    expect(riderActionTextOf('DELIVER')).toBe('确认送达')
    expect(riderActionTextOf('REPORT_ISSUE')).toBe('上报异常')
  })
})
