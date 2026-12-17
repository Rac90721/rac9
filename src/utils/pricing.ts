/**
 * 组合计价与凑单推荐纯函数（批次 B-4，可单测）。
 * 金额全分整数运算，无浮点。
 */
import { calcTotalWithCoupon } from '@/utils/coupon'
import type { Coupon } from '@/types/coupon'
import type { ShopSku } from '@/types/browse'

export interface MemberFeeParams {
  itemAmountCents: number
  packingFeeCents: number
  deliveryFeeCents: number
  coupon: Pick<Coupon, 'amountCents' | 'minOrderCents'> | null
  /** 会员是否有效（免配送费） */
  membershipActive: boolean
}

export interface MemberFeeResult {
  /** 券抵扣（分） */
  couponDiscountCents: number
  /** 会员免配送费抵扣（分） */
  deliveryDiscountCents: number
  /** 结算合计 = 商品 - 券抵扣 + 打包 + 配送(会员为 0) */
  totalCents: number
}

/** 组合计价：先算券（复用 calcTotalWithCoupon 门槛口径），再算会员免配送费 */
export function calcTotalWithMemberFee(params: MemberFeeParams): MemberFeeResult {
  const { itemAmountCents, packingFeeCents, deliveryFeeCents, coupon, membershipActive } = params
  const withCoupon = calcTotalWithCoupon(
    { itemAmountCents, packingFeeCents, deliveryFeeCents },
    coupon,
  )
  const deliveryDiscountCents = membershipActive ? deliveryFeeCents : 0
  return {
    couponDiscountCents: withCoupon.discountCents,
    deliveryDiscountCents,
    totalCents: withCoupon.totalCents - deliveryDiscountCents,
  }
}

export interface RecommendAddOnsOptions {
  /** 推荐上限（默认 10） */
  limit?: number
  /** 排除已在购物车的 skuId 集合 */
  excludeSkuIds?: Set<number>
}

/**
 * 凑单推荐：在售可售 SKU 中，「价格 ≤ 差额」的升序排前（精准凑满），其余升序排后。
 * 无差额（diff ≤ 0）返回空数组（凑单条不展示）。
 */
export function recommendAddOns(
  skus: ShopSku[],
  diffCents: number,
  options: RecommendAddOnsOptions = {},
): ShopSku[] {
  const { limit = 10, excludeSkuIds = new Set<number>() } = options
  if (!Number.isFinite(diffCents) || diffCents <= 0) return []

  const onSale = skus.filter(
    (sku) =>
      sku.status === 'ON' &&
      sku.sellable > 0 &&
      // v5 F4：0 元规格项（去冰/少冰这类加价 0 的选项）不进凑单推荐
      sku.priceCents > 0 &&
      !excludeSkuIds.has(sku.id),
  )
  const sorted = [...onSale].sort((a, b) => {
    const aFit = a.priceCents <= diffCents
    const bFit = b.priceCents <= diffCents
    if (aFit !== bFit) return aFit ? -1 : 1 // 能凑满的在前
    return a.priceCents - b.priceCents
  })
  return sorted.slice(0, limit)
}
