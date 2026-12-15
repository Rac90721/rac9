import { describe, expect, it } from 'vitest'
import { fulfillTypeOf, merchantActionsOf } from '@/constants/enums'

describe('merchantActionsOf：商家端状态机（订单状态 → 可执行动作）', () => {
  it('待接单：可接单 + 拒单（拒单需原因）', () => {
    const actions = merchantActionsOf('PENDING_ACCEPT')
    expect(actions.map((a) => a.key)).toEqual(['accept', 'reject'])
    expect(actions[0]?.nextStatus).toBe('PREPARING')
    expect(actions[1]?.nextStatus).toBe('CANCELLED')
    expect(actions[1]?.needReason).toBe(true)
  })

  it('备餐中：仅可出餐', () => {
    const actions = merchantActionsOf('PREPARING')
    expect(actions.map((a) => a.key)).toEqual(['ready'])
    expect(actions[0]?.nextStatus).toBe('READY_FOR_PICKUP')
  })

  it('待取件：无动作（等待骑手）', () => {
    expect(merchantActionsOf('READY_FOR_PICKUP')).toEqual([])
  })

  it('未知状态：空数组（后端新增状态不炸 UI）', () => {
    expect(merchantActionsOf('UNKNOWN_STATUS')).toEqual([])
  })
})

describe('fulfillTypeOf：履约方式归一（批次 3）', () => {
  it('SELF_PICKUP 识别自取', () => {
    expect(fulfillTypeOf('SELF_PICKUP')).toBe('SELF_PICKUP')
  })

  it('DELIVERY / 缺省 / 非法值均回落配送', () => {
    expect(fulfillTypeOf('DELIVERY')).toBe('DELIVERY')
    expect(fulfillTypeOf(undefined)).toBe('DELIVERY')
    expect(fulfillTypeOf(null)).toBe('DELIVERY')
    expect(fulfillTypeOf('')).toBe('DELIVERY')
    expect(fulfillTypeOf('UNKNOWN')).toBe('DELIVERY')
  })
})
