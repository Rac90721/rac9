import { describe, expect, it } from 'vitest'
import { bestCouponFor, calcTotalWithCoupon, isCouponApplicable, ownedCouponsOf, promotionTagOf } from '@/utils/coupon'

describe('isCouponApplicable：门槛判定', () => {
  const coupon = { amountCents: 500, minOrderCents: 2000 }

  it('满足门槛可用', () => {
    expect(isCouponApplicable(coupon, 2000)).toBe(true)
    expect(isCouponApplicable(coupon, 2500)).toBe(true)
  })

  it('不满门槛不可用（重点场景）', () => {
    expect(isCouponApplicable(coupon, 1999)).toBe(false)
    expect(isCouponApplicable(coupon, 0)).toBe(false)
  })

  it('无门槛券恒可用', () => {
    expect(isCouponApplicable({ amountCents: 300, minOrderCents: 0 }, 0)).toBe(true)
  })

  it('非法输入返回 false', () => {
    expect(isCouponApplicable({ amountCents: -1, minOrderCents: 0 }, 100)).toBe(false)
    expect(isCouponApplicable(coupon, -100)).toBe(false)
  })
})

describe('calcTotalWithCoupon：用券金额计算（精度重点）', () => {
  const params = { itemAmountCents: 2700, packingFeeCents: 100, deliveryFeeCents: 200 }

  it('满足门槛：2700 - 500 + 100 + 200 = 2500（全整数分，无浮点）', () => {
    const result = calcTotalWithCoupon(params, { amountCents: 500, minOrderCents: 2000 })
    expect(result).toEqual({ itemAmountCents: 2700, discountCents: 500, totalCents: 2500 })
  })

  it('不满门槛：抵扣为 0，合计为原价', () => {
    const result = calcTotalWithCoupon(
      { itemAmountCents: 1500, packingFeeCents: 100, deliveryFeeCents: 200 },
      { amountCents: 500, minOrderCents: 2000 },
    )
    expect(result).toEqual({ itemAmountCents: 1500, discountCents: 0, totalCents: 1800 })
  })

  it('无券：原价', () => {
    const result = calcTotalWithCoupon(params, null)
    expect(result.totalCents).toBe(3000)
    expect(result.discountCents).toBe(0)
  })

  it('抵扣不超过商品小计（防负金额）', () => {
    const result = calcTotalWithCoupon(
      { itemAmountCents: 300, packingFeeCents: 100, deliveryFeeCents: 200 },
      { amountCents: 500, minOrderCents: 0 },
    )
    expect(result.discountCents).toBe(300)
    expect(result.totalCents).toBe(300) // 300-300+100+200
  })

  it('大额与奇数金额无精度丢失', () => {
    const result = calcTotalWithCoupon(
      { itemAmountCents: 12345, packingFeeCents: 0, deliveryFeeCents: 0 },
      { amountCents: 999, minOrderCents: 10000 },
    )
    expect(result.totalCents).toBe(12345 - 999)
  })
})

describe('promotionTagOf：满减标签推导', () => {
  it('无门槛店（起送 ≤0）无标签', () => {
    expect(promotionTagOf(0)).toBeNull()
    expect(promotionTagOf(-1)).toBeNull()
  })

  it('起送 ≥2000：满30减5', () => {
    expect(promotionTagOf(2000)).toEqual({ thresholdCents: 3000, discountCents: 500, text: '满30减5' })
  })

  it('起送 1000~1999：满20减2', () => {
    expect(promotionTagOf(1000)).toEqual({ thresholdCents: 2000, discountCents: 200, text: '满20减2' })
    expect(promotionTagOf(1999)?.text).toBe('满20减2')
  })

  it('低起送额无标签', () => {
    expect(promotionTagOf(500)).toBeNull()
  })
})

describe('ownedCouponsOf：后端四态语义筛选', () => {
  const base = { name: '测试券', amountCents: 300, minOrderCents: 1000, expireDate: '2026-12-31', shopId: null }

  it('仅 OWNED 券可参与结算抵扣', () => {
    const coupons = [
      { ...base, id: 1, status: 'AVAILABLE' },
      { ...base, id: 2, status: 'OWNED' },
      { ...base, id: 3, status: 'USED' },
      { ...base, id: 4, status: 'EXPIRED' },
    ] as const
    const result = ownedCouponsOf(coupons as never)
    expect(result.map((c) => c.id)).toEqual([2])
  })

  it('空列表返回空数组', () => {
    expect(ownedCouponsOf([])).toEqual([])
  })
})

describe('bestCouponFor：最优券自动推荐（四期 C）', () => {
  const base = { name: '券', expireDate: '2026-12-31', shopId: null, status: 'OWNED' as const }

  it('选满足门槛且抵扣最大者', () => {
    const coupons = [
      { ...base, id: 1, amountCents: 500, minOrderCents: 2000 },
      { ...base, id: 2, amountCents: 800, minOrderCents: 3000 },
    ]
    expect(bestCouponFor(coupons, 3500)?.id).toBe(2)
    expect(bestCouponFor(coupons, 2500)?.id).toBe(1) // 3000 门槛不满足
  })

  it('金额相同取门槛更低者', () => {
    const coupons = [
      { ...base, id: 1, amountCents: 500, minOrderCents: 2000 },
      { ...base, id: 2, amountCents: 500, minOrderCents: 1000 },
    ]
    expect(bestCouponFor(coupons, 2500)?.id).toBe(2)
  })

  it('无可用券返回 null（含非 OWNED 券不参与）', () => {
    expect(bestCouponFor([], 1000)).toBeNull()
    expect(bestCouponFor([{ ...base, id: 1, amountCents: 500, minOrderCents: 2000 }], 1500)).toBeNull()
    expect(
      bestCouponFor([{ ...base, id: 1, amountCents: 500, minOrderCents: 1000, status: 'AVAILABLE' }], 1500),
    ).toBeNull()
  })
})
