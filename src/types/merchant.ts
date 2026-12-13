/**
 * 商家端类型（批次 B-1，对齐后端真实 merchant 接口，camelize 后形态）。
 * 真实接口来源：GET /merchant/orders、GET /merchant/orders/{id}、
 * POST /merchant/orders/{id}/actions、GET /merchant/orders/{id}/pickup-code、
 * PATCH /merchant/skus/{id}、POST /merchant/products。
 */

/** GET /merchant/orders 列表项（真实后端字段） */
export interface MerchantOrder {
  id: number
  orderNo: string
  /** PENDING_ACCEPT / PREPARING / READY_FOR_PICKUP / ... */
  status: string
  /** 乐观锁版本（动作必带 expectedVersion） */
  version: number
  totalCents: number
  bizDate: string
  timeWindow: string
  deliveryPointName: string
  createdAt: string
}

/** GET /merchant/orders/{id} 详情（含成交商品行，备餐用） */
export interface MerchantOrderDetail {
  id: number
  orderNo: string
  status: string
  version: number
  totalCents: number
  itemAmountCents: number
  packingFeeCents: number
  deliveryFeeCents: number
  bizDate: string
  timeWindow: string
  deliveryPointName: string
  createdAt: string
  items: Array<{
    skuId: number
    skuName: string
    unitPriceCents: number
    qty: number
  }>
}

export type MerchantAction = 'ACCEPT' | 'REJECT' | 'READY'

/** POST /merchant/orders/{id}/actions 请求体 */
export interface MerchantActionParams {
  action: MerchantAction
  /** 乐观锁：与列表 version 一致；冲突 409 返回当前版本 */
  expectedVersion?: number
  /** REJECT 必填原因 */
  reason?: string
}

/** PATCH /merchant/skus/{id} 请求体（改价/调库存/上下架） */
export interface SkuPatchParams {
  priceCents?: number
  stockDelta?: number
  status?: 'ON' | 'SOLD_OUT' | 'OFF'
}

/** POST /merchant/products 请求体 */
export interface MerchantProductInput {
  name: string
  category: 'FOOD' | 'RETAIL'
}

/** GET /merchant/orders/{id}/pickup-code 响应（门店出示给骑手） */
export interface MerchantPickupCode {
  orderId: number
  pickupCode: string
}
