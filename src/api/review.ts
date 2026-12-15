/**
 * 评价接口（批次 2：接真实后端 V4 契约，替换原本地 mock 实现）。
 * - getShopReviews：GET /shops/{id}/reviews?cursor=&limit=（summary + 分页列表）
 * - createReview：POST /orders/{id}/reviews（body: shopId/rating/content/anonymous/images）
 *   错误码：422 SHOP_MISMATCH/BAD_RATING/BAD_CONTENT/REVIEW_NOT_ALLOWED、409 REVIEW_ALREADY_EXISTS
 *   —— 由 request 层统一 Toast 后端中文消息，页面层无需重复提示。
 */
import { get, post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type {
  CreateReviewInput,
  CreateReviewResult,
  ShopReviewsResult,
} from '@/types/review'

/** GET /shops/{id}/reviews：店铺评价列表（含综合评分/标签云；cursor 分页） */
export function getShopReviews(
  shopId: number,
  params?: { cursor?: string; limit?: number },
  options?: RequestOptions,
): Promise<ShopReviewsResult> {
  return get<ShopReviewsResult>(
    API.shopReviews(shopId),
    { cursor: params?.cursor, limit: params?.limit ?? 20 },
    options,
  )
}

/** POST /orders/{id}/reviews：提交订单评价（仅 DELIVERED 可评；一单一评） */
export function createReview(
  input: CreateReviewInput,
  options?: RequestOptions,
): Promise<CreateReviewResult> {
  const { orderId, shopId, rating, content, images, anonymous } = input
  return post<CreateReviewResult>(
    API.orderReviews(orderId),
    {
      shopId,
      rating,
      content,
      images: images ?? [],
      anonymous: anonymous ?? false,
    },
    options,
  )
}
