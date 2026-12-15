/**
 * 优惠券接口（批次 2：接真实后端 V4 契约，替换原本地 mock 实现）。
 *
 * 后端语义（CouponService）：
 * - GET /coupons 单接口合成四态：AVAILABLE（id=模板 id，供领取消费）/ OWNED/USED/EXPIRED
 *   （id=券行 id，供建单 couponId 消费）——与前端 Coupon.status 四态一一对应；
 * - POST /coupons/{templateId}/claim → { couponId, claimed }；409 COUPON_SOLD_OUT 等由
 *   request 层 Toast 后端中文消息；
 * - 抵扣在建单时生效（POST /orders 传 couponId，服务端落 discount_cents 快照），前端无独立用券接口。
 */
import { get, post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { ClaimCouponResult, CouponListResult } from '@/types/coupon'

/** GET /coupons：券包列表（模板可领券 + 已领/已用/过期券，四态合成） */
export function getCoupons(options?: RequestOptions): Promise<CouponListResult> {
  return get<CouponListResult>(API.COUPONS, undefined, options)
}

/** POST /coupons/{templateId}/claim：领取优惠券 */
export function claimCoupon(
  templateId: number,
  options?: RequestOptions,
): Promise<ClaimCouponResult> {
  return post<ClaimCouponResult>(API.couponClaim(templateId), undefined, options)
}
