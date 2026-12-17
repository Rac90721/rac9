/**
 * 7 天无理由退货接口封装（v6 N-02 · 契约对齐 D.4）。
 * 页面状态源在 store/return.ts（localStorage）；本模块仅保留契约层，后端就绪后可直接切换。
 */
import { get, post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { ReturnPickup } from '@/utils/return'

export interface ReturnApiItem {
  skuId: number
  skuName: string
  qty: number
}

export interface CreateReturnParams {
  orderId: number
  items: ReturnApiItem[]
  reason: string
  note?: string
  pickup?: ReturnPickup
}

export interface ReturnRow {
  id: number
  returnNo: string
  orderId: number
  status: string
  items: Array<{ skuId: number; skuName: string; qty: number }>
  reason: string
  note: string
  pickup: string
  appliedAt: string
  reviewedAt?: string | null
  approvedAt?: string | null
  shippedAt?: string | null
  receivedAt?: string | null
  refundedAt?: string | null
  urgedAt?: number | null
  urgeCount: number
}

/** POST /returns：提交退货申请 */
export function createReturn(
  params: CreateReturnParams,
  options?: RequestOptions,
): Promise<ReturnRow> {
  return post<ReturnRow>(API.RETURNS, params, options)
}

/** GET /returns?orderId=：按订单查退货单 */
export function listReturns(orderId: number, options?: RequestOptions): Promise<ReturnRow[]> {
  return get<ReturnRow[]>(API.RETURNS, { orderId }, options)
}

/** GET /returns/{id} */
export function getReturn(id: number, options?: RequestOptions): Promise<ReturnRow> {
  return get<ReturnRow>(API.returnDetail(id), undefined, options)
}

/** POST /returns/{id}/advance：模拟推进 */
export function advanceReturnApi(id: number, options?: RequestOptions): Promise<ReturnRow> {
  return post<ReturnRow>(API.returnAdvance(id), undefined, options)
}

/** POST /returns/{id}/urge：催办（5 分钟冷却） */
export function urgeReturnApi(id: number, options?: RequestOptions): Promise<ReturnRow> {
  return post<ReturnRow>(API.returnUrge(id), undefined, options)
}
