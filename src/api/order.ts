/**
 * 订单域接口。
 * 注意：POST /orders 必须携带 Idempotency-Key 头（后端 422 兜底）。
 * 幂等键策略：每次调用自动生成；「重试沿用同键」场景由调用方传入 idempotencyKey 覆盖。
 */
import { get, post } from './request'
import { API } from '@/constants/api'
import { newIdempotencyKey } from '@/utils/idempotency'
import type { RequestOptions } from '@/types/api'
import type {
  CancelOrderResult,
  CreateOrderParams,
  CreateOrderResult,
  OrderDetail,
  OrderListResult,
  QuoteRequest,
  QuoteResult,
} from '@/types/order'

export interface CreateOrderOptions extends RequestOptions {
  /** 重试/断网重发时沿用上一次的键（默认每次生成新键） */
  idempotencyKey?: string
}

export interface OrderListParams {
  /** 单值状态筛选（后端不支持多值）；「进行中」聚合由前端拉全量后本地过滤 */
  status?: string
  /** 游标（= 上一页最后一条 id 字符串） */
  cursor?: string
  /** 每页条数，默认 20，上限 50 */
  limit?: number
}

export interface CancelOrderParams {
  reason?: string
  expectedVersion?: number
  idempotencyKey?: string
}

/** GET /orders：我的订单列表（游标分页） */
export function getOrderList(params?: OrderListParams, options?: RequestOptions): Promise<OrderListResult> {
  return get<OrderListResult>(API.ORDERS, params as Record<string, unknown>, options)
}

/** GET /orders/{id}：订单详情（含快照/时间线/退款/配送任务） */
export function getOrderDetail(orderId: number, options?: RequestOptions): Promise<OrderDetail> {
  return get<OrderDetail>(API.orderDetail(orderId), undefined, options)
}

/**
 * POST /orders/{id}/urge：催单（四期 B）。
 * ⚠️ 后端暂无催单端点 → 演示级 mock（前端 5 分钟节流 + Toast）。
 * TODO（欠债 #17）：后端实现后替换（建议幂等：同单 5 分钟内重复返回 429/幂等成功）。
 */
export function urgeOrder(orderId: number, options?: RequestOptions): Promise<{ urged: boolean }> {
  return post<{ urged: boolean }>(API.orderUrge(orderId), undefined, options)
}

/** POST /orders/{id}/cancel：取消订单（仅 PENDING_PAYMENT / PENDING_ACCEPT） */
export function cancelOrder(
  orderId: number,
  params: CancelOrderParams = {},
  options: RequestOptions = {},
): Promise<CancelOrderResult> {
  const { idempotencyKey = newIdempotencyKey(), ...body } = params
  return post<CancelOrderResult>(
    API.orderCancel(orderId),
    body,
    { ...options, headers: { 'Idempotency-Key': idempotencyKey } },
  )
}

/** POST /quotes：生成报价（价格以服务端当前价快照，有效期 15 分钟，本人可用一次） */
export function createQuote(params: QuoteRequest, options?: RequestOptions): Promise<QuoteResult> {
  return post<QuoteResult>(API.QUOTES, params, options)
}

/** POST /orders：按报价建单（quoteId 来自 POST /quotes；V3 支持备注/餐具随单提交） */
export function createOrder(
  params: CreateOrderParams,
  options: CreateOrderOptions = {},
): Promise<CreateOrderResult> {
  const { idempotencyKey = newIdempotencyKey(), ...config } = options
  return post<CreateOrderResult>(
    API.ORDERS,
    {
      quoteId: params.quoteId,
      remark: params.remark,
      utensils: params.utensils,
      couponId: params.couponId,
      // 批次 3：履约方式（V4.1 契约，后端缺省 DELIVERY；自取单落 take_type=SELF_PICKUP）
      takeType: params.takeType ?? 'DELIVERY',
    },
    { ...config, headers: { 'Idempotency-Key': idempotencyKey } },
  )
}
