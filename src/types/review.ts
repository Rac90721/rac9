/**
 * 评价域类型（批次 3-1，演示级）。
 * ⚠️ 后端暂无评价体系（联调清单 #8 未解决）——api/review.ts 为本地 mock 实现
 * （延时模拟 + REST 签名预留），后端补接口后仅替换实现文件。
 */

export interface ReviewImage {
  id: number
  url: string
}

/** 单条评价 */
export interface ShopReview {
  id: number
  userId: number
  userName: string
  avatar?: string | null
  /** 1~5 星 */
  rating: number
  content: string
  /** 最多 3 张 */
  images: ReviewImage[]
  likes: number
  /** 本地点赞态（演示级：不入库） */
  liked?: boolean
  /** ISO 时间字符串 */
  createdAt: string
}

/** 综合评分与标签云 */
export interface ShopReviewSummary {
  avgRating: number
  total: number
  tags: Array<{ text: string; count: number }>
}

/** GET 商家评价响应 */
export interface ShopReviewsResult {
  summary: ShopReviewSummary
  reviews: ShopReview[]
}

/** 提交评价入参 */
export interface CreateReviewInput {
  orderId: number
  shopId: number
  /** 1~5 星 */
  rating: number
  content: string
  /** 图片（演示级为本地 base64 预览，后端化后为上传 URL） */
  images: string[]
}

export interface CreateReviewResult {
  reviewId: number
}
