/**
 * 枚举与文案映射（严格对照 docs/前端数据字典.md §4 与后端 schema/代码）。
 * 纯数据 + 纯函数：状态派生逻辑供组件与单测共用。
 */

// ==================== 订单状态 ====================

/** 订单状态（后端 orders.status 全量 8 态） */
export enum OrderStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  PENDING_ACCEPT = 'PENDING_ACCEPT',
  PREPARING = 'PREPARING',
  READY_FOR_PICKUP = 'READY_FOR_PICKUP',
  DELIVERING = 'DELIVERING',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
  TERMINATED = 'TERMINATED',
}

export const ORDER_STATUS_TEXT: Record<OrderStatus, string> = {
  [OrderStatus.PENDING_PAYMENT]: '待支付',
  [OrderStatus.PENDING_ACCEPT]: '待接单',
  [OrderStatus.PREPARING]: '备餐中',
  [OrderStatus.READY_FOR_PICKUP]: '待取件',
  [OrderStatus.DELIVERING]: '配送中',
  [OrderStatus.DELIVERED]: '已送达',
  [OrderStatus.CANCELLED]: '已取消',
  [OrderStatus.TERMINATED]: '已终止',
}

/** 标签配色（浅底 + 深字，值取设计 token） */
export interface OrderStatusTagMeta {
  text: string
  bg: string
  color: string
}

export const ORDER_STATUS_TAG: Record<OrderStatus, OrderStatusTagMeta> = {
  [OrderStatus.PENDING_PAYMENT]: {
    text: '待支付',
    bg: 'var(--app-color-warning-soft)',
    color: 'var(--app-color-warning)',
  },
  [OrderStatus.PENDING_ACCEPT]: {
    text: '待接单',
    bg: 'var(--app-color-info-soft)',
    color: 'var(--app-color-info)',
  },
  [OrderStatus.PREPARING]: {
    text: '备餐中',
    bg: 'var(--app-color-info-soft)',
    color: 'var(--app-color-info)',
  },
  [OrderStatus.READY_FOR_PICKUP]: {
    text: '待取件',
    bg: 'var(--app-color-success-soft)',
    color: 'var(--app-color-success)',
  },
  [OrderStatus.DELIVERING]: {
    text: '配送中',
    bg: 'var(--app-color-success-soft)',
    color: 'var(--app-color-success)',
  },
  [OrderStatus.DELIVERED]: {
    text: '已送达',
    bg: 'var(--app-color-bg-page)',
    color: 'var(--app-color-text-2)',
  },
  [OrderStatus.CANCELLED]: {
    text: '已取消',
    bg: 'var(--app-color-bg-page)',
    color: 'var(--app-color-text-3)',
  },
  [OrderStatus.TERMINATED]: {
    text: '已终止',
    bg: 'var(--app-color-bg-page)',
    color: 'var(--app-color-text-3)',
  },
}

/** 未知状态兜底（后端新增状态不炸 UI） */
const ORDER_STATUS_TAG_UNKNOWN: OrderStatusTagMeta = {
  text: '未知状态',
  bg: 'var(--app-color-bg-page)',
  color: 'var(--app-color-text-3)',
}

/** 状态 → 文案（未知状态返回原值，便于联调发现问题） */
export function orderStatusTextOf(status: string): string {
  return (ORDER_STATUS_TEXT as Record<string, string>)[status] ?? status
}

/** 状态 → 标签元信息（未知状态兜底灰色） */
export function orderStatusTagOf(status: string): OrderStatusTagMeta {
  return (ORDER_STATUS_TAG as Record<string, OrderStatusTagMeta>)[status] ?? ORDER_STATUS_TAG_UNKNOWN
}

// ---- 状态机派生（数据字典 §6；纯函数，Vitest 覆盖） ----

/** 是否可发起支付 */
export function canPayOrder(status: string): boolean {
  return status === OrderStatus.PENDING_PAYMENT
}

/** 是否可取消（未付取消 / 已付未接单取消） */
export function canCancelOrder(status: string): boolean {
  return status === OrderStatus.PENDING_PAYMENT || status === OrderStatus.PENDING_ACCEPT
}

/** 是否可申请售后（进入履约至已送达） */
export function canAfterSaleOrder(status: string): boolean {
  return [
    OrderStatus.PENDING_ACCEPT,
    OrderStatus.PREPARING,
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.DELIVERING,
    OrderStatus.DELIVERED,
  ].includes(status as OrderStatus)
}

/** 是否终态 */
export function isOrderFinished(status: string): boolean {
  return [OrderStatus.DELIVERED, OrderStatus.CANCELLED, OrderStatus.TERMINATED].includes(
    status as OrderStatus,
  )
}

/** 是否进行中（列表 tab 分组用：!isOrderFinished） */
export function isOrderActive(status: string): boolean {
  return !isOrderFinished(status)
}

// ---- 状态机：订单状态 → 可执行操作（要求 1 映射表，纯函数） ----

// ---- 商家端：订单状态 → 可执行动作（批次 B-1，对齐真实 merchant 状态机） ----

export type MerchantActionKey = 'accept' | 'reject' | 'ready'

export interface MerchantActionMeta {
  key: MerchantActionKey
  text: string
  type: 'primary' | 'plain' | 'danger'
  /** 目标状态（动作后订单流转到的状态） */
  nextStatus: string
  /** 需要填写原因（拒单必填） */
  needReason?: boolean
}

const MERCHANT_ACTIONS_BY_STATUS: Record<string, MerchantActionMeta[]> = {
  PENDING_ACCEPT: [
    { key: 'accept', text: '接单', type: 'primary', nextStatus: 'PREPARING' },
    { key: 'reject', text: '拒单', type: 'danger', nextStatus: 'CANCELLED', needReason: true },
  ],
  PREPARING: [{ key: 'ready', text: '出餐', type: 'primary', nextStatus: 'READY_FOR_PICKUP' }],
}

/** 商家端状态 → 可执行动作（未知状态返回空数组） */
export function merchantActionsOf(status: string): MerchantActionMeta[] {
  return MERCHANT_ACTIONS_BY_STATUS[status] ?? []
}

export type OrderActionKey =
  | 'pay' // 去支付
  | 'cancel' // 取消订单
  | 'reorder' // 再来一单
  | 'track' // 查看配送
  | 'review' // 去评价（已送达订单）

export interface OrderAction {
  key: OrderActionKey
  text: string
  /** primary = 主按钮（实心）；plain = 次按钮（描边） */
  type: 'primary' | 'plain'
  /** 取消类操作需要确认框 */
  confirm?: string
}

const ACTIONS_PENDING_PAYMENT: OrderAction[] = [
  { key: 'pay', text: '去支付', type: 'primary' },
  { key: 'cancel', text: '取消订单', type: 'plain', confirm: '确定取消该订单吗？' },
]

const ACTIONS_PENDING_ACCEPT: OrderAction[] = [
  {
    key: 'cancel',
    text: '取消订单',
    type: 'plain',
    confirm: '订单已支付，取消后将全额退款，确定取消吗？',
  },
]

const ACTIONS_DELIVERING: OrderAction[] = [{ key: 'track', text: '查看配送', type: 'primary' }]

const ACTIONS_DELIVERED: OrderAction[] = [
  { key: 'review', text: '去评价', type: 'primary' },
  { key: 'reorder', text: '再来一单', type: 'plain' },
]

const ACTIONS_CANCELLED: OrderAction[] = [{ key: 'reorder', text: '再来一单', type: 'primary' }]

/**
 * 订单状态 → 可执行操作列表。
 * PREPARING / READY_FOR_PICKUP / TERMINATED 无操作（售后入口由详情页另行提供）。
 */
export function orderActionsOf(status: string): OrderAction[] {
  switch (status) {
    case OrderStatus.PENDING_PAYMENT:
      return ACTIONS_PENDING_PAYMENT
    case OrderStatus.PENDING_ACCEPT:
      return ACTIONS_PENDING_ACCEPT
    case OrderStatus.DELIVERING:
      return ACTIONS_DELIVERING
    case OrderStatus.DELIVERED:
      return ACTIONS_DELIVERED
    case OrderStatus.CANCELLED:
      return ACTIONS_CANCELLED
    default:
      return []
  }
}

// ==================== 订单时间轴 ====================

/** timeline action → 文案（数据字典 §4.2 全量枚举；未知动作原样返回便于联调） */
export const TIMELINE_ACTION_TEXT: Record<string, string> = {
  CREATE: '提交订单',
  PAY_SUCCESS: '支付成功',
  ACCEPT: '商家已接单',
  READY: '餐品已备好',
  ASSIGN_RIDER: '已指派骑手',
  RIDER_REJECTED: '骑手拒单',
  RIDER_CONFIRM_TIMEOUT: '骑手确认超时',
  TASK_REVOKED: '配送任务已撤回',
  PICKED_UP: '骑手已取餐',
  DELIVERED: '已送达',
  CANCEL_UNPAID: '订单已取消',
  CANCEL_PAID: '订单已取消（退款中）',
  PAY_TIMEOUT_CLOSE: '支付超时，订单已关闭',
  REFUND_REQUESTED: '退款申请已提交',
  REFUND_SUCCESS: '退款已到账',
  AUTO_REFUND_CREATED: '自动退款已发起',
  AFTERSALE_OPENED: '售后申请已提交',
  AFTERSALE_PROPOSED: '售后处理中',
  AFTERSALE_REFUND: '售后退款已执行',
  AFTERSALE_REJECTED: '售后申请被驳回',
  ORDER_TERMINATED: '订单已终止',
  LATE_PAYMENT_REFUND_REQUESTED: '迟到款退款申请',
  OVER_RECEIVED_QUARANTINED: '多收款已隔离',
}

export function timelineActionTextOf(action: string): string {
  return TIMELINE_ACTION_TEXT[action] ?? action
}

export const TIMELINE_ACTOR_TEXT: Record<string, string> = {
  STUDENT: '我',
  SHOP: '商家',
  RIDER: '骑手',
  OPS: '运营',
  CHANNEL: '支付渠道',
  SYSTEM: '系统',
}

/** actor → 文案；OPS-{id} 等带后缀形态按前缀匹配（数据字典 §5.12） */
export function timelineActorTextOf(actor: string): string {
  if (TIMELINE_ACTOR_TEXT[actor]) return TIMELINE_ACTOR_TEXT[actor]
  if (actor.startsWith('OPS')) return '运营'
  if (actor.startsWith('STUDENT')) return '我'
  return actor
}

// ==================== 取餐方式 ====================

/**
 * 取餐方式。
 * ⚠️ 后端当前仅实现「配送到交付点」（订单绑定 delivery_point），自取未实现——
 * SELF_PICKUP 为预留枚举，需后端补字段/接口后才能启用。
 */
export enum FulfillType {
  DELIVERY = 'DELIVERY',
  SELF_PICKUP = 'SELF_PICKUP',
}

export const FULFILL_TYPE_TEXT: Record<FulfillType, string> = {
  [FulfillType.DELIVERY]: '配送到楼下',
  [FulfillType.SELF_PICKUP]: '到店自取',
}

/**
 * 履约方式归一（批次 3：后端 V4.1 起订单含 take_type 快照，缺省/非法值回落 DELIVERY）。
 * 兼容旧后端（键缺失）与未知值，绝不因脏数据抛错。
 */
export function fulfillTypeOf(value?: string | null): FulfillType {
  return value === FulfillType.SELF_PICKUP ? FulfillType.SELF_PICKUP : FulfillType.DELIVERY
}

// ==================== 支付渠道 ====================

/**
 * 支付渠道。
 * ⚠️ 后端当前恒 MOCK（真实微信/支付宝未签约），WECHAT/ALIPAY 按
 * 《微信登录与双渠道支付接入方案》预留，签约后切换。
 */
export enum PayChannel {
  MOCK = 'MOCK',
  WECHAT = 'WECHAT',
  ALIPAY = 'ALIPAY',
}

export const PAY_CHANNEL_TEXT: Record<PayChannel, string> = {
  [PayChannel.MOCK]: '模拟支付',
  [PayChannel.WECHAT]: '微信支付',
  [PayChannel.ALIPAY]: '支付宝',
}

// ==================== 售后类型 ====================

export enum AfterSaleType {
  OUT_OF_STOCK = 'OUT_OF_STOCK',
  WRONG_ITEM = 'WRONG_ITEM',
  UNDELIVERABLE = 'UNDELIVERABLE',
}

export const AFTER_SALE_TYPE_TEXT: Record<AfterSaleType, string> = {
  [AfterSaleType.OUT_OF_STOCK]: '缺货',
  [AfterSaleType.WRONG_ITEM]: '错送/漏送',
  [AfterSaleType.UNDELIVERABLE]: '无法配送',
}

// ==================== 商品类目 ====================

/** 后端 product.category 枚举 → 展示文案 */
export const PRODUCT_CATEGORY_TEXT: Record<string, string> = {
  FOOD: '餐品',
  RETAIL: '零售',
}

export function productCategoryTextOf(category: string): string {
  return PRODUCT_CATEGORY_TEXT[category] ?? category
}

// ==================== 登录身份 ====================

export enum Principal {
  STUDENT = 'STUDENT',
  SHOP = 'SHOP',
  RIDER = 'RIDER',
  OPS = 'OPS',
}

export const PRINCIPAL_TEXT: Record<Principal, string> = {
  [Principal.STUDENT]: '学生',
  [Principal.SHOP]: '商家',
  [Principal.RIDER]: '骑手',
  [Principal.OPS]: '运营',
}
