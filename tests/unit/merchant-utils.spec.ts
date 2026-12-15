import { describe, expect, it } from 'vitest'
import { sectionStatusTextOf, statementMetricsOf } from '@/utils/merchant'

describe('statementMetricsOf：对账指标归一（批次 G1）', () => {
  it('完整行直通', () => {
    const row = {
      bizDate: '2026-12-15',
      orders: 12,
      receivableCents: 23400,
      deliveredCents: 20000,
      receivedCents: 18000,
      refundedCents: 3400,
    }
    expect(statementMetricsOf(row)).toEqual({
      orders: 12,
      receivableCents: 23400,
      deliveredCents: 20000,
      receivedCents: 18000,
      refundedCents: 3400,
    })
  })

  it('空行/脏数据归零（绝不 NaN）', () => {
    expect(statementMetricsOf(undefined)).toEqual({
      orders: 0,
      receivableCents: 0,
      deliveredCents: 0,
      receivedCents: 0,
      refundedCents: 0,
    })
    expect(statementMetricsOf(null)).toEqual({
      orders: 0,
      receivableCents: 0,
      deliveredCents: 0,
      receivedCents: 0,
      refundedCents: 0,
    })
  })
})

describe('sectionStatusTextOf：栏目状态文案', () => {
  it('ACTIVE=展示中', () => {
    expect(sectionStatusTextOf('ACTIVE')).toBe('展示中')
  })

  it('INACTIVE/未知=已隐藏', () => {
    expect(sectionStatusTextOf('INACTIVE')).toBe('已隐藏')
    expect(sectionStatusTextOf('UNKNOWN')).toBe('已隐藏')
  })
})
