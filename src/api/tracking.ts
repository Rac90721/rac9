/**
 * 位置跟踪接口。
 * GET /orders/{id}/tracking：订单状态 + 骑手位置快照（Redis 当前点）。
 * 弱网/接口 500 时建议 silent 调用（轮询场景由 useRequest 静默吞错、下次 tick 重试）。
 */
import { get } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { TrackingSnapshot } from '@/types/tracking'

export function getOrderTracking(orderId: number, options?: RequestOptions): Promise<TrackingSnapshot> {
  return get<TrackingSnapshot>(API.orderTracking(orderId), undefined, options)
}
