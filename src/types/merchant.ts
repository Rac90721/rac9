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

/**
 * 商品栏目（批次 G1：v5/D 真实端点，sectionView camelCase 形态）。
 * GET/POST/PUT /merchant/shops/{shopId}/sections[/{sectionId}]
 */
export interface ShopSection {
  sectionId: number
  /** ≤32 字；同店重名 409 SECTION_NAME_EXISTS */
  name: string
  /** 排序（升序展示） */
  sort: number
  /** ACTIVE=展示 / INACTIVE=暂不展示 */
  status: 'ACTIVE' | 'INACTIVE'
}

/** 新建/更新栏目请求体 */
export interface ShopSectionInput {
  name?: string
  sort?: number
  status?: 'ACTIVE' | 'INACTIVE'
}

/** PUT /merchant/shops/{shopId}/sections/{sectionId}/products 请求体（全量替换） */
export interface AttachProductsInput {
  productIds: number[]
}

/**
 * 日对账单（批次 G1：GET /merchant/statements 行，camelize 后）。
 * 无数据日接口返回空数组（页面空态）。
 */
export interface MerchantStatement {
  bizDate: string
  orders: number
  /** 应收（在途+已送达口径） */
  receivableCents: number
  /** 已送达金额 */
  deliveredCents: number
  /** 实收（支付入账） */
  receivedCents: number
  /** 退款（含取消单） */
  refundedCents: number
}

/** PUT /merchant/slots/{id} 请求体（店长维护时段；quota 低于已订自动钳位） */
export interface MerchantSlotInput {
  /** 配额（件）；小于 reserved 时后端钳位到 reserved */
  quota?: number
  /** OPEN / FROZEN / CLOSED */
  status?: 'OPEN' | 'FROZEN' | 'CLOSED'
}

/** PUT /merchant/slots/{id} 响应行 */
export interface MerchantSlotRow {
  id: number
  quota: number
  reservedCount: number
  status: string
}
