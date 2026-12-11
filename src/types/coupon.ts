/**
 * 优惠券域类型（批次 4-1，演示级）。
 * ⚠️ 后端暂无优惠券/满减接口（联调清单 #16 未解决）——api/coupon.ts 为本地 mock 实现
 * （内存状态 + 延时模拟 + REST 签名预留），后端补接口后仅替换实现文件。
 * ⚠️ 折扣金额仅参与前端演示展示；真实下单金额仍以服务端报价为准
 * （服务端无优惠体系时若前端抵扣会导致支付回调金额校验失败）。
 */

export type CouponStatus = 'AVAILABLE' | 'OWNED' | 'USED' | 'EXPIRED'

export interface Coupon {
  id: number
  /** 券名（如「满 20 减 5」） */
  name: string
  /** 抵扣金额（分） */
  amountCents: number
  /** 使用门槛（分）；0 = 无门槛 */
  minOrderCents: number
  /** 有效期截止（yyyy-MM-dd） */
  expireDate: string
  /** 适用范围；null = 全场通用 */
  shopId?: number | null
  status: CouponStatus
}

export interface CouponListResult {
  coupons: Coupon[]
}

export interface ClaimCouponResult {
  couponId: number
  claimed: boolean
}
