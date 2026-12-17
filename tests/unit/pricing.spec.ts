import { describe, expect, it } from 'vitest'
import { calcTotalWithMemberFee, recommendAddOns } from '@/utils/pricing'
import type { ShopSku } from '@/types/browse'

describe('calcTotalWithMemberFee：券 + 会员组合计价', () => {
  const base = { itemAmountCents: 2700, packingFeeCents: 100, deliveryFeeCents: 200 }

  it('券 + 会员同时生效：2700-500+100+0 = 2300', () => {
    const r = calcTotalWithMemberFee({
      ...base,
      coupon: { amountCents: 500, minOrderCents: 2000 },
      membershipActive: true,
    })
    expect(r).toEqual({ couponDiscountCents: 500, deliveryDiscountCents: 200, totalCents: 2300 })
  })

  it('仅会员（无券）：免配送费', () => {
    const r = calcTotalWithMemberFee({ ...base, coupon: null, membershipActive: true })
    expect(r.totalCents).toBe(2800)
    expect(r.deliveryDiscountCents).toBe(200)
    expect(r.couponDiscountCents).toBe(0)
  })

  it('仅券（非会员）：配送费照收', () => {
    const r = calcTotalWithMemberFee({
      ...base,
      coupon: { amountCents: 500, minOrderCents: 2000 },
      membershipActive: false,
    })
    expect(r.totalCents).toBe(2500)
    expect(r.deliveryDiscountCents).toBe(0)
  })

  it('券不满门槛：券抵扣 0，会员仍免配送费', () => {
    const r = calcTotalWithMemberFee({
      itemAmountCents: 1500,
      packingFeeCents: 100,
      deliveryFeeCents: 200,
      coupon: { amountCents: 500, minOrderCents: 2000 },
      membershipActive: true,
    })
    expect(r.couponDiscountCents).toBe(0)
    expect(r.deliveryDiscountCents).toBe(200)
    expect(r.totalCents).toBe(1600) // 1500+100+0
  })
})

describe('recommendAddOns：凑单推荐', () => {
  const skus: ShopSku[] = [
    { id: 1, productId: 1, name: '矿泉水', priceCents: 200, sellable: 50, status: 'ON' },
    { id: 2, productId: 1, name: '卤蛋', priceCents: 300, sellable: 20, status: 'ON' },
    { id: 3, productId: 1, name: '大鸡腿', priceCents: 800, sellable: 10, status: 'ON' },
    { id: 4, productId: 1, name: '下架品', priceCents: 100, sellable: 5, status: 'OFF' },
    { id: 5, productId: 1, name: '售罄品', priceCents: 100, sellable: 0, status: 'ON' },
  ]

  it('差额 500：能凑满的升序在前（200、300 先于 800）', () => {
    const r = recommendAddOns(skus, 500)
    expect(r.map((s) => s.id)).toEqual([1, 2, 3])
  })

  it('差额 250：只有 200 能凑满，排最前', () => {
    const r = recommendAddOns(skus, 250)
    expect(r[0]?.id).toBe(1)
    expect(r.map((s) => s.id)).toEqual([1, 2, 3])
  })

  it('排除停售/售罄', () => {
    const r = recommendAddOns(skus, 500)
    expect(r.map((s) => s.id)).not.toContain(4)
    expect(r.map((s) => s.id)).not.toContain(5)
  })

  it('排除已加购的 skuId', () => {
    const r = recommendAddOns(skus, 500, { excludeSkuIds: new Set([1, 2]) })
    expect(r.map((s) => s.id)).toEqual([3])
  })

  it('差额 ≤ 0：返回空（凑单条不展示）', () => {
    expect(recommendAddOns(skus, 0)).toEqual([])
    expect(recommendAddOns(skus, -100)).toEqual([])
  })

  it('limit 生效', () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      id: 100 + i,
      productId: 1,
      name: `品${i}`,
      priceCents: 100 + i,
      sellable: 10,
      status: 'ON' as const,
    }))
    expect(recommendAddOns(many, 10000, { limit: 10 })).toHaveLength(10)
  })
})

describe('recommendAddOns：0 元规格项不进凑单（v5 F4）', () => {
  it('priceCents = 0 的 sku（去冰/少冰）被过滤，不出现在凑单结果', () => {
    const skus: ShopSku[] = [
      { id: 1, productId: 5, name: '中杯', priceCents: 900, sellable: 10, status: 'ON' },
      { id: 2, productId: 5, name: '去冰', priceCents: 0, sellable: 99, status: 'ON' },
      { id: 3, productId: 5, name: '少冰', priceCents: 0, sellable: 99, status: 'ON' },
    ]
    const result = recommendAddOns(skus, 1500)
    expect(result.map((s) => s.id)).toEqual([1])
  })
})
