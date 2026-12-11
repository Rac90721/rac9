/**
 * 评价校验纯函数（可单测）。
 */

/** 图片上限（与上传组件一致） */
export const REVIEW_IMAGE_MAX = 3

export interface ReviewValidationResult {
  valid: boolean
  /** 校验失败时的用户提示文案 */
  message?: string
}

/**
 * 校验评价输入：
 * - 星级必须为 1~5 整数
 * - 内容长度 ≤ 200（允许为空：星级即评价）
 * - 图片 ≤ 3 张
 */
export function validateReviewInput(input: {
  rating: number
  content: string
  images: unknown[]
}): ReviewValidationResult {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return { valid: false, message: '请选择 1~5 星评分' }
  }
  if (input.content.length > 200) {
    return { valid: false, message: '评价内容最多 200 字' }
  }
  if (input.images.length > REVIEW_IMAGE_MAX) {
    return { valid: false, message: `最多上传 ${REVIEW_IMAGE_MAX} 张图片` }
  }
  return { valid: true }
}

/** 平均分格式化（保留 1 位小数；无数据返回 '--'） */
export function formatAvgRating(avg: number | null | undefined): string {
  if (typeof avg !== 'number' || !Number.isFinite(avg)) return '--'
  return avg.toFixed(1)
}
