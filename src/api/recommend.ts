/**
 * 个性化推荐接口（批次 4：接真实后端 V5 契约）。
 * GET /users/me/recommendations?scene=order_page（需 STUDENT 登录；仅 order_page 场景，
 * 后端其他 scene → 422 INVALID_SCENE）。
 * 响应为数组（TOP 6）；空数组/失败由页面层隐藏整块（保留降级语义）。
 */
import { get } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { RecommendItem } from '@/types/recommend'

export function getRecommendations(options?: RequestOptions): Promise<RecommendItem[]> {
  return get<RecommendItem[]>(API.RECOMMENDATIONS, { scene: 'order_page' }, options)
}
