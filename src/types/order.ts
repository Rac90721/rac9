/**
 * 订单域类型（对齐 docs/前端数据字典.md §3.4/§3.5）。
 * 本轮先覆盖请求层示例所需；完整订单类型随订单页任务补全。
 */

/** POST /orders 请求体（V3：quoteId + 备注/餐具随单提交；V4：takeType 落库透传） */
export interface CreateOrderParams {
  quoteId: number
  /** 订单备注（≤200 字，后端 V3 新增字段） */
  remark?: string
  /** 餐具份数 0-5（后端 V3 新增字段） */
  utensils?: number
  /**
   * 优惠券 id（后端 V4 已实现服务端计价：券行 id ≥100 + 前端本地券 id 1-4 compat 映射，
   * 与前端 calcTotalWithCoupon 同式同值）
   */
  couponId?: number
  /**
   * 取餐方式（V4 后端新增，演示期字段透传；自取完整履约口径待产品确认，
   * 前端 FulfillSwitch 自取开关仍禁用，实际只发 DELIVERY）
   */
  takeType?: 'DELIVERY' | 'SELF_PICKUP'
}

/** POST /orders 响应 */
export interface CreateOrderResult {
  orderId: number
  orderNo: string
  status: string
  /** 应付总额（分） */
  totalCents: number
  /** 支付截止时间，ISO 字符串（无时区），前端倒计时数据源 */
  payDeadline: string
}

// ==================== 报价 ====================

/** POST /quotes 请求体（date/timeWindow 可省略 → 服务端自动选可用时段） */
export interface QuoteRequest {
  shopId: number
  deliveryPointId: number
  date?: string
  timeWindow?: string
  items: QuoteItem[]
}

export interface QuoteItem {
  skuId: number
  qty: number
}

// ==================== 订单列表 / 详情（对齐数据字典 §3.5） ====================

/** GET /orders 元素 */
export interface OrderListItem {
  id: number
  orderNo: string
  /** 档口 id（列表无 shop_name，前端用门店缓存映射） */
  shopId: number
  status: string
  totalCents: number
  /** 配送日期 yyyy-MM-dd */
  bizDate: string
  /** 配送时段 HH:mm-HH:mm */
  timeWindow: string
  /** ISO 字符串 */
  createdAt: string
}

/** GET /orders 响应（游标分页） */
export interface OrderListResult {
  items: OrderListItem[]
  /** 下一页游标（= 最后一条 id 字符串）；无更多时键消失 */
  nextCursor?: string | null
}

/** 订单商品行（成交快照） */
export interface OrderItem {
  /** order_item id（售后退款行用） */
  id: number
  skuId: number
  skuName: string
  unitPriceCents: number
  qty: number
  lineAmountCents: number
  refundedCents: number
}

/** 时间轴事件（detail_json 为 JSON 字符串，需 parse） */
export interface TimelineEvent {
  eventNo: number
  actor: string
  action: string
  detailJson?: string | null
  createdAt: string
}

export interface RefundInfo {
  refundNo: string
  amountCents: number
  /** RESERVED/SUBMITTED/SUCCESS/FAILED */
  status: string
  createdAt: string
}

export interface DeliveryTaskInfo {
  id: number
  taskNo: string
  /** ASSIGNED/ACCEPTED/PICKED_UP/DELIVERED/CANCELLED/REASSIGNED */
  status: string
  version: number
  assignedAt?: string | null
  pickedAt?: string | null
  deliveredAt?: string | null
  /** 8 位收货码（学生出示给骑手；终态时键消失） */
  recvCode?: string | null
  /** 骑手信息（V3 清单 #4：学生端可见姓名/电话；未派单或任务无骑手时为 null） */
  rider?: {
    name?: string | null
    phone?: string | null
    avatar?: string | null
  } | null
}

/** 售后工单（V3 清单 #7：订单详情 afterSales 数组，学生端可见进度） */
export interface AfterSaleInfo {
  id: number
  type: string
  /** OPEN/PROPOSED/RESOLVED_REFUND/RESOLVED_TERMINATE/REJECTED */
  status: string
  /** 客服提案退款金额（分） */
  proposedAmountCents?: number | null
  reason?: string | null
  createdAt: string
}

/** GET /orders/{id} 响应（外层 camel 键 + 内层 snake 行，拦截器已统一 camelize） */
export interface OrderDetail {
  order: {
    id: number
    orderNo: string
    userId: number
    shopId: number
    deliveryPointId: number
    deliveryPointName: string
    /** "lng,lat" 字符串 */
    deliveryPointGeo: string
    bizDate: string
    timeWindow: string
    status: string
    version: number
    itemAmountCents: number
    packingFeeCents: number
    deliveryFeeCents: number
    totalCents: number
    promiseWindow?: string | null
    payDeadline?: string | null
    cancelReason?: string | null
    createdAt: string
    /** 取餐方式（V4 后端新增回显） */
    takeType?: string | null
    /** 券抵扣金额（分，V4 后端超集：用券订单回显） */
    discountCents?: number | null
    /** 使用的券 id（V4 后端超集） */
    couponId?: number | null
  }
  items: OrderItem[]
  timeline: TimelineEvent[]
  refunds: RefundInfo[]
  /** 未派单时键消失 */
  deliveryTask?: DeliveryTaskInfo | null
  /** 本单售后工单列表（V3 新增；无工单为空数组） */
  afterSales?: AfterSaleInfo[] | null
  /** v6：店铺快照（退货准入判定：RETAIL + supports7DayReturn） */
  shop?: OrderShopSnapshot
}

/** 订单详情内店铺快照（v6 可加字段） */
export interface OrderShopSnapshot {
  id: number
  name: string
  kind?: string | null
  category?: string | null
  lng?: number | null
  lat?: number | null
  supports7DayReturn?: boolean
}

/** POST /orders/{id}/cancel 响应 */
export interface CancelOrderResult {
  orderId: number
  status: string
}

/** POST /quotes 响应（对齐数据字典 §3.4，报价有效期 15 分钟） */
export interface QuoteResult {
  quoteId: number
  itemAmountCents: number
  packingFeeCents: number
  deliveryFeeCents: number
  totalCents: number
  items: Array<{
    skuId: number
    skuName: string
    qty: number
    unitPriceCents: number
  }>
  deliveryPoint: {
    id: number
    name: string
    lng: number
    lat: number
  }
  /** 服务端实际分配的配送日期/时段（前端回显） */
  bizDate: string
  timeWindow: string
}
