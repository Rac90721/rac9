import { describe, expect, it } from 'vitest'
import {
  RETURN_REASONS,
  RETURN_STATUS_TEXT,
  RETURN_URGE_COOLDOWN_MS,
  RETURN_WAREHOUSE,
  RETURN_WINDOW_MS,
  advanceReturn,
  cancelReturn,
  canApplyReturn,
  createReturnOf,
  nextReturnStatus,
  returnTimelineOf,
  urgeRemainMsOf,
  urgeReturn,
  type ReturnRecord,
} from '@/utils/return'

const NOW = new Date('2026-12-17T12:00:00').getTime()
const DAY = 24 * 3600 * 1000

function retailOrder(deliveredAt: number, status = 'DELIVERED') {
  return {
    id: 920,
    status,
    shop: { category: 'RETAIL', supports7DayReturn: true },
    deliveredAt,
  }
}

function foodOrder(deliveredAt: number) {
  return {
    id: 921,
    status: 'DELIVERED',
    shop: { category: 'FOOD', supports7DayReturn: false },
    deliveredAt,
  }
}

describe('canApplyReturn：准入判定（仅 RETAIL 已签收 ≤7 天）', () => {
  it('RETAIL 已签收 2 天 → 可申请（剩 5 天）', () => {
    const result = canApplyReturn(retailOrder(NOW - 2 * DAY), NOW)
    expect(result.ok).toBe(true)
    expect(result.daysSince).toBe(2)
    expect(result.daysLeft).toBe(5)
  })

  it('7 天边界：6d23h 可申请；7d1h 不可', () => {
    const ok = canApplyReturn(retailOrder(NOW - (7 * DAY - 3600 * 1000)), NOW)
    expect(ok.ok).toBe(true)
    expect(ok.daysLeft).toBe(1)
    const late = canApplyReturn(retailOrder(NOW - (7 * DAY + 3600 * 1000)), NOW)
    expect(late.ok).toBe(false)
    expect(late.reason).toBe('WINDOW')
  })

  it('刚好 7 天整仍可申请（≤7 天）', () => {
    expect(canApplyReturn(retailOrder(NOW - RETURN_WINDOW_MS), NOW).ok).toBe(true)
  })

  it('FOOD 订单不可申请（reason=FOOD，页面给替代文案）', () => {
    const result = canApplyReturn(foodOrder(NOW - DAY), NOW)
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('FOOD')
  })

  it('未签收（配送中）不可申请（reason=STATUS）', () => {
    const result = canApplyReturn(retailOrder(NOW - 1000, 'DELIVERING'), NOW)
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('STATUS')
  })

  it('缺少签收时间 / 空订单 → UNKNOWN', () => {
    expect(canApplyReturn({ ...retailOrder(NOW), deliveredAt: null }, NOW).reason).toBe('UNKNOWN')
    expect(canApplyReturn(null, NOW).ok).toBe(false)
  })
})

describe('退货状态机：APPLIED → REVIEWING → APPROVED → RETURNING → RECEIVED → REFUNDED', () => {
  function newRecord(): ReturnRecord {
    return createReturnOf({
      orderId: 920,
      items: [{ skuId: 4, skuName: '矿泉水 550ml', qty: 1, priceCents: 200 }],
      reason: RETURN_REASONS[0],
      note: '未拆封',
      pickup: 'PICKUP',
      nowMs: NOW,
      id: 'rt-test',
    })
  }

  it('创建即 APPLIED，记录申请时间', () => {
    const rec = newRecord()
    expect(rec.status).toBe('APPLIED')
    expect(rec.appliedAt).toBe(NOW)
    expect(rec.reason).toBe('不想要了')
    expect(rec.pickup).toBe('PICKUP')
  })

  it('逐步推进到 REFUNDED 并写各节点时间戳', () => {
    let rec = newRecord()
    rec = advanceReturn(rec, NOW + 1000)
    expect(rec.status).toBe('REVIEWING')
    expect(rec.reviewedAt).toBe(NOW + 1000)

    rec = advanceReturn(rec, NOW + 2000)
    expect(rec.status).toBe('APPROVED')
    expect(rec.approvedAt).toBe(NOW + 2000)

    rec = advanceReturn(rec, NOW + 3000)
    expect(rec.status).toBe('RETURNING')
    expect(rec.shippedAt).toBe(NOW + 3000)

    rec = advanceReturn(rec, NOW + 4000)
    expect(rec.status).toBe('RECEIVED')
    expect(rec.receivedAt).toBe(NOW + 4000)

    rec = advanceReturn(rec, NOW + 5000)
    expect(rec.status).toBe('REFUNDED')
    expect(rec.refundedAt).toBe(NOW + 5000)
    // 终态不再推进
    expect(nextReturnStatus('REFUNDED')).toBeUndefined()
    expect(advanceReturn(rec, NOW + 9000).status).toBe('REFUNDED')
  })

  it('撤销：仅 APPLIED 可撤销', () => {
    const applied = newRecord()
    expect(cancelReturn(applied, NOW + 100).status).toBe('CANCELLED')
    const reviewing = advanceReturn(applied, NOW + 100)
    expect(cancelReturn(reviewing, NOW + 200).status).toBe('REVIEWING')
  })

  it('催办：5 分钟冷却（冷却中不重复计数）', () => {
    const rec = newRecord()
    const first = urgeReturn(rec, NOW + 1000)
    expect(first.ok).toBe(true)
    expect(first.record.urgeCount).toBe(1)
    expect(first.record.urgedAt).toBe(NOW + 1000)
    expect(urgeRemainMsOf(first.record, NOW + 1000 + 60_000)).toBe(RETURN_URGE_COOLDOWN_MS - 60_000)

    const cooling = urgeReturn(first.record, NOW + 1000 + 60_000)
    expect(cooling.ok).toBe(false)
    expect(cooling.remainMs).toBe(RETURN_URGE_COOLDOWN_MS - 60_000)
    expect(cooling.record.urgeCount).toBe(1)

    const again = urgeReturn(first.record, NOW + 1000 + RETURN_URGE_COOLDOWN_MS)
    expect(again.ok).toBe(true)
    expect(again.record.urgeCount).toBe(2)
  })

  it('时间轴 5 节点：APPLIED 时第 1 节点高亮，推进后节点 done/active 正确', () => {
    let rec = newRecord()
    const t0 = returnTimelineOf(rec)
    expect(t0).toHaveLength(5)
    expect(t0.map((n) => n.key)).toEqual(['APPLIED', 'REVIEWING', 'RETURNING', 'RECEIVED', 'REFUNDED'])
    expect(t0[0]!.active).toBe(true)
    expect(t0.filter((n) => n.active)).toHaveLength(1)

    rec = advanceReturn(rec, NOW + 1000)
    rec = advanceReturn(rec, NOW + 2000)
    const t1 = returnTimelineOf(rec)
    expect(t1[2]!.active).toBe(true) // APPROVED 命中「退货中」节点
    expect(t1[0]!.done).toBe(true)
    expect(t1[3]!.done).toBe(false)
    expect(RETURN_STATUS_TEXT[rec.status]).toContain('审核通过')
  })

  it('退货地址常量：仓库名 / 收件人 / 占位电话（非 11 位手机号）', () => {
    expect(RETURN_WAREHOUSE.name).toBe('校园便利店退货仓 · 东区物流中心 3 号仓')
    expect(RETURN_WAREHOUSE.receiver).toBe('退货组')
    expect(RETURN_WAREHOUSE.phone).toBe('021-0000-3001')
    expect(RETURN_WAREHOUSE.phone).not.toMatch(/1[3-9]\d{9}/)
    expect(RETURN_REASONS).toHaveLength(5)
  })
})
