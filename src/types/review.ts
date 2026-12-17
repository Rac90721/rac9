/**
 * 评价域类型（批次 2：对齐真实后端 V4 契约）。
 * - GET /shops/{id}/reviews → { summary, reviews, next_cursor }
 * - POST /orders/{id}/reviews → { reviewId }（422/409 错误码由 request 层 Toast 后端中文消息）
 */

export interface ReviewImage {
  id: number
  url: string
}

/** 商家回复（后端 review_reply 表；无回复时键消失） */
export interface ReviewReply {
  content: string
  createdAt: string
}

/** 单条评价 */
export interface ShopReview {
  id: number
  /** 匿名评价为 0（展示层按「匿名用户」处理，后端已给 userName） */
  userId: number
  userName: string
  avatar?: string | null
  /** 1~5 星 */
  rating: number
  content: string
  /** 最多 3 张（后端 review_image 表） */
  images: ReviewImage[]
  likes: number
  /** 本地点赞态（演示级：不入库） */
  liked?: boolean
  /** 商家回复（后端有回复才返回） */
  reply?: ReviewReply | null
  /** ISO 时间字符串 */
  createdAt: string
  /** v6：评价标签（味道赞/分量足/送餐快/包装好/性价比高） */
  tags?: string[]
}

/** 综合评分与标签云（无评价店 avg_rating 键消失 → optional） */
export interface ShopReviewSummary {
  avgRating?: number | null
  total: number
  tags: Array<{ text: string; count: number }>
}

/** GET 商家评价响应 */
export interface ShopReviewsResult {
  summary: ShopReviewSummary
  reviews: ShopReview[]
  /** 分页游标（后端 null = 没有更多） */
  nextCursor?: string | null
}

/** 提交评价入参 */
export interface CreateReviewInput {
  orderId: number
  shopId: number
  /** 1~5 星 */
  rating: number
  /** ≤500 字 */
  content: string
  /** 图片 URL（后端 review_image.url 落库） */
  images: string[]
  /** 匿名评价（默认 false） */
  anonymous?: boolean
}

export interface CreateReviewResult {
  reviewId: number
}
