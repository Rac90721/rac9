/**
 * 优惠券金额计算纯函数（全部分单位整数计算，无浮点参与，精度零丢失）。
 */

import type { Coupon } from '@/types/coupon'

/** 结算可选券（批次 2：后端四态语义中仅 OWNED 可参与建单抵扣） */
export function ownedCouponsOf(coupons: Coupon[]): Coupon[] {
  return coupons.filter((c) => c.status === 'OWNED')
}

/**
 * 最优券自动推荐（四期 C）：在满足门槛的已领券中选抵扣金额最大者；
 * 金额相同 → 门槛更低者优先（适用面更广），再相同 → id 小者（确定性）。
 * 无可用券返回 null（结算页不自动选中）。
 */
export function bestCouponFor(coupons: Coupon[], itemAmountCents: number): Coupon | null {
  const usable = coupons.filter(
    (c) => c.status === 'OWNED' && isCouponApplicable(c, itemAmountCents),
  )
  if (usable.length === 0) return null
  return usable.reduce((best, c) => {
    if (c.amountCents > best.amountCents) return c
    if (c.amountCents === best.amountCents && c.minOrderCents < best.minOrderCents) return c
    if (
      c.amountCents === best.amountCents &&
      c.minOrderCents === best.minOrderCents &&
      c.id < best.id
    ) {
      return c
    }
    return best
  })
}

/**
 * 可用的已领券（v5 R2 D-11）：`OWNED` 且满足当前商品小计门槛。
 * 结算页券行在「无可用券」时不得再显示「N 张可用」（旧实现用全部已领券计数，
 * 与 label「暂无可用优惠券」自相矛盾）。
 */
export function usableCouponsOf(coupons: Coupon[], itemAmountCents: number): Coupon[] {
  return coupons.filter((c) => c.status === 'OWNED' && isCouponApplicable(c, itemAmountCents))
}

/** 券是否满足使用门槛（按商品小计判定，不含打包/配送费） */
export function isCouponApplicable(
  coupon: Pick<Coupon, 'amountCents' | 'minOrderCents'>,
  itemAmountCents: number,
): boolean {
  if (!Number.isInteger(coupon.amountCents) || coupon.amountCents < 0) return false
  if (!Number.isInteger(coupon.minOrderCents) || coupon.minOrderCents < 0) return false
  if (!Number.isInteger(itemAmountCents) || itemAmountCents < 0) return false
  return itemAmountCents >= coupon.minOrderCents
}

export interface TotalWithCoupon {
  /** 商品小计（分，入参原样） */
  itemAmountCents: number
  /** 实际抵扣（分；不满足门槛或无效券为 0） */
  discountCents: number
  /** 结算合计 = 商品 - 抵扣 + 打包 + 配送 */
  totalCents: number
}

/**
 * 用券后结算合计（全整数分计算）：
 * 门槛不满足 / 无效券 → 抵扣为 0，合计为原价（绝不出现负金额）。
 */
export function calcTotalWithCoupon(
  params: {
    itemAmountCents: number
    packingFeeCents: number
    deliveryFeeCents: number
  },
  coupon: Pick<Coupon, 'amountCents' | 'minOrderCents'> | null,
): TotalWithCoupon {
  const { itemAmountCents, packingFeeCents, deliveryFeeCents } = params
  const baseTotal = itemAmountCents + packingFeeCents + deliveryFeeCents

  if (coupon === null || !isCouponApplicable(coupon, itemAmountCents)) {
    return { itemAmountCents, discountCents: 0, totalCents: baseTotal }
  }
  // 抵扣不超过商品小计（防止负金额）
  const discountCents = Math.min(coupon.amountCents, itemAmountCents)
  return {
    itemAmountCents,
    discountCents,
    totalCents: baseTotal - discountCents,
  }
}

export interface PromotionTag {
  thresholdCents: number
  discountCents: number
  /** 展示文案（如「满20减2」） */
  text: string
}

/**
 * 满减标签（演示规则：按起送额阶梯推导；实际应由后端活动配置提供）。
 * - 起送额 ≤ 0（无门槛店）：无满减标签
 * - 起送额 ≥ 2000 分：满 30 减 5
 * - 起送额 ≥ 1000 分：满 20 减 2
 */
export function promotionTagOf(minOrderCents: number): PromotionTag | null {
  if (!Number.isInteger(minOrderCents) || minOrderCents <= 0) return null
  if (minOrderCents >= 2000) {
    return { thresholdCents: 3000, discountCents: 500, text: '满30减5' }
  }
  if (minOrderCents >= 1000) {
    return { thresholdCents: 2000, discountCents: 200, text: '满20减2' }
  }
  return null
}
